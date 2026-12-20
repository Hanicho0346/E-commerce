from django.urls import path

from . import views

urlpatterns = [
    path("config/", views.PaymentConfigView.as_view(), name="payment-config"),
    path("checkout/", views.CheckoutView.as_view(), name="payment-checkout"),
    path("verify/", views.VerifyView.as_view(), name="payment-verify"),
    path("simulate/", views.SimulatePaymentView.as_view(), name="payment-simulate"),
    path("chapa/callback/", views.ChapaCallbackView.as_view(), name="chapa-callback"),
    path("chapa/webhook/", views.ChapaWebhookView.as_view(), name="chapa-webhook"),
]
