import json
import time

import pytest
import stripe
from django.urls import reverse

from apps.orders.models import Order

from .conftest import SHIPPING, WEBHOOK_SECRET, auth_client

pytestmark = pytest.mark.django_db


def place(user, product, variant, qty=1) -> Order:
    res = auth_client(user).post(
        reverse("order-list"),
        {"items": [{"product": product.id, "variant": variant.id, "quantity": qty}], "shipping": SHIPPING},
        format="json",
    )
    return Order.objects.get(pk=res.data["id"])


def signed_post(api, payload: dict, secret=WEBHOOK_SECRET):
    body = json.dumps(payload)
    ts = int(time.time())
    sig = stripe.WebhookSignature._compute_signature(f"{ts}.{body}", secret)
    return api.post(
        reverse("stripe-webhook"), data=body, content_type="application/json", HTTP_STRIPE_SIGNATURE=f"t={ts},v1={sig}"
    )


def event(order: Order, *, event_id="evt_1", amount=None, kind="payment_intent.succeeded"):
    return {
        "id": event_id,
        "object": "event",
        "type": kind,
        "data": {
            "object": {
                "id": order.payment_intent_id,
                "object": "payment_intent",
                "amount_received": amount if amount is not None else int(order.total * 100),
            }
        },
    }


def test_webhook_rejects_bad_signature(api):
    res = api.post(
        reverse("stripe-webhook"), data="{}", content_type="application/json", HTTP_STRIPE_SIGNATURE="t=1,v1=bad"
    )
    assert res.status_code == 400


def test_webhook_marks_paid_once(api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    Order.objects.filter(pk=order.pk).update(payment_intent_id="pi_123")
    order.refresh_from_db()
    assert signed_post(api, event(order)).data["result"] == "paid"
    assert signed_post(api, event(order)).data["result"] == "duplicate"
    order.refresh_from_db()
    product.refresh_from_db()
    assert order.status == "paid"
    assert product.units_sold == 1


def test_webhook_amount_mismatch_not_paid(api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    Order.objects.filter(pk=order.pk).update(payment_intent_id="pi_456")
    order.refresh_from_db()
    assert signed_post(api, event(order, amount=100)).data["result"] == "amount_mismatch"
    order.refresh_from_db()
    assert order.status == "pending_payment"


def test_payment_after_cancellation_flagged(api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    Order.objects.filter(pk=order.pk).update(payment_intent_id="pi_789")
    auth_client(customer).post(reverse("order-cancel", args=[order.id]))
    order.refresh_from_db()
    assert signed_post(api, event(order)).data["result"] == "refund_required"


def test_simulated_payment_disabled_in_production(settings, customer, product, variant_m):
    settings.PAYMENTS_SIMULATED = False
    order = place(customer, product, variant_m)
    res = auth_client(customer).post(reverse("payment-simulate"), {"order": str(order.id)})
    assert res.status_code == 409


def test_cannot_pay_someone_elses_order(customer, other_customer, product, variant_m):
    order = place(customer, product, variant_m)
    res = auth_client(other_customer).post(reverse("payment-simulate"), {"order": str(order.id)})
    assert res.status_code == 404


def test_payment_config(api):
    assert api.get(reverse("payment-config")).data["mode"] == "simulated"


def test_only_buyers_can_review(customer, product, variant_m):
    url = reverse("product-reviews", args=[product.slug])
    client = auth_client(customer)
    res = client.post(url, {"rating": 5, "comment": "Great"})
    assert res.status_code == 409
    assert res.data["error"]["code"] == "not_a_buyer"

    order = place(customer, product, variant_m)
    client.post(reverse("payment-simulate"), {"order": str(order.id)})
    assert client.post(url, {"rating": 5, "comment": "Great"}).status_code == 201
    assert client.post(url, {"rating": 4, "comment": "Again"}).status_code == 409
    assert client.post(url, {"rating": 9}).status_code == 400


def test_rating_aggregated_in_listing(api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    auth_client(customer).post(reverse("payment-simulate"), {"order": str(order.id)})
    auth_client(customer).post(reverse("product-reviews", args=[product.slug]), {"rating": 4})
    item = api.get(reverse("product-list")).data["results"][0]
    assert item["rating"] == 4.0
    assert item["review_count"] == 1
