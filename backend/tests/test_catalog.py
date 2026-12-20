from decimal import Decimal

import pytest
from django.urls import reverse

from apps.catalog.models import Design, Product

from .conftest import auth_client, image_upload

pytestmark = pytest.mark.django_db


def test_price_is_base_plus_royalty(product):
    assert product.price == Decimal("800.00")


def test_public_list_shows_only_approved_active_products(api, product, designer, garment):
    pending = Design.objects.create(designer=designer, title="Draft", image=image_upload())
    Product.objects.create(design=pending, garment=garment, royalty=Decimal("100.00"))
    res = api.get(reverse("product-list"))
    assert res.status_code == 200
    assert [p["slug"] for p in res.data["results"]] == [product.slug]


def test_product_detail_has_variants(api, product):
    res = api.get(reverse("product-detail", args=[product.slug]))
    assert res.status_code == 200
    assert {v["size"] for v in res.data["variants"]} == {"M", "L"}
    assert res.data["designer"]["display_name"] == "Dana Draws"


def test_filter_by_price_and_search(api, product):
    assert api.get(reverse("product-list"), {"max_price": "10"}).data["count"] == 0
    assert api.get(reverse("product-list"), {"search": "rabbit"}).data["count"] == 1
    assert api.get(reverse("product-list"), {"designer": "dana-draws"}).data["count"] == 1


def test_designer_upload_goes_to_pending(designer):
    client = auth_client(designer)
    res = client.post(reverse("my-design-list"), {"title": "New Art", "image": image_upload()}, format="multipart")
    assert res.status_code == 201, res.data
    assert res.data["status"] == "pending"


def test_tiny_or_fake_image_rejected(designer):
    from django.core.files.uploadedfile import SimpleUploadedFile

    client = auth_client(designer)
    small = client.post(
        reverse("my-design-list"), {"title": "Tiny", "image": image_upload(size=(100, 100))}, format="multipart"
    )
    assert small.status_code == 400
    fake = SimpleUploadedFile("evil.png", b"<?php echo 1; ?>", content_type="image/png")
    res = client.post(reverse("my-design-list"), {"title": "Fake", "image": fake}, format="multipart")
    assert res.status_code == 400


def test_customer_cannot_upload_designs(customer):
    res = auth_client(customer).post(
        reverse("my-design-list"), {"title": "X", "image": image_upload()}, format="multipart"
    )
    assert res.status_code == 403


def test_designer_only_sees_own_designs(designer, approved_design, db):
    from apps.accounts.models import DesignerProfile, User

    rival = User.objects.create_user(email="r@example.com", password="x-Strong-99", full_name="R", role="designer")
    DesignerProfile.objects.create(user=rival, display_name="Rival")
    res = auth_client(rival).get(reverse("my-design-list"))
    assert res.data["count"] == 0
    assert auth_client(rival).get(reverse("my-design-detail", args=[approved_design.id])).status_code == 404


def test_cannot_list_unapproved_design(designer, garment):
    pending = Design.objects.create(designer=designer, title="Pending", image=image_upload())
    res = auth_client(designer).post(
        reverse("my-product-list"), {"design": pending.id, "garment": garment.id, "royalty": "100.00"}
    )
    assert res.status_code == 400


def test_designer_creates_product_price_derived(designer, approved_design, garment):
    res = auth_client(designer).post(
        reverse("my-product-list"),
        {"design": approved_design.id, "garment": garment.id, "royalty": "95.50", "price": "1.00"},
    )
    assert res.status_code == 201, res.data
    assert res.data["price"] == "745.50"  # client-sent price ignored


@pytest.mark.parametrize("royalty", ["10.00", "49.99", "1500.01"])
def test_royalty_bounds_in_birr(designer, approved_design, garment, royalty):
    res = auth_client(designer).post(
        reverse("my-product-list"), {"design": approved_design.id, "garment": garment.id, "royalty": royalty}
    )
    assert res.status_code == 400


def test_staff_moderation_flow(staff, designer):
    design = Design.objects.create(designer=designer, title="Queue", image=image_upload())
    client = auth_client(staff)
    assert client.get(reverse("staff-design-list"), {"status": "pending"}).data["count"] == 1
    res = client.post(reverse("staff-design-approve", args=[design.id]))
    assert res.data["status"] == "approved"


def test_reject_deactivates_products(staff, product):
    res = auth_client(staff).post(
        reverse("staff-design-reject", args=[product.design_id]), {"reason": "Copyrighted logo"}
    )
    assert res.status_code == 200
    product.refresh_from_db()
    assert product.is_active is False


def test_non_staff_cannot_moderate(designer, approved_design):
    assert auth_client(designer).post(reverse("staff-design-approve", args=[approved_design.id])).status_code == 403


def test_reupload_resets_to_pending(designer, approved_design):
    res = auth_client(designer).patch(
        reverse("my-design-detail", args=[approved_design.id]), {"image": image_upload("v2.png")}, format="multipart"
    )
    assert res.status_code == 200
    assert res.data["status"] == "pending"


def test_designer_directory(api, product):
    res = api.get(reverse("designer-list"))
    assert res.data["results"][0]["product_count"] == 1
