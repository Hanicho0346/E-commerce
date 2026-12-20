from django.contrib import admin

from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = [
        "product",
        "variant",
        "designer",
        "product_title",
        "size",
        "color",
        "unit_price",
        "unit_royalty",
        "quantity",
    ]
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "user", "status", "total", "created_at", "paid_at"]
    list_filter = ["status"]
    search_fields = ["number", "user__email", "shipping_name"]
    readonly_fields = ["number", "subtotal", "shipping_fee", "total", "payment_reference", "paid_at", "created_at"]
    inlines = [OrderItemInline]
