from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("orders", views.OrderViewSet, basename="order")
router.register("staff/orders", views.StaffOrderViewSet, basename="staff-order")

urlpatterns = [
    path("designer/stats/", views.designer_stats_view, name="designer-stats"),
    path("staff/overview/", views.staff_overview_view, name="staff-overview"),
    path("", include(router.urls)),
]
