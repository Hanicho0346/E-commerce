from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("garments", views.GarmentViewSet, basename="garment")
router.register("products", views.ProductViewSet, basename="product")
router.register("designers", views.DesignerPublicViewSet, basename="designer")
router.register("designer/designs", views.MyDesignViewSet, basename="my-design")
router.register("designer/products", views.MyProductViewSet, basename="my-product")
router.register("staff/designs", views.StaffDesignViewSet, basename="staff-design")

urlpatterns = [
    path("products/<slug:slug>/reviews/", views.ProductReviewView.as_view(), name="product-reviews"),
    path("", include(router.urls)),
]
