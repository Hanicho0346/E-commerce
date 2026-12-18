from django.db.models import Avg, Count
from rest_framework import serializers

from apps.accounts.models import DesignerProfile

from .models import Design, Garment, GarmentVariant, Product, Review


class GarmentVariantSerializer(serializers.ModelSerializer):
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = GarmentVariant
        fields = ["id", "size", "color", "color_hex", "sku", "stock", "in_stock"]

    def get_in_stock(self, obj) -> bool:
        return obj.stock > 0


class GarmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Garment
        fields = ["id", "name", "slug", "description", "fabric", "base_price"]


class DesignerSummarySerializer(serializers.Serializer):
    display_name = serializers.CharField()
    slug = serializers.CharField()


def designer_summary(user) -> dict | None:
    profile: DesignerProfile | None = getattr(user, "designer_profile", None)
    if profile is None:
        return None
    return {"display_name": profile.display_name, "slug": profile.slug}


class ProductListSerializer(serializers.ModelSerializer):
    title = serializers.CharField(read_only=True)
    image = serializers.ImageField(source="design.image", read_only=True)
    design_title = serializers.CharField(source="design.title", read_only=True)
    garment = serializers.CharField(source="garment.name", read_only=True)
    designer = serializers.SerializerMethodField()
    rating = serializers.FloatField(source="avg_rating", read_only=True, allow_null=True)
    review_count = serializers.IntegerField(read_only=True)
    colors = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "slug",
            "title",
            "design_title",
            "garment",
            "image",
            "price",
            "designer",
            "rating",
            "review_count",
            "units_sold",
            "colors",
            "created_at",
        ]

    def get_designer(self, obj) -> dict | None:
        return designer_summary(obj.design.designer)

    def get_colors(self, obj) -> list[dict]:
        seen: dict[str, str] = {}
        for v in obj.garment.variants.all():
            seen.setdefault(v.color, v.color_hex)
        return [{"name": k, "hex": v} for k, v in seen.items()]


class ProductDetailSerializer(ProductListSerializer):
    description = serializers.CharField(source="design.description", read_only=True)
    tags = serializers.ListField(source="design.tag_list", read_only=True)
    garment_detail = GarmentSerializer(source="garment", read_only=True)
    variants = serializers.SerializerMethodField()

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + ["description", "tags", "garment_detail", "variants"]

    def get_variants(self, obj) -> list[dict]:
        variants = sorted(
            obj.garment.variants.all(), key=lambda v: (v.color, GarmentVariant.SIZE_ORDER.get(v.size, 99))
        )
        return GarmentVariantSerializer(variants, many=True).data


class ReviewSerializer(serializers.ModelSerializer):
    author = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = Review
        fields = ["id", "author", "rating", "comment", "created_at"]
        read_only_fields = ["id", "author", "created_at"]


class DesignSerializer(serializers.ModelSerializer):
    """Designer-facing: their own uploads and moderation status."""

    product_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Design
        fields = [
            "id",
            "title",
            "slug",
            "description",
            "image",
            "tags",
            "status",
            "rejection_reason",
            "created_at",
            "reviewed_at",
            "product_count",
        ]
        read_only_fields = ["id", "slug", "status", "rejection_reason", "created_at", "reviewed_at"]

    def update(self, instance, validated_data):
        # Changing the artwork sends the design back for moderation.
        if "image" in validated_data and instance.status != Design.Status.PENDING:
            instance.status = Design.Status.PENDING
            instance.reviewed_at = None
            instance.rejection_reason = ""
        return super().update(instance, validated_data)


class StaffDesignSerializer(DesignSerializer):
    designer = serializers.SerializerMethodField()

    class Meta(DesignSerializer.Meta):
        fields = DesignSerializer.Meta.fields + ["designer"]

    def get_designer(self, obj) -> dict | None:
        return designer_summary(obj.designer)


class RejectDesignSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300)


class DesignerProductSerializer(serializers.ModelSerializer):
    """Designer creates a product by choosing an approved design, a garment and a royalty."""

    design = serializers.PrimaryKeyRelatedField(queryset=Design.objects.none())
    garment = serializers.PrimaryKeyRelatedField(queryset=Garment.objects.filter(is_active=True))
    title = serializers.CharField(read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "slug",
            "title",
            "design",
            "garment",
            "royalty",
            "price",
            "is_active",
            "units_sold",
            "created_at",
        ]
        read_only_fields = ["id", "slug", "price", "units_sold", "created_at"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            self.fields["design"].queryset = Design.objects.filter(designer=request.user)

    def validate_design(self, design: Design) -> Design:
        if design.status != Design.Status.APPROVED:
            raise serializers.ValidationError("Only approved designs can be put on products.")
        return design

    def validate(self, attrs):
        if self.instance is None:
            if Product.objects.filter(design=attrs["design"], garment=attrs["garment"]).exists():
                raise serializers.ValidationError("This design is already listed on that garment.")
        elif attrs.get("design", self.instance.design) != self.instance.design or (
            attrs.get("garment", self.instance.garment) != self.instance.garment
        ):
            raise serializers.ValidationError("Design and garment cannot be changed; create a new product instead.")
        return attrs


class DesignerPublicSerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = DesignerProfile
        fields = ["display_name", "slug", "bio", "location", "product_count"]


def annotate_ratings(queryset):
    return queryset.annotate(avg_rating=Avg("reviews__rating"), review_count=Count("reviews", distinct=True))
