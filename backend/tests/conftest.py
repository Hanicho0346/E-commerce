import io
from decimal import Decimal

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import DesignerProfile, User
from apps.catalog.models import Design, Garment, GarmentVariant, Product

PASSWORD = "Sturdy-pass-2026"
WEBHOOK_SECRET = "test-webhook-hash"


@pytest.fixture(autouse=True)
def _isolate_settings(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path / "media"
    # Real hashers are deliberately slow; tests don't need that.
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
    settings.STORAGES = {
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }
    settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "DEFAULT_THROTTLE_CLASSES": []}
    settings.PAYMENTS_SIMULATED = True
    # Pin business rules so a developer's local .env can't change test results.
    settings.FREE_SHIPPING_THRESHOLD = "3000.00"
    settings.FLAT_SHIPPING_FEE = "200.00"
    settings.CHAPA_SECRET_KEY = ""
    settings.CHAPA_WEBHOOK_SECRET = WEBHOOK_SECRET


def png_bytes(size=(600, 600), fmt="PNG") -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, (200, 80, 120)).save(buf, format=fmt)
    return buf.getvalue()


def image_upload(name="art.png", size=(600, 600)) -> SimpleUploadedFile:
    return SimpleUploadedFile(name, png_bytes(size), content_type="image/png")


@pytest.fixture
def api():
    return APIClient()


def auth_client(user) -> APIClient:
    client = APIClient()
    client.force_authenticate(user)
    return client


@pytest.fixture
def customer(db):
    return User.objects.create_user(email="cust@example.com", password=PASSWORD, full_name="Casey Customer")


@pytest.fixture
def other_customer(db):
    return User.objects.create_user(email="other@example.com", password=PASSWORD, full_name="Olive Other")


@pytest.fixture
def designer(db):
    u = User.objects.create_user(
        email="des@example.com", password=PASSWORD, full_name="Dana Designer", role=User.Role.DESIGNER
    )
    DesignerProfile.objects.create(user=u, display_name="Dana Draws")
    return u


@pytest.fixture
def staff(db):
    return User.objects.create_superuser(email="staff@example.com", password=PASSWORD, full_name="Sam Staff")


@pytest.fixture
def garment(db):
    g = Garment.objects.create(name="Classic Tee", base_price=Decimal("650.00"))
    GarmentVariant.objects.create(garment=g, size="M", color="Black", color_hex="#000000", sku="CL-BLK-M", stock=5)
    GarmentVariant.objects.create(garment=g, size="L", color="Black", color_hex="#000000", sku="CL-BLK-L", stock=1)
    return g


@pytest.fixture
def approved_design(designer):
    return Design.objects.create(
        designer=designer, title="Moon Rabbit", image=image_upload(), status=Design.Status.APPROVED
    )


@pytest.fixture
def product(approved_design, garment):
    return Product.objects.create(design=approved_design, garment=garment, royalty=Decimal("150.00"))


@pytest.fixture
def variant_m(garment):
    return garment.variants.get(size="M")


@pytest.fixture
def variant_l(garment):
    return garment.variants.get(size="L")


SHIPPING = {
    "name": "Casey Customer",
    "email": "cust@example.com",
    "phone": "0911 22 33 44",
    "region": "addis_ababa",
    "city": "Addis Ababa",
    "subcity": "Bole, Woreda 03",
    "line1": "Near Edna Mall",
}
