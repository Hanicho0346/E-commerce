from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

ALLOWED_FORMATS = {"PNG", "JPEG", "WEBP"}
MIN_SIDE_PX = 400


def validate_design_image(file) -> None:
    """Reject oversized, non-image or tiny uploads.

    The file content is inspected with Pillow; the extension and the
    client-supplied content type are not trusted.
    """
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if file.size and file.size > max_bytes:
        raise ValidationError(f"Image must be {settings.MAX_UPLOAD_SIZE_MB} MB or smaller.")
    try:
        pos = file.tell() if hasattr(file, "tell") else 0
        with Image.open(file) as img:
            img_format = img.format
            width, height = img.size
            img.verify()
        if hasattr(file, "seek"):
            file.seek(pos)
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValidationError("Upload a valid PNG, JPEG or WEBP image.") from exc
    if img_format not in ALLOWED_FORMATS:
        raise ValidationError("Upload a valid PNG, JPEG or WEBP image.")
    if min(width, height) < MIN_SIDE_PX:
        raise ValidationError(f"Image must be at least {MIN_SIDE_PX}×{MIN_SIDE_PX} pixels for print quality.")
