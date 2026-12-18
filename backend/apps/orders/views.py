from drf_spectacular.utils import extend_schema
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from apps.common.permissions import IsDesigner, IsStaffRole

from . import services, stats
from .models import Order
from .serializers import CheckoutSerializer, OrderSerializer, StaffOrderSerializer, StatusUpdateSerializer


def _orders():
    return Order.objects.select_related("user").prefetch_related("items__product__design")


@extend_schema(tags=["orders"])
class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """The signed-in customer's orders."""

    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["status"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation has no user
            return Order.objects.none()
        return _orders().filter(user=self.request.user)

    @extend_schema(request=CheckoutSerializer, responses={201: OrderSerializer})
    def create(self, request):
        """Checkout: validates stock, reserves it, and creates an unpaid order."""
        body = CheckoutSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        lines = [
            services.LineRequest(product_id=i["product"], variant_id=i["variant"], quantity=i["quantity"])
            for i in body.validated_data["items"]
        ]
        order = services.place_order(user=request.user, lines=lines, shipping=body.validated_data["shipping"])
        return Response(
            OrderSerializer(_orders().get(pk=order.pk), context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        order = services.cancel_by_customer(self.get_object(), request.user)
        return Response(self.get_serializer(_orders().get(pk=order.pk)).data)


@extend_schema(tags=["staff"])
class StaffOrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = StaffOrderSerializer
    permission_classes = [IsStaffRole]
    filterset_fields = ["status"]
    search_fields = ["number", "user__email", "shipping_name"]

    def get_queryset(self):
        return _orders()

    @extend_schema(request=StatusUpdateSerializer)
    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        body = StatusUpdateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        order = services.transition(self.get_object(), body.validated_data["status"], actor=request.user)
        return Response(self.get_serializer(_orders().get(pk=order.pk)).data)


@extend_schema(tags=["designer workspace"], responses=dict)
@api_view(["GET"])
@permission_classes([IsDesigner])
def designer_stats_view(request):
    """Sales, royalties and moderation counts for the signed-in designer."""
    return Response(stats.designer_stats(request.user))


@extend_schema(tags=["staff"], responses=dict)
@api_view(["GET"])
@permission_classes([IsStaffRole])
def staff_overview_view(request):
    return Response(stats.staff_overview())
