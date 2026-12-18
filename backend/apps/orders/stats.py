"""Read-only analytics for designer and staff dashboards."""

from datetime import timedelta
from decimal import Decimal

from django.db.models import DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone

from apps.catalog.models import Design

from .models import Order, OrderItem

ZERO = Decimal("0.00")
CENT = Decimal("0.01")


def money(value) -> str:
    """Format a money aggregate with exactly two decimals on every database."""
    return str(Decimal(value or 0).quantize(CENT))


_money = DecimalField(max_digits=12, decimal_places=2)
_royalty = ExpressionWrapper(F("unit_royalty") * F("quantity"), output_field=_money)
_revenue = ExpressionWrapper(F("unit_price") * F("quantity"), output_field=_money)


def designer_stats(designer, months: int = 6) -> dict:
    sold = OrderItem.objects.filter(designer=designer, order__status__in=Order.FULFILMENT_STATUSES)
    totals = sold.aggregate(
        units=Coalesce(Sum("quantity"), 0),
        revenue=Coalesce(Sum(_revenue), ZERO, output_field=_money),
        royalties=Coalesce(Sum(_royalty), ZERO, output_field=_money),
    )

    since = (timezone.now() - timedelta(days=31 * (months - 1))).replace(
        day=1, hour=0, minute=0, second=0, microsecond=0
    )
    by_month = {
        row["month"].strftime("%Y-%m"): row
        for row in sold.filter(order__paid_at__gte=since)
        .annotate(month=TruncMonth("order__paid_at"))
        .values("month")
        .annotate(units=Sum("quantity"), royalties=Sum(_royalty))
        .order_by("month")
    }
    series = []
    cursor = since
    for _ in range(months):
        key = cursor.strftime("%Y-%m")
        row = by_month.get(key)
        series.append(
            {
                "month": key,
                "units": row["units"] if row else 0,
                "royalties": money(row["royalties"] if row else ZERO),
            }
        )
        cursor = (cursor + timedelta(days=32)).replace(day=1)

    top = list(
        sold.values("product_id", "product_title")
        .annotate(units=Sum("quantity"), royalties=Sum(_royalty))
        .order_by("-units")[:5]
    )
    designs = Design.objects.filter(designer=designer)
    return {
        "units_sold": totals["units"],
        "gross_sales": money(totals["revenue"]),
        "royalties_earned": money(totals["royalties"]),
        "designs": {
            "approved": designs.filter(status=Design.Status.APPROVED).count(),
            "pending": designs.filter(status=Design.Status.PENDING).count(),
            "rejected": designs.filter(status=Design.Status.REJECTED).count(),
        },
        "monthly": series,
        "top_products": [
            {
                "product_id": t["product_id"],
                "title": t["product_title"],
                "units": t["units"],
                "royalties": money(t["royalties"]),
            }
            for t in top
        ],
    }


def staff_overview() -> dict:
    paid = Order.objects.filter(status__in=Order.FULFILMENT_STATUSES)
    return {
        "orders_by_status": {s: Order.objects.filter(status=s).count() for s in Order.Status.values},
        "revenue": money(paid.aggregate(v=Coalesce(Sum("total"), ZERO, output_field=_money))["v"]),
        "designs_pending_review": Design.objects.filter(status=Design.Status.PENDING).count(),
    }
