"""Ethiopia-only delivery addresses, Birr, and Chapa payment references (replacing Stripe)."""

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("orders", "0001_initial")]

    operations = [
        migrations.RenameField("order", "payment_intent_id", "payment_reference"),
        migrations.AlterField(
            "order",
            "payment_reference",
            models.CharField(blank=True, max_length=60, null=True, unique=True),
        ),
        migrations.AddField("order", "checkout_url", models.URLField(blank=True, max_length=500)),
        migrations.RemoveField("order", "shipping_postal_code"),
        migrations.AddField(
            "order",
            "shipping_phone",
            models.CharField(default="", help_text="Ethiopian mobile number, +2519XXXXXXXX", max_length=13),
            preserve_default=False,
        ),
        migrations.AddField(
            "order",
            "shipping_region",
            models.CharField(
                choices=[
                    ("addis_ababa", "Addis Ababa"),
                    ("dire_dawa", "Dire Dawa"),
                    ("afar", "Afar"),
                    ("amhara", "Amhara"),
                    ("benishangul_gumuz", "Benishangul-Gumuz"),
                    ("central_ethiopia", "Central Ethiopia"),
                    ("gambela", "Gambela"),
                    ("harari", "Harari"),
                    ("oromia", "Oromia"),
                    ("sidama", "Sidama"),
                    ("somali", "Somali"),
                    ("south_ethiopia", "South Ethiopia"),
                    ("south_west_ethiopia", "South West Ethiopia Peoples'"),
                    ("tigray", "Tigray"),
                ],
                default="addis_ababa",
                max_length=30,
            ),
            preserve_default=False,
        ),
        migrations.AddField(
            "order",
            "shipping_subcity",
            models.CharField(default="", help_text="Sub-city and/or woreda", max_length=100),
            preserve_default=False,
        ),
        migrations.AlterField(
            "order",
            "shipping_line1",
            models.CharField(help_text="Street, house number or landmark", max_length=200),
        ),
        migrations.AlterField("order", "shipping_country", models.CharField(default="ET", editable=False, max_length=2)),
        migrations.AlterField("order", "currency", models.CharField(default="ETB", max_length=3)),
    ]
