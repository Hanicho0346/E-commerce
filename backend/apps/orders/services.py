"""
Order business logic. Views stay thin; everything that touches money or stock
lives here so it can be tested directly and reused by webhooks and commands.
"""

import logging
from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from apps.catalog.models import GarmentVariant, Product
from apps.common.exceptions import BusinessRuleError

from .models import Order, OrderItem

logger = logging.getLogger("apps.orders")

MAX_QTY_PER_LINE = 20
MAX_LINES = 30
CENT = Decimal("0.01")


@dataclass(frozen=True)
class LineRequest:
    product_id: int
    variant_id: int
    quantity: int


def shipping_fee_for(subtotal: Decimal) -> Decimal:
    threshold = Decimal(settings.FREE_SHIPPING_THRESHOLD)
    if subtotal <= 0 or subtotal >= threshold:
        return Decimal("0.00")
    return Decimal(settings.FLAT_SHIPPING_FEE).quantize(CENT)


def _merge_lines(lines: list[LineRequest]) -> dict[tuple[int, int], int]:
    merged: dict[tuple[int, int], int] = {}
    for line in lines:
        key = (line.product_id, line.variant_id)
        merged[key] = merged.get(key, 0) + line.quantity
    return merged


@transaction.atomic
def place_order(*, user, lines: list[LineRequest], shipping: dict) -> Order:
    """Create an order and reserve stock atomically.

    * Prices come from the database, never from the client.
    * Variant rows are locked (``SELECT ... FOR UPDATE``) in a stable order so
      two shoppers cannot both buy the last unit, and concurrent checkouts
      cannot deadlock.
    * Stock is decremented now and released if the order is cancelled or
      expires unpaid.
    """
    if not lines:
        raise BusinessRuleError("Your cart is empty.", code="empty_cart")
    merged = _merge_lines(lines)
    if len(merged) > MAX_LINES:
        raise BusinessRuleError(f"An order can contain at most {MAX_LINES} different items.", code="too_many_lines")
    for qty in merged.values():
        if qty < 1 or qty > MAX_QTY_PER_LINE:
            raise BusinessRuleError(f"Quantity per item must be between 1 and {MAX_QTY_PER_LINE}.", code="bad_quantity")

    product_ids = {pid for pid, _ in merged}
    products = {
        p.id: p for p in Product.objects.published().select_related("design", "garment").filter(id__in=product_ids)
    }
    variant_ids = sorted({vid for _, vid in merged})
    variants = {v.id: v for v in GarmentVariant.objects.select_for_update().filter(id__in=variant_ids).order_by("id")}

    subtotal = Decimal("0.00")
    items: list[OrderItem] = []
    shortages: list[str] = []
    for (pid, vid), qty in merged.items():
        product = products.get(pid)
        variant = variants.get(vid)
        if product is None:
            raise BusinessRuleError(
                "One of the products in your cart is no longer available.", code="product_unavailable"
            )
        if variant is None or variant.garment_id != product.garment_id:
            raise BusinessRuleError(
                f"The selected size/colour is not offered for {product.title}.", code="invalid_variant"
            )
        if variant.stock < qty:
            shortages.append(f"{product.title} ({variant.color}, {variant.size}): only {variant.stock} left")
            continue
        subtotal += product.price * qty
        items.append(
            OrderItem(
                product=product,
                variant=variant,
                designer_id=product.design.designer_id,
                product_title=product.title,
                size=variant.size,
                color=variant.color,
                unit_price=product.price,
                unit_royalty=product.royalty,
                quantity=qty,
            )
        )
    if shortages:
        raise BusinessRuleError("Not enough stock: " + "; ".join(shortages), code="insufficient_stock")

    for (_pid, vid), qty in merged.items():
        GarmentVariant.objects.filter(id=vid).update(stock=F("stock") - qty)

    fee = shipping_fee_for(subtotal)
    order = Order.objects.create(
        user=user,
        subtotal=subtotal.quantize(CENT),
        shipping_fee=fee,
        total=(subtotal + fee).quantize(CENT),
        currency=settings.CURRENCY,
        reserved_until=timezone.now() + timedelta(minutes=settings.ORDER_RESERVATION_MINUTES),
        **{f"shipping_{k}": v for k, v in shipping.items()},
    )
    for item in items:
        item.order = order
    OrderItem.objects.bulk_create(items)
    logger.info("Order placed number=%s user=%s total=%s", order.number, user.id, order.total)
    return order


def _release_stock(order: Order) -> None:
    for item in order.items.all():
        if item.variant_id:
            GarmentVariant.objects.filter(id=item.variant_id).update(stock=F("stock") + item.quantity)


@transaction.atomic
def transition(order: Order, new_status: str, *, actor=None, require_from: tuple[str, ...] | None = None) -> Order:
    """Move an order along the state machine, applying side effects once.

    ``require_from`` guards against races: the status is re-checked after the
    row lock is taken, so e.g. the expiry job can never cancel an order that a
    webhook marked as paid a moment earlier.
    """
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status == new_status:
        return order  # idempotent (e.g. duplicate webhook)
    if require_from is not None and order.status not in require_from:
        raise BusinessRuleError(
            f"This order is now {order.get_status_display().lower()}; please refresh.", code="stale_state"
        )
    if not order.can_transition_to(new_status):
        raise BusinessRuleError(
            f"An order that is {order.get_status_display().lower()} cannot become {new_status.replace('_', ' ')}.",
            code="invalid_transition",
        )

    previous = order.status
    order.status = new_status
    fields = ["status", "updated_at"]

    if new_status == Order.Status.PAID:
        order.paid_at = timezone.now()
        fields.append("paid_at")
        for item in order.items.all():
            if item.product_id:
                Product.objects.filter(id=item.product_id).update(units_sold=F("units_sold") + item.quantity)
    elif new_status == Order.Status.CANCELLED:
        _release_stock(order)
        if previous == Order.Status.PAID:
            for item in order.items.all():
                if item.product_id:
                    Product.objects.filter(id=item.product_id, units_sold__gte=item.quantity).update(
                        units_sold=F("units_sold") - item.quantity
                    )

    order.save(update_fields=fields)
    logger.info(
        "Order transition number=%s %s->%s actor=%s",
        order.number,
        previous,
        new_status,
        getattr(actor, "id", "system"),
    )
    return order


def cancel_by_customer(order: Order, user) -> Order:
    if order.user_id != user.id:
        raise BusinessRuleError("You can only cancel your own orders.", code="forbidden")
    if order.status != Order.Status.PENDING_PAYMENT:
        raise BusinessRuleError(
            "Only unpaid orders can be cancelled online. Contact support for paid orders.",
            code="invalid_transition",
        )
    return transition(order, Order.Status.CANCELLED, actor=user, require_from=(Order.Status.PENDING_PAYMENT,))


def release_expired_orders(now=None) -> int:
    """Cancel unpaid orders whose reservation window has passed. Returns count."""
    now = now or timezone.now()
    expired = Order.objects.filter(status=Order.Status.PENDING_PAYMENT, reserved_until__lt=now)
    count = 0
    for order in expired.iterator():
        try:
            transition(order, Order.Status.CANCELLED, require_from=(Order.Status.PENDING_PAYMENT,))
            count += 1
        except BusinessRuleError:
            # Paid in the meantime: the state machine refused, which is what we want.
            continue
    if count:
        logger.info("Released %s expired orders", count)
    return count
