from django.db import models


class ProcessedWebhookEvent(models.Model):
    """Chapa transactions we have already applied (keyed by tx_ref), so repeats are ignored."""

    event_id = models.CharField(max_length=100, unique=True)
    event_type = models.CharField(max_length=80)
    processed_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.event_type} {self.event_id}"
