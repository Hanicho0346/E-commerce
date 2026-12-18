import django_filters

from .models import Product


class ProductFilter(django_filters.FilterSet):
    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    garment = django_filters.CharFilter(field_name="garment__slug")
    designer = django_filters.CharFilter(field_name="design__designer__designer_profile__slug")
    color = django_filters.CharFilter(method="filter_color")
    size = django_filters.CharFilter(method="filter_size")
    tag = django_filters.CharFilter(field_name="design__tags", lookup_expr="icontains")

    class Meta:
        model = Product
        fields = ["garment", "designer", "color", "size", "tag", "min_price", "max_price"]

    def filter_color(self, qs, name, value):
        return qs.filter(garment__variants__color__iexact=value).distinct()

    def filter_size(self, qs, name, value):
        return qs.filter(garment__variants__size__iexact=value, garment__variants__stock__gt=0).distinct()
