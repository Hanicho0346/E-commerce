from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from apps.catalog.models import GarmentVariant, Product
from apps.common.exceptions import BusinessRuleError
from apps.orders import services
from apps.orders.models import Order

from .conftest import SHIPPING, auth_client

pytestmark = pytest.mark.django_db


def checkout(user, product, variant, qty=1):
    return auth_client(user).post(
        reverse("order-list"),
        {"items": [{"product": product.id, "variant": variant.id, "quantity": qty}], "shipping": SHIPPING},
        format="json",
    )


def test_checkout_computes_totals_server_side(customer, product, variant_m):
    res = checkout(customer, product, variant_m, qty=2)
    assert res.status_code == 201, res.data
    assert res.data["subtotal"] == "1600.00"
    assert res.data["shipping_fee"] == "200.00"
    assert res.data["total"] == "1800.00"
    assert res.data["status"] == "pending_payment"
    assert res.data["currency"] == "ETB"
    assert res.data["shipping"]["country"] == "ET"
    assert res.data["shipping"]["phone"] == "+251911223344"  # normalised


def test_free_shipping_over_threshold(customer, product, variant_m):
    res = checkout(customer, product, variant_m, qty=4)  # 3,200 Birr, over the 3,000 threshold
    assert res.data["shipping_fee"] == "0.00"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("phone", "+1 503 555 0100"),  # not Ethiopian
        ("phone", "0811223344"),  # not a mobile prefix
        ("region", "california"),
        ("subcity", ""),
    ],
)
def test_checkout_requires_an_ethiopian_address(customer, product, variant_m, field, value):
    res = auth_client(customer).post(
        reverse("order-list"),
        {
            "items": [{"product": product.id, "variant": variant_m.id, "quantity": 1}],
            "shipping": {**SHIPPING, field: value},
        },
        format="json",
    )
    assert res.status_code == 400
    assert field in res.data["error"]["details"]["shipping"]


def test_checkout_reserves_stock(customer, product, variant_m):
    checkout(customer, product, variant_m, qty=3)
    variant_m.refresh_from_db()
    assert variant_m.stock == 2


def test_insufficient_stock_is_conflict(customer, product, variant_l):
    res = checkout(customer, product, variant_l, qty=2)
    assert res.status_code == 409
    assert res.data["error"]["code"] == "insufficient_stock"
    variant_l.refresh_from_db()
    assert variant_l.stock == 1  # nothing reserved on failure


def test_last_unit_cannot_be_sold_twice(customer, other_customer, product, variant_l):
    assert checkout(customer, product, variant_l).status_code == 201
    assert checkout(other_customer, product, variant_l).status_code == 409


def test_duplicate_lines_are_merged_for_stock_check(customer, product, variant_l):
    res = auth_client(customer).post(
        reverse("order-list"),
        {"items": [{"product": product.id, "variant": variant_l.id, "quantity": 1}] * 2, "shipping": SHIPPING},
        format="json",
    )
    assert res.status_code == 409


def test_variant_must_belong_to_product_garment(customer, product, db):
    from apps.catalog.models import Garment

    other = Garment.objects.create(name="Hoodie", base_price=Decimal("30"))
    foreign = GarmentVariant.objects.create(garment=other, size="M", color="Grey", sku="HD-GRY-M", stock=10)
    res = checkout(customer, product, foreign)
    assert res.status_code == 409
    assert res.data["error"]["code"] == "invalid_variant"


def test_inactive_product_cannot_be_bought(customer, product, variant_m):
    Product.objects.filter(pk=product.pk).update(is_active=False)
    assert checkout(customer, product, variant_m).status_code == 409


def test_checkout_validation(customer, product, variant_m):
    client = auth_client(customer)
    bad = client.post(reverse("order-list"), {"items": [], "shipping": SHIPPING}, format="json")
    assert bad.status_code == 400
    bad_qty = client.post(
        reverse("order-list"),
        {"items": [{"product": product.id, "variant": variant_m.id, "quantity": 0}], "shipping": SHIPPING},
        format="json",
    )
    assert bad_qty.status_code == 400


