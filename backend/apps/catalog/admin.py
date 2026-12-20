from django.contrib import admin

from .models import Design, Garment, GarmentVariant, Product, Review


class GarmentVariantInline(admin.TabularInline):
    model = GarmentVariant
    extra = 0


@admin.register(Garment)
class GarmentAdmin(admin.ModelAdmin):
    list_display = ["name", "base_price", "is_active"]
    inlines = [GarmentVariantInline]


@admin.register(GarmentVariant)
class GarmentVariantAdmin(admin.ModelAdmin):
    list_display = ["sku", "garment", "color", "size", "stock"]
    list_filter = ["garment", "color", "size"]
    list_editable = ["stock"]
    search_fields = ["sku"]


@admin.register(Design)
class DesignAdmin(admin.ModelAdmin):
    list_display = ["title", "designer", "status", "created_at"]
    list_filter = ["status"]
    search_fields = ["title", "designer__email"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["__str__", "price", "royalty", "units_sold", "is_active"]
    list_filter = ["is_active", "garment"]
    readonly_fields = ["price", "units_sold"]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ["product", "user", "rating", "created_at"]
