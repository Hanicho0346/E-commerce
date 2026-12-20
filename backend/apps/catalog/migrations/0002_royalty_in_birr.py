"""Royalties are now in Ethiopian Birr: 50-1,500 per unit."""

from decimal import Decimal

import django.core.validators
from django.db import migrations, models

MIN_ROYALTY = Decimal("50.00")


def raise_low_royalties(apps, schema_editor):
    # Rows priced under the old dollar limits would break the new check
    # constraint; lift them to the minimum and recompute the stored price.
    Product = apps.get_model("catalog", "Product")
    for product in Product.objects.filter(royalty__lt=MIN_ROYALTY).select_related("garment"):
        product.royalty = MIN_ROYALTY
        product.price = (product.garment.base_price + MIN_ROYALTY).quantize(Decimal("0.01"))
        product.save(update_fields=["royalty", "price"])


class Migration(migrations.Migration):
    dependencies = [("catalog", "0001_initial")]

    operations = [
        migrations.RemoveConstraint("product", "product_royalty_min"),
        migrations.RunPython(raise_low_royalties, migrations.RunPython.noop),
        migrations.AlterField(
            "product",
            "royalty",
            models.DecimalField(
                decimal_places=2,
                help_text="Designer earning per unit sold.",
                max_digits=8,
                validators=[
                    django.core.validators.MinValueValidator(Decimal("50.00")),
                    django.core.validators.MaxValueValidator(Decimal("1500.00")),
                ],
            ),
        ),
        migrations.AddConstraint(
            "product",
            models.CheckConstraint(condition=models.Q(royalty__gte=Decimal("50.00")), name="product_royalty_min"),
        ),
    ]
