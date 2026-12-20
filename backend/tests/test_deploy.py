"""Behaviour that only matters once the API is hosted (Render, Docker)."""

from io import StringIO

import pytest
from django.core.management import call_command

from apps.catalog.models import Design


@pytest.fixture
def production_like(settings):
    settings.ALLOWED_HOSTS = ["threadline-api.onrender.com"]
    settings.SECURE_SSL_REDIRECT = True
    settings.SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")


@pytest.mark.django_db
def test_health_probe_answers_over_http_with_an_internal_host(client, production_like):
    response = client.get("/api/health/", HTTP_HOST="10.201.4.7:10000")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


@pytest.mark.django_db
def test_other_paths_still_enforce_host_and_https(client, production_like):
    assert client.get("/api/v1/products/", HTTP_HOST="10.201.4.7:10000").status_code == 400
    redirect = client.get("/api/v1/products/", HTTP_HOST="threadline-api.onrender.com")
    assert redirect.status_code == 301
    assert redirect["Location"].startswith("https://")


@pytest.mark.django_db
def test_seed_restores_demo_images_lost_on_restart(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    call_command("seed_demo", stdout=StringIO())

    design = Design.objects.get(title="Gelada")
    pending = Design.objects.get(title="Lake Tana")
    storage = design.image.storage
    storage.delete(design.image.name)
    storage.delete(pending.image.name)
    assert not storage.exists(design.image.name)

    out = StringIO()
    call_command("seed_demo", stdout=out)

    assert "restored 2 missing demo image(s)" in out.getvalue()
    assert storage.exists(design.image.name)
    assert storage.exists(pending.image.name)
    assert Design.objects.count() == 10  # 9 approved + 1 pending; nothing created twice
