from django.core.management.base import BaseCommand

from apps.orders.services import release_expired_orders


class Command(BaseCommand):
    help = "Cancel unpaid orders past their reservation window and return their stock. Run from cron."

    def handle(self, *args, **options):
        count = release_expired_orders()
        self.stdout.write(self.style.SUCCESS(f"Released {count} expired order(s)."))
