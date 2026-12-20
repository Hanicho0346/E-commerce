#!/bin/sh
set -e

python manage.py migrate --noinput

# Creates the demo catalogue once; on later starts it only restores demo
# images, which hosts without a persistent disk lose on every restart.
if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
  python manage.py seed_demo
fi

# PORT is set by hosting platforms such as Render; Docker Compose uses 8000.
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers "${GUNICORN_WORKERS:-3}" \
  --timeout 30 \
  --access-logfile - \
  --forwarded-allow-ips="*"
