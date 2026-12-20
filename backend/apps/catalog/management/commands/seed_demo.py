"""
Populate a fresh database with realistic demo data.

    python manage.py seed_demo            # idempotent: skips if data exists
    python manage.py seed_demo --reset    # wipe catalogue/orders first (DEBUG only)

Demo accounts all use the password in SEED_PASSWORD (default: see .env.example).
"""

import os
import random
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import DesignerProfile, User
from apps.catalog.models import Design, Garment, GarmentVariant, Product, Review
from apps.orders import services as order_services
from apps.orders.models import Order

SEED_IMAGES = Path(__file__).resolve().parents[2] / "seed_images"
PENDING_TITLE = "Lake Tana"

# Prices in Ethiopian Birr.
GARMENTS = [
    (
        "Classic Tee",
        "Our everyday crew neck. Pre-shrunk and soft from the first wear.",
        "100% combed Ethiopian cotton, 180 gsm",
        "650.00",
    ),
    (
        "Heavyweight Tee",
        "Boxy fit with a structured drape that holds its shape.",
        "100% organic cotton, 240 gsm",
        "900.00",
    ),
    (
        "Relaxed Crop",
        "Cropped, slightly oversized cut with a raw hem.",
        "60% cotton / 40% recycled polyester",
        "750.00",
    ),
]
COLORS = [
    ("Black", "#111111"),
    ("White", "#F5F5F2"),
    ("Cream", "#EDE4D3"),
    ("Sage", "#9CAF88"),
    ("Rose", "#E8B4B8"),
    ("Lavender", "#C3B1E1"),
]
SIZES = ["XS", "S", "M", "L", "XL", "XXL"]

DESIGNERS = [
    (
        "Selam Tesfaye",
        "selam@threadline.dev",
        "Selam Studio",
        "Addis Ababa",
        "Bold geometric prints inspired by tibeb, the woven borders of Ethiopian cotton.",
    ),
    (
        "Dawit Bekele",
        "dawit@threadline.dev",
        "Entoto Press",
        "Addis Ababa",
        "Minimal line art of the Ethiopian highlands and their landmarks.",
    ),
    (
        "Meron Alemu",
        "meron@threadline.dev",
        "Buna Lab",
        "Hawassa",
        "Soft illustrations of everyday rituals, from buna to the Saturday market.",
    ),
]

DESIGNS = [
    # (designer index, title, image, tags, description)
    (
        0,
        "Tibeb Lines",
        "product-rose-tee.jpg",
        "pattern,tibeb,warm",
        "Interlocking bands of colour borrowed from hand-woven tibeb borders.",
    ),
    (
        0,
        "Merkato",
        "collection-graphic.jpg",
        "illustration,city,colorful",
        "Addis Ababa's great market in flat shapes.",
    ),
    (
        1,
        "Simien Ridge",
        "product-sage-tee.jpg",
        "minimal,landscape,nature",
        "A single continuous line tracing the Simien escarpment.",
    ),
    (
        1,
        "Lalibela Night",
        "product-black-tee.jpg",
        "minimal,heritage,night",
        "The rock-hewn church of Bete Giyorgis under the stars.",
    ),
    (1, "Entoto Forest", "collection-basics.jpg", "nature,trees,minimal", "Eucalyptus above Addis in negative space."),
    (
        2,
        "Buna Time",
        "product-lavender-tee.jpg",
        "illustration,coffee,ceremony",
        "A tiny coffee ceremony: jebena, cups and a curl of frankincense.",
    ),
    (
        2,
        "Adey Abeba",
        "product-cream-tee.jpg",
        "flowers,meskel,pastel",
        "The yellow Meskel daisies that bloom after the rains.",
    ),
    (
        2,
        "Gelada",
        "collection-limited.jpg",
        "wildlife,highlands,limited",
        "The bleeding-heart monkey of the Simien Mountains.",
    ),
    (0, "Golden Hour", "product-white-tee.jpg", "warm,abstract,sun", "Abstract gradients of an Addis evening."),
]

REVIEWS = [
    (5, "Print quality is excellent and it survived ten washes without fading."),
    (4, "Love the design. Fit runs slightly large, so size down."),
    (5, "Bought it to support the artist and it's become my favourite tee."),
    (4, "Soft fabric, crisp print. Delivery to Hawassa took a few days longer than expected."),
]


