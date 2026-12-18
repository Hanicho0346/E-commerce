import logging

from django.db import IntegrityError
from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.models import DesignerProfile
from apps.common.exceptions import BusinessRuleError
from apps.common.permissions import IsDesigner, IsStaffRole
from apps.orders.models import Order, OrderItem

from .filters import ProductFilter
from .models import Design, Garment, GarmentVariant, Product, Review
from .serializers import (
    DesignerProductSerializer,
    DesignerPublicSerializer,
    DesignSerializer,
    GarmentSerializer,
    ProductDetailSerializer,
    ProductListSerializer,
    RejectDesignSerializer,
    ReviewSerializer,
    StaffDesignSerializer,
    annotate_ratings,
)

logger = logging.getLogger("apps.catalog")


def published_products():
    return annotate_ratings(
        Product.objects.published()
        .select_related("design", "garment", "design__designer__designer_profile")
        .prefetch_related(Prefetch("garment__variants", queryset=GarmentVariant.objects.order_by("color", "size")))
    )


# --- Public catalogue ------------------------------------------------------


@extend_schema(tags=["catalog"])
class GarmentViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Garment.objects.filter(is_active=True)
    serializer_class = GarmentSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
    pagination_class = None


@extend_schema_view(
    list=extend_schema(
        tags=["catalog"],
        parameters=[
            OpenApiParameter("search", str, description="Search title, description, tags and designer"),
            OpenApiParameter("ordering", str, description="price, -price, -created_at, -units_sold, -avg_rating"),
        ],
    ),
    retrieve=extend_schema(tags=["catalog"]),
)
class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
    filterset_class = ProductFilter
    search_fields = [
        "design__title",
        "design__description",
        "design__tags",
        "design__designer__designer_profile__display_name",
    ]
    ordering_fields = ["price", "created_at", "units_sold", "avg_rating"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return published_products()

    def get_serializer_class(self):
        return ProductDetailSerializer if self.action == "retrieve" else ProductListSerializer

    @extend_schema(tags=["catalog"], responses=ProductListSerializer(many=True))
    @action(detail=True, methods=["get"], url_path="related", pagination_class=None)
    def related(self, request, slug=None):
        """Other products by the same designer, then same garment."""
        product = self.get_object()
        qs = (
            self.get_queryset()
            .exclude(pk=product.pk)
            .filter(Q(design__designer=product.design.designer) | Q(garment=product.garment))
            .order_by("-units_sold")[:4]
        )
        return Response(ProductListSerializer(qs, many=True, context=self.get_serializer_context()).data)


@extend_schema(tags=["reviews"])
class ProductReviewView(generics.ListCreateAPIView):
    """List a product's reviews, or add one (verified buyers only, once each)."""

    serializer_class = ReviewSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_product(self) -> Product:
        return get_object_or_404(Product.objects.published(), slug=self.kwargs["slug"])

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation has no user
            return Review.objects.none()
        return Review.objects.filter(product=self.get_product()).select_related("user")

    def perform_create(self, serializer):
        product = self.get_product()
        bought = OrderItem.objects.filter(
            order__user=self.request.user, order__status__in=Order.FULFILMENT_STATUSES, product=product
        ).exists()
        if not bought:
            raise BusinessRuleError("Only customers who bought this product can review it.", code="not_a_buyer")
        try:
            serializer.save(user=self.request.user, product=product)
        except IntegrityError as exc:
            raise BusinessRuleError("You have already reviewed this product.", code="duplicate_review") from exc


@extend_schema(tags=["designers"])
class DesignerPublicViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = DesignerPublicSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
    search_fields = ["display_name", "bio", "location"]

    def get_queryset(self):
        published = Q(
            user__designs__status=Design.Status.APPROVED,
            user__designs__products__is_active=True,
        )
        return (
            DesignerProfile.objects.filter(user__is_active=True)
            .annotate(product_count=Count("user__designs__products", filter=published, distinct=True))
            .order_by("display_name")
        )


# --- Designer workspace ----------------------------------------------------


@extend_schema(tags=["designer workspace"])
class MyDesignViewSet(viewsets.ModelViewSet):
    """A designer's own artwork. New and re-uploaded designs wait for staff review."""

    serializer_class = DesignSerializer
    permission_classes = [IsDesigner]
    filterset_fields = ["status"]
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation has no user
            return Design.objects.none()
        return (
            Design.objects.filter(designer=self.request.user)
            .annotate(product_count=Count("products"))
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        design = serializer.save(designer=self.request.user)
        logger.info("Design submitted id=%s designer=%s", design.id, self.request.user.id)

    def perform_destroy(self, instance):
        if OrderItem.objects.filter(product__design=instance).exists():
            raise BusinessRuleError(
                "This design has sales history. Deactivate its products instead of deleting it.",
                code="has_sales",
            )
        instance.delete()


@extend_schema(tags=["designer workspace"])
class MyProductViewSet(viewsets.ModelViewSet):
    serializer_class = DesignerProductSerializer
    permission_classes = [IsDesigner]
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation has no user
            return Product.objects.none()
        return Product.objects.filter(design__designer=self.request.user).select_related("design", "garment")


# --- Staff moderation ------------------------------------------------------


@extend_schema(tags=["staff"])
class StaffDesignViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = StaffDesignSerializer
    permission_classes = [IsStaffRole]
    filterset_fields = ["status"]
    ordering = ["created_at"]

    def get_queryset(self):
        return (
            Design.objects.select_related("designer__designer_profile")
            .annotate(product_count=Count("products"))
            .order_by("created_at")
        )

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        design = self.get_object()
        design.status = Design.Status.APPROVED
        design.rejection_reason = ""
        design.reviewed_at = timezone.now()
        design.save(update_fields=["status", "rejection_reason", "reviewed_at"])
        logger.info("Design approved id=%s by=%s", design.id, request.user.id)
        return Response(self.get_serializer(design).data)

    @extend_schema(request=RejectDesignSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        design = self.get_object()
        body = RejectDesignSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        design.status = Design.Status.REJECTED
        design.rejection_reason = body.validated_data["reason"]
        design.reviewed_at = timezone.now()
        design.save(update_fields=["status", "rejection_reason", "reviewed_at"])
        # A rejected design must not stay on sale.
        design.products.update(is_active=False)
        logger.info("Design rejected id=%s by=%s", design.id, request.user.id)
        return Response(self.get_serializer(design).data, status=status.HTTP_200_OK)
