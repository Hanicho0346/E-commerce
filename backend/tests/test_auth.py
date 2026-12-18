import pytest
from django.urls import reverse

from apps.accounts.models import User

from .conftest import PASSWORD

pytestmark = pytest.mark.django_db


def test_register_customer_returns_tokens(api):
    res = api.post(reverse("register"), {"email": "New@Example.com", "full_name": "New Person", "password": PASSWORD})
    assert res.status_code == 201, res.data
    assert res.data["access"] and res.data["refresh"]
    assert res.data["user"]["email"] == "new@example.com"
    assert res.data["user"]["role"] == "customer"


def test_register_designer_requires_display_name(api):
    res = api.post(
        reverse("register"), {"email": "d@example.com", "full_name": "D", "password": PASSWORD, "role": "designer"}
    )
    assert res.status_code == 400
    assert res.data["error"]["code"] == "validation_error"
    assert "display_name" in res.data["error"]["details"]


def test_register_designer_creates_profile(api):
    res = api.post(
        reverse("register"),
        {
            "email": "d@example.com",
            "full_name": "D",
            "password": PASSWORD,
            "role": "designer",
            "display_name": "Ink & Ivy",
        },
    )
    assert res.status_code == 201
    assert res.data["user"]["designer_profile"]["slug"] == "ink-ivy"


def test_cannot_self_register_as_staff(api):
    res = api.post(
        reverse("register"), {"email": "x@example.com", "full_name": "X", "password": PASSWORD, "role": "staff"}
    )
    assert res.status_code == 400
    assert not User.objects.filter(email="x@example.com").exists()


def test_duplicate_email_rejected_case_insensitively(api, customer):
    res = api.post(reverse("register"), {"email": "CUST@example.com", "full_name": "Dup", "password": PASSWORD})
    assert res.status_code == 400


def test_weak_password_rejected(api):
    res = api.post(reverse("register"), {"email": "w@example.com", "full_name": "W", "password": "12345678"})
    assert res.status_code == 400


def test_login_and_me(api, customer):
    res = api.post(reverse("login"), {"email": "cust@example.com", "password": PASSWORD})
    assert res.status_code == 200
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
    me = api.get(reverse("me"))
    assert me.status_code == 200
    assert me.data["full_name"] == "Casey Customer"


def test_login_wrong_password(api, customer):
    res = api.post(reverse("login"), {"email": "cust@example.com", "password": "nope-nope"})
    assert res.status_code == 401
    assert "error" in res.data


def test_logout_blacklists_refresh(api, customer):
    tokens = api.post(reverse("login"), {"email": "cust@example.com", "password": PASSWORD}).data
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    assert api.post(reverse("logout"), {"refresh": tokens["refresh"]}).status_code == 205
    api.credentials()
    assert api.post(reverse("token-refresh"), {"refresh": tokens["refresh"]}).status_code == 401


def test_me_requires_auth(api):
    assert api.get(reverse("me")).status_code == 401


def test_cannot_change_own_role(api, customer):
    tokens = api.post(reverse("login"), {"email": "cust@example.com", "password": PASSWORD}).data
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    api.patch(reverse("me"), {"role": "staff", "full_name": "Renamed"})
    customer.refresh_from_db()
    assert customer.role == "customer"
    assert customer.full_name == "Renamed"


def test_health(api):
    res = api.get(reverse("health"))
    assert res.status_code == 200
    assert res["X-Request-ID"]
