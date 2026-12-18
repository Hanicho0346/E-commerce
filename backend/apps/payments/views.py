import json
import logging

import stripe
from django.conf import settings
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer

from . import services

logger = logging.getLogger("apps.payments")


class OrderRefSerializer(serializers.Serializer):
    order = serializers.UUIDField()


class PaymentConfigView(APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(tags=["payments"], responses=dict)
    def get(self, request):
        """Tells the frontend which payment mode is active."""
        mode = "stripe" if settings.STRIPE_SECRET_KEY else ("simulated" if settings.PAYMENTS_SIMULATED else "disabled")
        return Response({"mode": mode, "currency": settings.CURRENCY})


class PaymentIntentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["payments"], request=OrderRefSerializer, responses=dict)
    def post(self, request):
        body = OrderRefSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        order = get_object_or_404(Order, pk=body.validated_data["order"], user=request.user)
        return Response(services.create_payment_intent(order))


class SimulatePaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["payments"], request=OrderRefSerializer, responses=OrderSerializer)
    def post(self, request):
        body = OrderRefSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        order = get_object_or_404(Order, pk=body.validated_data["order"], user=request.user)
        order = services.simulate_payment(order)
        return Response(OrderSerializer(order, context={"request": request}).data)


class StripeWebhookView(APIView):
    """Receives Stripe events. Authenticated by signature, not by user session."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = []

    @extend_schema(tags=["payments"], request=None, responses={200: dict, 400: dict})
    def post(self, request):
        if not settings.STRIPE_WEBHOOK_SECRET:
            return Response({"error": {"code": "not_configured", "message": "Webhook not configured."}}, status=503)
        payload = request.body
        try:
            # Verifies the HMAC signature and timestamp tolerance (replay protection).
            stripe.Webhook.construct_event(
                payload, request.META.get("HTTP_STRIPE_SIGNATURE", ""), settings.STRIPE_WEBHOOK_SECRET
            )
        except (ValueError, stripe.SignatureVerificationError):
            logger.warning("Rejected webhook with invalid signature")
            return Response({"error": {"code": "invalid_signature", "message": "Invalid signature."}}, status=400)
        # Signature verified: the raw payload is authentic, so use it as plain data.
        result = services.handle_event(json.loads(payload))
        return Response({"received": True, "result": result}, status=status.HTTP_200_OK)
