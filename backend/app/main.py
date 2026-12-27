"""Składanie aplikacji: konfiguracja, baza, middleware, API i frontend."""

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress

from fastapi import APIRouter, Depends, FastAPI
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.gzip import GZipMiddleware

from app import __version__
from app.api import auth, community, health, settings
from app.api.dependencies import limit_writes, verify_request_origin
from app.core.config import Settings, load_settings
from app.core.errors import NotFoundError, register_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import SecurityMiddleware
from app.core.rate_limit import RateLimiter
from app.db.session import build_engine, build_session_factory
from app.frontend import mount_frontend
from app.services import audit
from app.services.readings import ReadingsService

logger = logging.getLogger("szafarz.app")
CLEANUP_INTERVAL_S = 24 * 3600


def _cleanup(app: FastAPI) -> None:
    with app.state.session_factory() as db:
        audit.cleanup(db)


async def _daily_cleanup(app: FastAPI, stop: asyncio.Event) -> None:
    """Raz na dobę usuwa dane po okresie przechowywania. Błąd bazy nie zatrzymuje aplikacji."""
    while not stop.is_set():
        try:
            await run_in_threadpool(_cleanup, app)
        except SQLAlchemyError as exc:
            logger.error("cleanup_failed", extra={"error_type": type(exc).__name__})
        with suppress(TimeoutError):
            await asyncio.wait_for(stop.wait(), CLEANUP_INTERVAL_S)


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    stop = asyncio.Event()
    task = asyncio.create_task(_daily_cleanup(app, stop))
    yield
    # Bez task.cancel(): wątek z transakcją działałby dalej po zamknięciu puli połączeń.
    # Czekanie jest ograniczone limitami czasu zapytań i blokad (db/session.py).
    stop.set()
    await task
    app.state.engine.dispose()


def create_app(config: Settings | None = None) -> FastAPI:
    configure_logging()
    config = config or load_settings()
    app = FastAPI(
        title="Szafarz API",
        version=__version__,
        lifespan=_lifespan,
        # Dokumentacja interaktywna tylko poza produkcją; kontrakt jest w docs/openapi.json.
        openapi_url=None if config.production else "/api/openapi.json",
        docs_url=None,
        redoc_url=None,
    )
    app.state.settings = config
    app.state.engine = build_engine(config)
    app.state.session_factory = build_session_factory(app.state.engine)
    app.state.readings = ReadingsService()
    app.state.login_limiter = RateLimiter(window_s=15 * 60, limit=10)
    app.state.write_limiter = RateLimiter(window_s=10 * 60, limit=300)
    app.state.event_limiter = RateLimiter(window_s=60, limit=60)

    register_error_handlers(app)
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(SecurityMiddleware, production=config.production)

    api = APIRouter(prefix="/api/v1", dependencies=[Depends(verify_request_origin), Depends(limit_writes)])
    api.include_router(auth.router)
    api.include_router(community.router)
    api.include_router(settings.router)
    app.include_router(api)
    app.include_router(health.router)

    @app.api_route("/api/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
    def unknown_api(path: str) -> None:
        """Nieznany adres API nie może trafić do strony HTML."""
        raise NotFoundError("Nie ma takiej operacji.")

    mount_frontend(app, config.frontend_dist)
    return app
