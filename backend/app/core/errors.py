"""Jednolity format błędów API: {"error": {"code", "message", "request_id"}}."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError
from starlette.exceptions import HTTPException

from app.core.request_context import current_request_id

logger = logging.getLogger("szafarz.errors")


class AppError(Exception):
    """Błąd z komunikatem, który można bezpiecznie pokazać użytkownikowi."""

    status = 400
    code = "bad_request"

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class UnauthorizedError(AppError):
    status = 401
    code = "unauthorized"


class ForbiddenError(AppError):
    status = 403
    code = "forbidden"


class NotFoundError(AppError):
    status = 404
    code = "not_found"


class ConflictError(AppError):
    status = 409
    code = "conflict"


class TooManyRequestsError(AppError):
    status = 429
    code = "too_many_requests"


class UnavailableError(AppError):
    status = 503
    code = "unavailable"


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        {"error": {"code": code, "message": message, "request_id": current_request_id()}},
        status_code=status,
        headers={"Cache-Control": "no-store"},
    )


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return error_response(exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Komunikaty własnych walidatorów są po polsku; pozostałe zastępujemy ogólnym,
        # żeby nie odsyłać wartości wpisanych przez użytkownika ani szczegółów implementacji.
        custom = [e["msg"].removeprefix("Value error, ") for e in exc.errors() if e["type"] == "value_error"]
        return error_response(422, "validation_error", custom[0] if custom else "Nieprawidłowe dane.")

    @app.exception_handler(HTTPException)
    async def handle_http(_: Request, exc: HTTPException) -> JSONResponse:
        known = {
            404: ("not_found", "Nie ma takiego zasobu."),
            405: ("method_not_allowed", "Niedozwolona operacja."),
            413: ("payload_too_large", "Za duże dane."),
        }
        code, message = known.get(exc.status_code, ("bad_request", "Błąd żądania."))
        return error_response(exc.status_code, code, message)

    @app.exception_handler(IntegrityError)
    async def handle_integrity(_: Request, exc: IntegrityError) -> JSONResponse:
        # Tekst wyjątku zawiera wartości rekordu, dlatego do logu trafia tylko jego typ.
        logger.warning("integrity_error", extra={"error_type": type(exc.orig).__name__})
        return error_response(409, "conflict", "Dane zmieniły się w międzyczasie. Odśwież stronę i spróbuj ponownie.")

    @app.exception_handler(OperationalError)
    async def handle_database(_: Request, exc: OperationalError) -> JSONResponse:
        logger.error("database_unavailable", extra={"error_type": type(exc.orig).__name__})
        return error_response(503, "unavailable", "Baza danych jest chwilowo niedostępna. Spróbuj ponownie.")
