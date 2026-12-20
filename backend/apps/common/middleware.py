"""Health probe and request correlation IDs."""

import contextvars
import logging
import re
import uuid

from django.db import connection
from django.http import JsonResponse

HEALTH_PATH = "/api/health/"

_request_id: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")
_VALID_ID = re.compile(r"^[A-Za-z0-9\-]{1,64}$")


class HealthCheckMiddleware:
    """Answer ``GET /api/health/`` before host validation and the HTTPS redirect.

    Hosting platforms probe the container over plain HTTP with an internal
    address as the Host header, which ``ALLOWED_HOSTS`` and
    ``SECURE_SSL_REDIRECT`` would otherwise turn into a 400 or a redirect, and
    the deploy would be marked unhealthy. The response reveals nothing beyond
    whether the database answers.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path != HEALTH_PATH or request.method not in ("GET", "HEAD"):
            return self.get_response(request)
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            return JsonResponse({"status": "degraded", "database": "unavailable"}, status=503)
        return JsonResponse({"status": "ok", "database": "ok"})


class RequestIDMiddleware:
    """Attach an ``X-Request-ID`` to every request, log line and response.

    An incoming header is honoured only if it looks like a safe identifier, so
    clients cannot inject arbitrary text into logs.
    """

    header = "HTTP_X_REQUEST_ID"

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        incoming = request.META.get(self.header, "")
        request_id = incoming if _VALID_ID.match(incoming) else uuid.uuid4().hex
        request.request_id = request_id
        token = _request_id.set(request_id)
        try:
            response = self.get_response(request)
        finally:
            _request_id.reset(token)
        response["X-Request-ID"] = request_id
        return response


class RequestIDLogFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = _request_id.get()
        return True
