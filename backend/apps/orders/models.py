import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.common.ethiopia import COUNTRY_CODE, Region


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "pending_payment", "Awaiting payment"
        PAID = "paid", "Paid"
        SHIPPED = "shipped", "Shipped"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    # Allowed state machine edges. Anything else is rejected by services.transition().
    TRANSITIONS: dict[str, set[str]] = {
        Status.PENDING_PAYMENT: {Status.PAID, Status.CANCELLED},
        Status.PAID: {Status.SHIPPED, Status.CANCELLED},
        Status.SHIPPED: {Status.DELIVERED},
        Status.DELIVERED: set(),
        Status.CANCELLED: set(),
    }
    # Statuses where money has been taken and the sale counts.
    FULFILMENT_STATUSES = (Status.PAID, Status.SHIPPED, Status.DELIVERED)

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    number = models.CharField(max_length=16, unique=True, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_PAYMENT, db_index=True)

    # Delivery snapshot (an order must not change if the user edits their profile).
    # Threadline only delivers inside Ethiopia, where couriers work from a
    # region, city, sub-city/woreda, a landmark and a phone number.
    shipping_name = models.CharField(max_length=120)
    shipping_email = models.EmailField()
    shipping_phone = models.CharField(max_length=13, help_text="Ethiopian mobile number, +2519XXXXXXXX")
    shipping_region = models.CharField(max_length=30, choices=Region.choices)
    shipping_city = models.CharField(max_length=100)
    shipping_subcity = models.CharField(max_length=100, help_text="Sub-city and/or woreda")
    shipping_line1 = models.CharField(max_length=200, help_text="Street, house number or landmark")
    shipping_line2 = models.CharField(max_length=200, blank=True)
    shipping_country = models.CharField(max_length=2, default=COUNTRY_CODE, editable=False)

    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    shipping_fee = models.DecimalField(max_digits=10, decimal_places=2)
    total = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default="ETB")

    # Chapa transaction reference (tx_ref) of the latest checkout attempt, and
    # the hosted checkout page for it.
    payment_reference = models.CharField(max_length=60, blank=True, null=True, unique=True)
    checkout_url = models.URLField(max_length=500, blank=True)
    reserved_until = models.DateTimeField(help_text="Unpaid orders release their stock after this time.")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(total__gte=0), name="order_total_non_negative"),
        ]

    def __str__(self) -> str:
        return f"Order {self.number}"

    def save(self, *args, **kwargs):
        if not self.number:
            self.number = "TL-" + uuid.uuid4().hex[:10].upper()
        super().save(*args, **kwargs)

    def can_transition_to(self, new_status: str) -> bool:
        return new_status in self.TRANSITIONS.get(self.status, set())


class OrderItem(models.Model):
    """A line on an order. Prices and names are snapshots taken at checkout."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey("catalog.Product", on_delete=models.SET_NULL, null=True, related_name="order_items")
    variant = models.ForeignKey(
        "catalog.GarmentVariant", on_delete=models.SET_NULL, null=True, related_name="order_items"
    )
    designer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="sold_items"
    )
    product_title = models.CharField(max_length=220)
    size = models.CharField(max_length=4)
    color = models.CharField(max_length=40)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    unit_royalty = models.DecimalField(max_digits=8, decimal_places=2)
    quantity = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(quantity__gte=1), name="order_item_quantity_positive"),
        ]

    def __str__(self) -> str:
        return f"{self.quantity} × {self.product_title}"

    @property
    def line_total(self) -> Decimal:
        return self.unit_price * self.quantity

    @property
    def royalty_total(self) -> Decimal:
        return self.unit_royalty * self.quantity
