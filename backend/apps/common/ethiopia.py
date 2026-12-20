"""Ethiopia-specific reference data and validation (Threadline only delivers in Ethiopia)."""

import re

from django.db import models


class Region(models.TextChoices):
    """Regional states and chartered cities, used for delivery addresses."""

    ADDIS_ABABA = "addis_ababa", "Addis Ababa"
    DIRE_DAWA = "dire_dawa", "Dire Dawa"
    AFAR = "afar", "Afar"
    AMHARA = "amhara", "Amhara"
    BENISHANGUL_GUMUZ = "benishangul_gumuz", "Benishangul-Gumuz"
    CENTRAL_ETHIOPIA = "central_ethiopia", "Central Ethiopia"
    GAMBELA = "gambela", "Gambela"
    HARARI = "harari", "Harari"
    OROMIA = "oromia", "Oromia"
    SIDAMA = "sidama", "Sidama"
    SOMALI = "somali", "Somali"
    SOUTH_ETHIOPIA = "south_ethiopia", "South Ethiopia"
    SOUTH_WEST_ETHIOPIA = "south_west_ethiopia", "South West Ethiopia Peoples'"
    TIGRAY = "tigray", "Tigray"


COUNTRY_CODE = "ET"

# Mobile numbers: 9 digits starting with 9 (Ethio telecom) or 7 (Safaricom),
# written as +2519…, 2519…, 09… or 9….
_PHONE = re.compile(r"^(?:\+?251|0)?([79]\d{8})$")


def normalize_phone(value: str) -> str | None:
    """Return the number as +2519XXXXXXXX, or None if it isn't an Ethiopian mobile number."""
    digits = re.sub(r"[\s\-().]", "", value or "")
    match = _PHONE.match(digits)
    return f"+251{match.group(1)}" if match else None


def local_phone(e164: str) -> str:
    """+251912345678 -> 0912345678 (the format Chapa expects)."""
    return "0" + e164.removeprefix("+251")
