"""
Payments through Chapa (https://developer.chapa.co): Telebirr, CBE Birr,
M-Pesa, bank transfer and cards, settled in Ethiopian Birr.

Flow:
1. ``start_checkout`` asks Chapa for a hosted checkout page for the order and
   returns its URL; the customer pays there.
2. Chapa then notifies us (callback URL, webhook) and sends the customer back.
   Every one of those paths ends in ``confirm_payment(tx_ref)``.
3. ``confirm_payment`` never trusts the notification itself: it asks Chapa's
   verify endpoint, checks status, amount and currency against the order, and
   only then marks the order paid. Repeats are harmless.
"""

import logging
import secrets
from decimal import Decimal, InvalidOperation
from typing import Any

import requests
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import exceptions

from apps.common.ethiopia import local_phone
from apps.common.exceptions import BusinessRuleError
from apps.orders import services as order_services
from apps.orders.models import Order

from .models import ProcessedWebhookEvent

logger = logging.getLogger("apps.payments")

TIMEOUT_SECONDS = 15


class PaymentGatewayError(exceptions.APIException):
    status_code = 502
    default_code = "payment_gateway_error"
    default_detail = "We couldn't reach the payment provider. Please try again."


def _chapa(method: str, path: str, payload: dict | None = None) -> dict[str, Any]:
    if not settings.CHAPA_SECRET_KEY:
        raise BusinessRuleError("Online payments are not configured on this server.", code="payments_unavailable")
    try:
        resp = requests.request(
            method,
            f"{settings.CHAPA_API_URL}{path}",
            json=payload,
            headers={"Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}"},
            timeout=TIMEOUT_SECONDS,
        )
        body = resp.json()
    except (requests.RequestException, ValueError) as exc:
        logger.error("Chapa request failed %s %s: %s", method, path, exc)
        raise PaymentGatewayError() from exc
    if not resp.ok or body.get("status") != "success":
        logger.error("Chapa rejected %s %s status=%s message=%s", method, path, resp.status_code, body.get("message"))
        raise PaymentGatewayError()
    return body


def _assert_payable(order: Order) -> None:
    if order.status != Order.Status.PENDING_PAYMENT:
        raise BusinessRuleError("This order is not awaiting payment.", code="not_payable")
    if order.reserved_until < timezone.now():
        raise BusinessRuleError("This order's reservation has expired. Please check out again.", code="expired")


def _new_reference(order: Order) -> str:
    # Chapa needs a fresh tx_ref per checkout attempt; the order number prefix
    # lets us find the order again from any reference.
    return f"{order.number}-{secrets.token_hex(3)}"


def order_number_from_reference(tx_ref: str) -> str:
    return tx_ref.rsplit("-", 1)[0]


def start_checkout(order: Order, *, callback_url: str) -> dict[str, str]:
    """Return a Chapa checkout URL for an unpaid order, reusing an open one."""
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order.pk)
        _assert_payable(order)
        if order.checkout_url:
            return {"checkout_url": order.checkout_url}

        first, _, last = order.shipping_name.partition(" ")
        tx_ref = _new_reference(order)
        body = _chapa(
            "POST",
            "/transaction/initialize",
            {
                "amount": str(order.total),
                "currency": order.currency,
                "email": order.shipping_email,
                "first_name": first,
                "last_name": last or first,
                "phone_number": local_phone(order.shipping_phone),
                "tx_ref": tx_ref,
                "callback_url": callback_url,
                "return_url": f"{settings.FRONTEND_URL}/orders/{order.id}?payment=return",
                "customization": {"title": "Threadline", "description": f"Order {order.number}"},
            },
        )
        order.payment_reference = tx_ref
        order.checkout_url = body["data"]["checkout_url"]
        order.save(update_fields=["payment_reference", "checkout_url", "updated_at"])
    logger.info("Chapa checkout started order=%s tx_ref=%s", order.number, tx_ref)
    return {"checkout_url": order.checkout_url}


def confirm_payment(tx_ref: str) -> str:
    """Verify a Chapa transaction and mark its order paid. Safe to call repeatedly."""
    order = Order.objects.filter(number=order_number_from_reference(tx_ref)).first()
    if order is None:
        logger.warning("Chapa notification for unknown reference %s", tx_ref)
        return "unknown_order"
    if order.status != Order.Status.PENDING_PAYMENT and ProcessedWebhookEvent.objects.filter(event_id=tx_ref).exists():
        return "duplicate"

    data = _chapa("GET", f"/transaction/verify/{tx_ref}").get("data") or {}
    if data.get("tx_ref", tx_ref) != tx_ref:
        logger.error("Chapa verify returned a different reference for %s", tx_ref)
        return "reference_mismatch"
    if data.get("status") != "success":
        return "not_paid"
    try:
        amount = Decimal(str(data.get("amount")))
    except InvalidOperation:
        amount = None
    if amount != order.total or str(data.get("currency", "")).upper() != order.currency.upper():
        logger.error("Amount mismatch order=%s paid=%s %s", order.number, data.get("amount"), data.get("currency"))
        return "amount_mismatch"

    try:
        with transaction.atomic():
            ProcessedWebhookEvent.objects.create(event_id=tx_ref, event_type="chapa.charge.success")
            try:
                order_services.transition(order, Order.Status.PAID, require_from=(Order.Status.PENDING_PAYMENT,))
            except BusinessRuleError:
                # e.g. the reservation expired and the order was cancelled
                # before the payment landed. Record it and flag it loudly for
                # a manual refund.
                logger.error(
                    "Payment received for non-payable order=%s status=%s: refund required", order.number, order.status
                )
                return "refund_required"
    except IntegrityError:
        return "duplicate"
    logger.info("Order paid via Chapa order=%s tx_ref=%s", order.number, tx_ref)
    return "paid"


def refresh_payment(order: Order) -> Order:
    """Called when the customer returns from Chapa: confirm the latest attempt if there is one."""
    if order.status == Order.Status.PENDING_PAYMENT and order.payment_reference and settings.CHAPA_SECRET_KEY:
        confirm_payment(order.payment_reference)
        order.refresh_from_db()
    return order


def simulate_payment(order: Order) -> Order:
    """Local demo only: mark an order paid without Chapa."""
    if not settings.PAYMENTS_SIMULATED:
        raise BusinessRuleError("Simulated payments are disabled.", code="payments_unavailable")
    _assert_payable(order)
    return order_services.transition(order, Order.Status.PAID, require_from=(Order.Status.PENDING_PAYMENT,))
