import hashlib
import hmac
import json

import pytest
from django.urls import reverse

from apps.orders.models import Order
from apps.payments import services as payment_services

from .conftest import SHIPPING, WEBHOOK_SECRET, auth_client

pytestmark = pytest.mark.django_db


def place(user, product, variant, qty=1) -> Order:
    res = auth_client(user).post(
        reverse("order-list"),
        {"items": [{"product": product.id, "variant": variant.id, "quantity": qty}], "shipping": SHIPPING},
        format="json",
    )
    return Order.objects.get(pk=res.data["id"])


class FakeChapa:
    """Stands in for Chapa's HTTP API; records calls and returns canned responses."""

    def __init__(self):
        self.calls: list[tuple[str, str, dict | None]] = []
        self.verify: dict = {}

    def __call__(self, method, path, payload=None):
        self.calls.append((method, path, payload))
        if path == "/transaction/initialize":
            return {"status": "success", "data": {"checkout_url": f"https://checkout.chapa.co/pay/{payload['tx_ref']}"}}
        if path.startswith("/transaction/verify/"):
            tx_ref = path.rsplit("/", 1)[1]
            return {"status": "success", "data": {"tx_ref": tx_ref, **self.verify}}
        raise AssertionError(f"unexpected Chapa call {method} {path}")


@pytest.fixture
def chapa(settings, monkeypatch):
    settings.CHAPA_SECRET_KEY = "CHASECK_TEST-fake"
    settings.PAYMENTS_SIMULATED = False
    fake = FakeChapa()
    monkeypatch.setattr(payment_services, "_chapa", fake)
    return fake


def paid(order: Order, **overrides) -> dict:
    return {"status": "success", "amount": str(order.total), "currency": "ETB", **overrides}


def start(customer, order) -> str:
    res = auth_client(customer).post(reverse("payment-checkout"), {"order": str(order.id)})
    assert res.status_code == 200, res.data
    order.refresh_from_db()
    return res.data["checkout_url"]


def test_checkout_sends_order_to_chapa(chapa, customer, product, variant_m):
    order = place(customer, product, variant_m)
    url = start(customer, order)
    _, _, payload = chapa.calls[0]
    assert payload["amount"] == str(order.total)
    assert payload["currency"] == "ETB"
    assert payload["phone_number"] == "0911223344"
    assert payload["tx_ref"] == order.payment_reference
    assert payload["tx_ref"].startswith(order.number + "-")
    assert payload["return_url"].endswith(f"/orders/{order.id}?payment=return")
    assert url == order.checkout_url


def test_checkout_reuses_open_session(chapa, customer, product, variant_m):
    order = place(customer, product, variant_m)
    assert start(customer, order) == start(customer, order)
    assert len(chapa.calls) == 1


def test_verified_payment_marks_paid_once(chapa, api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    start(customer, order)
    chapa.verify = paid(order)
    callback = reverse("chapa-callback")
    assert api.get(callback, {"trx_ref": order.payment_reference, "status": "success"}).data["result"] == "paid"
    assert api.get(callback, {"trx_ref": order.payment_reference}).data["result"] == "duplicate"
    order.refresh_from_db()
    product.refresh_from_db()
    assert order.status == "paid"
    assert product.units_sold == 1


def test_callback_query_string_is_not_trusted(chapa, api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    start(customer, order)
    chapa.verify = paid(order, status="failed")
    res = api.get(reverse("chapa-callback"), {"trx_ref": order.payment_reference, "status": "success"})
    assert res.data["result"] == "not_paid"
    order.refresh_from_db()
    assert order.status == "pending_payment"


@pytest.mark.parametrize("overrides", [{"amount": "1.00"}, {"currency": "USD"}])
def test_amount_or_currency_mismatch_not_paid(chapa, api, customer, product, variant_m, overrides):
    order = place(customer, product, variant_m)
    start(customer, order)
    chapa.verify = paid(order, **overrides)
    assert api.get(reverse("chapa-callback"), {"trx_ref": order.payment_reference}).data["result"] == "amount_mismatch"
    order.refresh_from_db()
    assert order.status == "pending_payment"


def test_payment_after_cancellation_flagged(chapa, api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    start(customer, order)
    auth_client(customer).post(reverse("order-cancel", args=[order.id]))
    chapa.verify = paid(order)
    assert api.get(reverse("chapa-callback"), {"trx_ref": order.payment_reference}).data["result"] == "refund_required"


def test_customer_return_verifies_payment(chapa, customer, product, variant_m):
    order = place(customer, product, variant_m)
    start(customer, order)
    chapa.verify = paid(order)
    res = auth_client(customer).post(reverse("payment-verify"), {"order": str(order.id)})
    assert res.status_code == 200
    assert res.data["status"] == "paid"


def signed_webhook(api, body: dict, secret=WEBHOOK_SECRET):
    raw = json.dumps(body).encode()
    sig = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    return api.post(reverse("chapa-webhook"), data=raw, content_type="application/json", HTTP_X_CHAPA_SIGNATURE=sig)


def test_webhook_rejects_bad_signature(chapa, api):
    res = api.post(reverse("chapa-webhook"), data=b"{}", content_type="application/json", HTTP_X_CHAPA_SIGNATURE="bad")
    assert res.status_code == 400


def test_signed_webhook_confirms_payment(chapa, api, customer, product, variant_m):
    order = place(customer, product, variant_m)
    start(customer, order)
    chapa.verify = paid(order)
    res = signed_webhook(api, {"event": "charge.success", "tx_ref": order.payment_reference, "status": "success"})
    assert res.status_code == 200
    assert res.data["result"] == "paid"


def test_checkout_unavailable_without_chapa_key(customer, product, variant_m):
    order = place(customer, product, variant_m)
    res = auth_client(customer).post(reverse("payment-checkout"), {"order": str(order.id)})
    assert res.status_code == 409
    assert res.data["error"]["code"] == "payments_unavailable"


def test_gateway_failure_is_a_502(settings, monkeypatch, customer, product, variant_m):
    settings.CHAPA_SECRET_KEY = "CHASECK_TEST-fake"

    def boom(*args, **kwargs):
        raise payment_services.requests.ConnectionError("down")

    monkeypatch.setattr(payment_services.requests, "request", boom)
    order = place(customer, product, variant_m)
    res = auth_client(customer).post(reverse("payment-checkout"), {"order": str(order.id)})
    assert res.status_code == 502
    assert res.data["error"]["code"] == "payment_gateway_error"


def test_simulated_payment_disabled_in_production(settings, customer, product, variant_m):
    settings.PAYMENTS_SIMULATED = False
    order = place(customer, product, variant_m)
    res = auth_client(customer).post(reverse("payment-simulate"), {"order": str(order.id)})
    assert res.status_code == 409


def test_cannot_pay_someone_elses_order(customer, other_customer, product, variant_m):
    order = place(customer, product, variant_m)
    res = auth_client(other_customer).post(reverse("payment-simulate"), {"order": str(order.id)})
    assert res.status_code == 404


def test_payment_config(api, settings):
    assert api.get(reverse("payment-config")).data == {"mode": "simulated", "currency": "ETB"}
    settings.CHAPA_SECRET_KEY = "CHASECK_TEST-fake"
    assert api.get(reverse("payment-config")).data["mode"] == "chapa"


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
