from rest_framework import serializers

from .models import Order, OrderItem
from .services import MAX_QTY_PER_LINE


class OrderLineInputSerializer(serializers.Serializer):
    product = serializers.IntegerField(min_value=1)
    variant = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_QTY_PER_LINE)


class ShippingSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    email = serializers.EmailField()
    line1 = serializers.CharField(max_length=200)
    line2 = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    city = serializers.CharField(max_length=100)
    postal_code = serializers.RegexField(r"^[A-Za-z0-9 \-]{3,10}$", max_length=20)
    country = serializers.RegexField(r"^[A-Za-z]{2}$", help_text="ISO 3166-1 alpha-2, e.g. US")

    def validate_country(self, value: str) -> str:
        return value.upper()


class CheckoutSerializer(serializers.Serializer):
    items = OrderLineInputSerializer(many=True, allow_empty=False)
    shipping = ShippingSerializer()


class OrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True, default=None)
    image = serializers.ImageField(source="product.design.image", read_only=True, default=None)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_slug",
            "product_title",
            "image",
            "size",
            "color",
            "unit_price",
            "quantity",
            "line_total",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    shipping = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "number",
            "status",
            "status_label",
            "items",
            "subtotal",
            "shipping_fee",
            "total",
            "currency",
            "shipping",
            "reserved_until",
            "created_at",
            "paid_at",
        ]

    def get_shipping(self, obj) -> dict:
        return {
            "name": obj.shipping_name,
            "email": obj.shipping_email,
            "line1": obj.shipping_line1,
            "line2": obj.shipping_line2,
            "city": obj.shipping_city,
            "postal_code": obj.shipping_postal_code,
            "country": obj.shipping_country,
        }


class StaffOrderSerializer(OrderSerializer):
    customer = serializers.EmailField(source="user.email", read_only=True)

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + ["customer"]


class StatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