class Command(BaseCommand):
    help = "Seed demo users, garments, designs, products, orders and reviews."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset", action="store_true", help="Delete existing catalogue and orders first (DEBUG only)."
        )

    def handle(self, *args, **opts):
        password = os.getenv("SEED_PASSWORD", "threadline-demo")
        if opts["reset"]:
            if not settings.DEBUG:
                raise CommandError("--reset is only allowed when DJANGO_DEBUG=true.")
            Order.objects.all().delete()
            Product.objects.all().delete()
            Design.objects.all().delete()
            Garment.objects.all().delete()
            User.objects.filter(email__endswith="@threadline.dev").delete()
        if Garment.objects.exists():
            restored = self._restore_missing_images()
            self.stdout.write(
                f"Catalogue already present; restored {restored} missing demo image(s) (use --reset to rebuild)."
            )
            return
        rng = random.Random(42)
        with transaction.atomic():
            self._seed(rng, password)
        self.stdout.write(
            self.style.SUCCESS("Demo data created. Accounts: staff@, customer@, selam@, dawit@, meron@threadline.dev")
        )

    def _restore_missing_images(self) -> int:
        """Put demo artwork back where the database expects it.

        Hosts without a persistent disk (e.g. Render's free tier) start every
        deploy with an empty media folder while the database keeps its rows.
        Only demo designs are restored; uploads from real users need object
        storage.
        """
        sources = {title: image for _, title, image, _, _ in DESIGNS}
        sources[PENDING_TITLE] = "hero-model.jpg"
        restored = 0
        demo_designs = Design.objects.filter(designer__email__endswith="@threadline.dev", title__in=list(sources))
        for design in demo_designs:
            name = design.image.name
            if not name or design.image.storage.exists(name):
                continue
            with open(SEED_IMAGES / sources[design.title], "rb") as fh:
                saved = design.image.storage.save(name, File(fh))
            if saved != name:  # pragma: no cover - only if the name was taken meanwhile
                Design.objects.filter(pk=design.pk).update(image=saved)
            restored += 1
        return restored

    def _seed(self, rng: random.Random, password: str) -> None:
        User.objects.create_superuser(email="staff@threadline.dev", password=password, full_name="Threadline Staff")
        customer = User.objects.create_user(email="customer@threadline.dev", password=password, full_name="Yonas Girma")

        garments = []
        for name, desc, fabric, price in GARMENTS:
            g = Garment.objects.create(name=name, description=desc, fabric=fabric, base_price=Decimal(price))
            for color, hex_ in COLORS:
                for size in SIZES:
                    GarmentVariant.objects.create(
                        garment=g,
                        color=color,
                        color_hex=hex_,
                        size=size,
                        sku=f"{g.slug[:6].upper()}-{color[:3].upper()}-{size}",
                        stock=rng.choice([0, 3, 8, 15, 25, 40]),
                    )
            garments.append(g)

        designers = []
        for full_name, email, display, location, bio in DESIGNERS:
            u = User.objects.create_user(email=email, password=password, full_name=full_name, role=User.Role.DESIGNER)
            DesignerProfile.objects.create(user=u, display_name=display, location=location, bio=bio)
            designers.append(u)

        products = []
        now = timezone.now()
        for d_idx, title, image, tags, desc in DESIGNS:
            design = Design(
                designer=designers[d_idx],
                title=title,
                tags=tags,
                description=desc,
                status=Design.Status.APPROVED,
                reviewed_at=now,
            )
            with open(SEED_IMAGES / image, "rb") as fh:
                design.image.save(image, File(fh), save=False)
            design.save()
            for g in rng.sample(garments, k=rng.choice([1, 2, 2, 3])):
                products.append(
                    Product.objects.create(
                        design=design, garment=g, royalty=Decimal(rng.choice(["100.00", "150.00", "200.00", "300.00"]))
                    )
                )

        # One design waiting for moderation, so the staff queue is not empty.
        pending = Design(
            designer=designers[2],
            title=PENDING_TITLE,
            tags="lake,water,blue",
            description="Papyrus tankwa boats drifting on a still lake at dawn.",
        )
        with open(SEED_IMAGES / "hero-model.jpg", "rb") as fh:
            pending.image.save("hero-model.jpg", File(fh), save=False)
        pending.save()

        # Historic paid orders spread over six months so dashboards have data.
        shipping = {
            "name": "Yonas Girma",
            "email": "customer@threadline.dev",
            "phone": "+251911000000",
            "region": "addis_ababa",
            "city": "Addis Ababa",
            "subcity": "Bole, Woreda 03",
            "line1": "Near Edna Mall, House 214",
            "line2": "",
        }
        statuses = [Order.Status.PAID, Order.Status.SHIPPED, Order.Status.DELIVERED]
        for _ in range(18):
            picks = rng.sample(products, k=rng.choice([1, 2]))
            lines = []
            for p in picks:
                v = p.garment.variants.filter(stock__gte=3).order_by("?").first()
                if v:
                    lines.append(order_services.LineRequest(p.id, v.id, rng.choice([1, 1, 2])))
            if not lines:
                continue
            order = order_services.place_order(user=customer, lines=lines, shipping=shipping)
            order_services.transition(order, Order.Status.PAID)
            target = rng.choice(statuses)
            if target in (Order.Status.SHIPPED, Order.Status.DELIVERED):
                order_services.transition(order, Order.Status.SHIPPED)
            if target == Order.Status.DELIVERED:
                order_services.transition(order, Order.Status.DELIVERED)
            when = now - timedelta(days=rng.randint(0, 170))
            Order.objects.filter(pk=order.pk).update(created_at=when, paid_at=when)

        reviewed = set()
        for order in customer.orders.all():
            for item in order.items.all():
                if item.product_id and item.product_id not in reviewed and len(reviewed) < 8:
                    rating, comment = rng.choice(REVIEWS)
                    Review.objects.create(product_id=item.product_id, user=customer, rating=rating, comment=comment)
                    reviewed.add(item.product_id)
