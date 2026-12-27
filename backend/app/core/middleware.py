"""Warstwa ASGI wspólna dla wszystkich odpowiedzi: HTTPS, nagłówki bezpieczeństwa, limit rozmiaru, log żądań."""

import logging
import time
from uuid import uuid4

from starlette.datastructures import Headers, MutableHeaders
from starlette.exceptions import HTTPException
from starlette.responses import RedirectResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.errors import error_response
from app.core.request_context import set_request_id

logger = logging.getLogger("szafarz.access")

MAX_BODY_BYTES = 64 * 1024
CONTENT_SECURITY_POLICY = "; ".join(
    [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "manifest-src 'self'",
        "worker-src 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "base-uri 'none'",
        "object-src 'none'",
    ]
)
SECURITY_HEADERS = {
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
}


class BodyTooLargeError(HTTPException):
    """Treść żądania przekroczyła MAX_BODY_BYTES.

    Dziedziczy po HTTPException, bo FastAPI inne wyjątki z odczytu treści zamienia na błąd 400.
    """

    def __init__(self) -> None:
        super().__init__(status_code=413)


class SecurityMiddleware:
    def __init__(self, app: ASGIApp, production: bool) -> None:
        self.app = app
        self.production = production

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = uuid4().hex
        set_request_id(request_id)
        headers = Headers(scope=scope)
        started = time.perf_counter()
        status = 500
        response_started = False
        received = 0

        async def send_with_headers(message: Message) -> None:
            nonlocal status, response_started
            if message["type"] == "http.response.start":
                response_started = True
                status = message["status"]
                out = MutableHeaders(scope=message)
                for name, value in SECURITY_HEADERS.items():
                    out[name] = value
                out["X-Request-ID"] = request_id
                if self.production:
                    out["Strict-Transport-Security"] = "max-age=31536000"
            await send(message)

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > MAX_BODY_BYTES:
                raise BodyTooLargeError
            return message

        try:
            if self.production and headers.get("x-forwarded-proto") == "http":
                target = f"https://{headers.get('host', '')}{scope['path']}"
                await RedirectResponse(target, status_code=308)(scope, receive, send_with_headers)
            else:
                await self.app(scope, limited_receive, send_with_headers)
        except BodyTooLargeError:
            if not response_started:
                response = error_response(413, "payload_too_large", "Za duże dane.")
                await response(scope, receive, send_with_headers)
        except Exception as exc:
            # Tekst wyjątku mógłby zawierać dane osobowe (np. wartości z zapytania SQL),
            # więc zapisujemy typ i miejsce w kodzie, a użytkownik dostaje ogólny komunikat.
            logger.error("unhandled_error", extra={"error_type": type(exc).__name__, "location": _origin(exc)})
            if not response_started:
                response = error_response(500, "internal_error", "Wystąpił błąd serwera. Spróbuj ponownie za chwilę.")
                await response(scope, receive, send_with_headers)
        finally:
            logger.info(
                "request",
                extra={
                    "method": scope["method"],
                    "path": scope["path"],
                    "status": status,
                    "duration_ms": round((time.perf_counter() - started) * 1000, 1),
                },
            )


def _origin(exc: BaseException) -> str:
    """Plik i wiersz, w którym powstał wyjątek (bez jego treści)."""
    tb = exc.__traceback__
    while tb is not None and tb.tb_next is not None:
        tb = tb.tb_next
    return f"{tb.tb_frame.f_code.co_filename}:{tb.tb_lineno}" if tb else "?"
