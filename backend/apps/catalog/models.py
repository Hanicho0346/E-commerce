"""
Catalog domain.

* **Garment**: a blank item we print on (e.g. "Classic Tee"), with a base cost.
* **GarmentVariant**: a size/colour of a garment. Blank stock lives here, so
  every design printed on a Classic Tee in Black/M draws from the same stock,
  just like a real print-on-demand shop.
* **Design**: artwork uploaded by a designer. Staff must approve it before it
  can be sold.
* **Product**: an approved design on a garment. Its price is always
  ``garment.base_price + royalty``; the royalty is the designer's earning per
  unit sold.
* **Review**: rating from a customer who has actually bought the product.
"""

from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils.text import slugify

from .validators import validate_design_image

# Designer earning per unit, in Birr.
MIN_ROYALTY = Decimal("50.00")
MAX_ROYALTY = Decimal("1500.00")


def unique_slug(model, value: str, instance_pk=None, max_length: int = 90) -> str:
    base = (slugify(value) or "item")[: max_length - 6]
    slug, n = base, 2
    while model.objects.filter(slug=slug).exclude(pk=instance_pk).exists():
        slug, n = f"{base}-{n}", n + 1
    return slug


class Garment(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True, blank=True)
    description = models.TextField(blank=True)
    fabric = models.CharField(max_length=120, blank=True)
    base_price = models.DecimalField(max_digits=8, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [models.CheckConstraint(condition=Q(base_price__gt=0), name="garment_base_price_positive")]

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(Garment, self.name, self.pk)
        super().save(*args, **kwargs)


class GarmentVariant(models.Model):
    class Size(models.TextChoices):
        XS = "XS"
        S = "S"
        M = "M"
        L = "L"
        XL = "XL"
        XXL = "XXL"

    SIZE_ORDER = {s: i for i, s in enumerate(Size.values)}

    garment = models.ForeignKey(Garment, on_delete=models.CASCADE, related_name="variants")
    size = models.CharField(max_length=4, choices=Size.choices)
    color = models.CharField(max_length=40)
    color_hex = models.CharField(max_length=7, default="#000000")
    sku = models.CharField(max_length=40, unique=True)
    stock = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["garment", "color", "size"]
        constraints = [
            models.UniqueConstraint(fields=["garment", "size", "color"], name="unique_garment_size_color"),
        ]

    def __str__(self) -> str:
        return f"{self.garment.name} / {self.color} / {self.size}"


class Design(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    designer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="designs")
    title = models.CharField(max_length=100)
    slug = models.SlugField(max_length=110, unique=True, blank=True)
    description = models.TextField(blank=True, max_length=2000)
    image = models.ImageField(upload_to="designs/%Y/%m/", validators=[validate_design_image])
    tags = models.CharField(max_length=200, blank=True, help_text="Comma-separated")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True)
    rejection_reason = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.title

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(Design, self.title, self.pk, 110)
        super().save(*args, **kwargs)

    @property
    def tag_list(self) -> list[str]:
        return [t.strip().lower() for t in self.tags.split(",") if t.strip()]


class ProductQuerySet(models.QuerySet):
    def published(self):
        return self.filter(is_active=True, garment__is_active=True, design__status=Design.Status.APPROVED)


class Product(models.Model):
    design = models.ForeignKey(Design, on_delete=models.CASCADE, related_name="products")
    garment = models.ForeignKey(Garment, on_delete=models.PROTECT, related_name="products")
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    royalty = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        validators=[MinValueValidator(MIN_ROYALTY), MaxValueValidator(MAX_ROYALTY)],
        help_text="Designer earning per unit sold.",
    )
    price = models.DecimalField(max_digits=8, decimal_places=2, editable=False)
    is_active = models.BooleanField(default=True)
    units_sold = models.PositiveIntegerField(default=0, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = ProductQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["design", "garment"], name="unique_design_per_garment"),
            models.CheckConstraint(condition=Q(royalty__gte=MIN_ROYALTY), name="product_royalty_min"),
        ]
        indexes = [models.Index(fields=["is_active", "price"])]

    def __str__(self) -> str:
        return self.title

    def save(self, *args, **kwargs):
        # Price is derived, never trusted from input.
        self.price = (self.garment.base_price + self.royalty).quantize(Decimal("0.01"))
        if not self.slug:
            self.slug = unique_slug(Product, f"{self.design.title} {self.garment.name}", self.pk, 140)
        super().save(*args, **kwargs)

    @property
    def title(self) -> str:
        return f"{self.design.title} — {self.garment.name}"

    @property
    def designer(self):
        return self.design.designer


class Review(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="reviews")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reviews")
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField(max_length=1500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["product", "user"], name="one_review_per_user_product"),
            models.CheckConstraint(condition=Q(rating__gte=1) & Q(rating__lte=5), name="review_rating_range"),
        ]

    def __str__(self) -> str:
        return f"{self.rating}★ {self.product_id} by {self.user_id}"
