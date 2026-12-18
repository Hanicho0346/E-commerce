"""Consistent JSON error envelope for every API error.

Every error response has the shape::

    {"error": {"code": "validation_error", "message": "...", "details": {...}}}

so the frontend can render meaningful messages without guessing.
"""

import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger("apps.errors")


class BusinessRuleError(exceptions.APIException):
    """A request that is well-formed but breaks a domain rule (e.g. out of stock)."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "business_rule_violation"
    default_detail = "This action is not allowed in the current state."

    def __init__(self, detail=None, code=None):
        super().__init__(detail=detail, code=code or self.default_code)


def _first_message(detail) -> str:
    if isinstance(detail, list) and detail:
        return _first_message(detail[0])
    if isinstance(detail, dict) and detail:
        key, value = next(iter(detail.items()))
        msg = _first_message(value)
        return msg if key in ("non_field_errors", "detail") else f"{key}: {msg}"
    return str(detail)


def api_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        exc = exceptions.ValidationError(detail=exc.message_dict if hasattr(exc, "error_dict") else exc.messages)

    response = exception_handler(exc, context)
    if response is None:
        # Unhandled: log with stack trace, never leak internals to the client.
        logger.exception("Unhandled API error", exc_info=exc)
        return Response(
            {"error": {"code": "server_error", "message": "Something went wrong on our side. Please try again."}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, exceptions.ValidationError):
        code = "validation_error"
        details = response.data
    else:
        codes = exc.get_codes() if isinstance(exc, exceptions.APIException) else "error"
        code = codes if isinstance(codes, str) else "error"
        details = None

    body = {"code": code, "message": _first_message(response.data)}
    if details is not None:
        body["details"] = details
    response.data = {"error": body}
    return response
