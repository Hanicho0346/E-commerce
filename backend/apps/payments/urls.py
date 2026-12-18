from django.urls import path

from . import views

urlpatterns = [
    path("config/", views.PaymentConfigView.as_view(), name="payment-config"),
    path("intent/", views.PaymentIntentView.as_view(), name="payment-intent"),
    path("simulate/", views.SimulatePaymentView.as_view(), name="payment-simulate"),
    path("webhook/", views.StripeWebhookView.as_view(), name="stripe-webhook"),
]
