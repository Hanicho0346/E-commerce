from django.db import models


class ProcessedWebhookEvent(models.Model):
    """Stripe may deliver the same event more than once; we handle each id once."""

    event_id = models.CharField(max_length=100, unique=True)
    event_type = models.CharField(max_length=80)
    processed_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.event_type} {self.event_id}"
