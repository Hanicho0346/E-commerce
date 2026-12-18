import logging
from decimal import Decimal

import stripe
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.common.exceptions import BusinessRuleError
from apps.orders import services as order_services
from apps.orders.models import Order

from .models import ProcessedWebhookEvent

logger = logging.getLogger("apps.payments")


def to_minor_units(amount: Decimal) -> int:
    return int((amount * 100).to_integral_value())


def _client() -> stripe.StripeClient:
    if not settings.STRIPE_SECRET_KEY:
        raise BusinessRuleError("Card payments are not configured on this server.", code="payments_unavailable")
    return stripe.StripeClient(settings.STRIPE_SECRET_KEY)


def _assert_payable(order: Order) -> None:
    if order.status != Order.Status.PENDING_PAYMENT:
        raise BusinessRuleError("This order is not awaiting payment.", code="not_payable")
    if order.reserved_until < timezone.now():
        raise BusinessRuleError("This order's reservation has expired. Please check out again.", code="expired")


def create_payment_intent(order: Order) -> dict:
    """Create (or reuse) a Stripe PaymentIntent for an unpaid order."""
    _assert_payable(order)
    client = _client()
    if order.payment_intent_id:
        intent = client.payment_intents.retrieve(order.payment_intent_id)
    else:
        intent = client.payment_intents.create(
            params={
                "amount": to_minor_units(order.total),
                "currency": order.currency,
                "metadata": {"order_id": str(order.id), "order_number": order.number},
                "automatic_payment_methods": {"enabled": True},
            },
            options={"idempotency_key": f"order-{order.id}"},
        )
        order.payment_intent_id = intent.id
        order.save(update_fields=["payment_intent_id", "updated_at"])
    return {"client_secret": intent.client_secret, "payment_intent_id": intent.id}


def handle_event(event: dict) -> str:
    """Apply a verified Stripe event. Safe to call repeatedly with the same event."""
    event_id, event_type = event["id"], event["type"]
    try:
        with transaction.atomic():
            ProcessedWebhookEvent.objects.create(event_id=event_id, event_type=event_type)
            result = _apply(event_type, event["data"]["object"])
    except IntegrityError:
        logger.info("Duplicate webhook ignored id=%s", event_id)
        return "duplicate"
    return result


def _apply(event_type: str, intent: dict) -> str:
    if event_type not in {"payment_intent.succeeded", "payment_intent.payment_failed"}:
        return "ignored"
    order = Order.objects.filter(payment_intent_id=intent["id"]).first()
    if order is None:
        logger.warning("Webhook for unknown PaymentIntent %s", intent["id"])
        return "unknown_order"
    if event_type == "payment_intent.payment_failed":
        logger.info("Payment failed order=%s", order.number)
        return "payment_failed"
    if intent.get("amount_received") != to_minor_units(order.total):
        logger.error("Amount mismatch order=%s received=%s", order.number, intent.get("amount_received"))
        return "amount_mismatch"
    try:
        order_services.transition(order, Order.Status.PAID)
    except BusinessRuleError:
        # e.g. the reservation expired and the order was cancelled before the
        # payment landed. Acknowledge the event (so Stripe stops retrying) and
        # flag it loudly for a manual refund.
        logger.error("Payment received for non-payable order=%s status=%s: refund required", order.number, order.status)
        return "refund_required"
    return "paid"


def simulate_payment(order: Order) -> Order:
    """Local demo only: mark an order paid without Stripe."""
    if not settings.PAYMENTS_SIMULATED:
        raise BusinessRuleError("Simulated payments are disabled.", code="payments_unavailable")
    _assert_payable(order)
    return order_services.transition(order, Order.Status.PAID, require_from=(Order.Status.PENDING_PAYMENT,))