def test_checkout_requires_auth(api, product, variant_m):
    res = api.post(reverse("order-list"), {"items": [], "shipping": SHIPPING}, format="json")
    assert res.status_code == 401


def test_customers_cannot_see_each_others_orders(customer, other_customer, product, variant_m):
    order_id = checkout(customer, product, variant_m).data["id"]
    assert auth_client(other_customer).get(reverse("order-detail", args=[order_id])).status_code == 404


def test_cancel_releases_stock(customer, product, variant_m):
    order_id = checkout(customer, product, variant_m, qty=2).data["id"]
    res = auth_client(customer).post(reverse("order-cancel", args=[order_id]))
    assert res.data["status"] == "cancelled"
    variant_m.refresh_from_db()
    assert variant_m.stock == 5


def test_paid_order_cannot_be_cancelled_by_customer(customer, product, variant_m):
    order_id = checkout(customer, product, variant_m).data["id"]
    auth_client(customer).post(reverse("payment-simulate"), {"order": order_id})
    res = auth_client(customer).post(reverse("order-cancel", args=[order_id]))
    assert res.status_code == 409


def test_state_machine_rejects_skips(customer, product, variant_m):
    order = Order.objects.get(pk=checkout(customer, product, variant_m).data["id"])
    with pytest.raises(BusinessRuleError):
        services.transition(order, Order.Status.SHIPPED)


def test_paid_increments_units_sold(customer, product, variant_m):
    order = Order.objects.get(pk=checkout(customer, product, variant_m, qty=2).data["id"])
    services.transition(order, Order.Status.PAID)
    services.transition(order, Order.Status.PAID)  # idempotent
    product.refresh_from_db()
    assert product.units_sold == 2


def test_expired_orders_release_stock(customer, product, variant_m):
    order = Order.objects.get(pk=checkout(customer, product, variant_m, qty=2).data["id"])
    Order.objects.filter(pk=order.pk).update(reserved_until=timezone.now() - timedelta(minutes=1))
    assert services.release_expired_orders() == 1
    order.refresh_from_db()
    variant_m.refresh_from_db()
    assert order.status == "cancelled"
    assert variant_m.stock == 5


def test_expiry_never_cancels_paid_orders(customer, product, variant_m):
    order = Order.objects.get(pk=checkout(customer, product, variant_m).data["id"])
    services.transition(order, Order.Status.PAID)
    Order.objects.filter(pk=order.pk).update(reserved_until=timezone.now() - timedelta(minutes=1))
    assert services.release_expired_orders() == 0
    order.refresh_from_db()
    assert order.status == "paid"


def test_staff_fulfilment_flow(staff, customer, product, variant_m):
    order_id = checkout(customer, product, variant_m).data["id"]
    auth_client(customer).post(reverse("payment-simulate"), {"order": order_id})
    client = auth_client(staff)
    assert (
        client.post(reverse("staff-order-status", args=[order_id]), {"status": "shipped"}).data["status"] == "shipped"
    )
    assert client.post(reverse("staff-order-status", args=[order_id]), {"status": "paid"}).status_code == 409


def test_customer_cannot_use_staff_endpoints(customer):
    assert auth_client(customer).get(reverse("staff-order-list")).status_code == 403


def test_designer_stats(designer, customer, product, variant_m):
    order_id = checkout(customer, product, variant_m, qty=2).data["id"]
    auth_client(customer).post(reverse("payment-simulate"), {"order": order_id})
    res = auth_client(designer).get(reverse("designer-stats"))
    assert res.status_code == 200
    assert res.data["units_sold"] == 2
    assert res.data["royalties_earned"] == "300.00"
    assert len(res.data["monthly"]) == 6
    assert res.data["top_products"][0]["units"] == 2
