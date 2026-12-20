import hashlib
import hmac
import json
import logging

from django.conf import settings
from django.shortcuts import get_object_or_404
from django.urls import reverse
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer

from . import services

logger = logging.getLogger("apps.payments")


class OrderRefSerializer(serializers.Serializer):
    order = serializers.UUIDField()


def _own_order(request) -> Order:
    body = OrderRefSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    return get_object_or_404(Order, pk=body.validated_data["order"], user=request.user)


class PaymentConfigView(APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(tags=["payments"], responses=dict)
    def get(self, request):
        """Tells the frontend which payment mode is active."""
        mode = "chapa" if settings.CHAPA_SECRET_KEY else ("simulated" if settings.PAYMENTS_SIMULATED else "disabled")
        return Response({"mode": mode, "currency": settings.CURRENCY})


class CheckoutView(APIView):
    """Start (or resume) a Chapa checkout and get the hosted payment page URL."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["payments"], request=OrderRefSerializer, responses=dict)
    def post(self, request):
        order = _own_order(request)
        callback_url = request.build_absolute_uri(reverse("chapa-callback"))
        return Response(services.start_checkout(order, callback_url=callback_url))


class VerifyView(APIView):
    """Called when the customer returns from Chapa: re-checks the payment and returns the order."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["payments"], request=OrderRefSerializer, responses=OrderSerializer)
    def post(self, request):
        order = services.refresh_payment(_own_order(request))
        return Response(OrderSerializer(order, context={"request": request}).data)


class SimulatePaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["payments"], request=OrderRefSerializer, responses=OrderSerializer)
    def post(self, request):
        order = services.simulate_payment(_own_order(request))
        return Response(OrderSerializer(order, context={"request": request}).data)


class ChapaCallbackView(APIView):
    """
    Chapa calls this (GET) after a payment attempt. The query string is not
    trusted: the reference is re-verified with Chapa before anything changes.
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["payments"],
        parameters=[OpenApiParameter("trx_ref", str, required=True)],
        responses={200: dict, 400: dict},
    )
    def get(self, request):
        tx_ref = request.query_params.get("trx_ref") or request.query_params.get("tx_ref")
        if not tx_ref:
            return Response({"error": {"code": "missing_reference", "message": "Missing trx_ref."}}, status=400)
        return Response({"received": True, "result": services.confirm_payment(tx_ref)})


class ChapaWebhookView(APIView):
    """
    Receives Chapa webhook events. When a secret hash is configured, the body
    must carry a valid HMAC-SHA256 signature; either way the transaction is
    re-verified with Chapa before the order changes.
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = []

    @extend_schema(tags=["payments"], request=None, responses={200: dict, 400: dict})
    def post(self, request):
        payload = request.body
        secret = settings.CHAPA_WEBHOOK_SECRET
        if secret:
            expected = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
            signatures = [request.headers.get("x-chapa-signature", ""), request.headers.get("chapa-signature", "")]
            if not any(sig and hmac.compare_digest(sig, expected) for sig in signatures):
                logger.warning("Rejected Chapa webhook with invalid signature")
                return Response({"error": {"code": "invalid_signature", "message": "Invalid signature."}}, status=400)
        try:
            event = json.loads(payload)
        except ValueError:
            return Response({"error": {"code": "invalid_payload", "message": "Invalid JSON."}}, status=400)
        tx_ref = (event.get("tx_ref") or event.get("trx_ref")) if isinstance(event, dict) else None
        if not tx_ref:
            return Response({"received": True, "result": "ignored"})
        return Response({"received": True, "result": services.confirm_payment(tx_ref)}, status=status.HTTP_200_OK)
