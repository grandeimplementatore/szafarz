"""Udostępnianie zbudowanego frontendu (frontend/dist) z tej samej domeny co API."""

from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, RedirectResponse, Response

# Adresy ekranów aplikacji (React Router). Każdy inny adres dostaje status 404 z tą samą powłoką strony.
PAGES = {
    "/",
    "/Kalendarz",
    "/Planner",
    "/Chorzy",
    "/Obrzed",
    "/ObrzedKroki",
    "/Wspolnota",
    "/Ustawienia",
    "/ReleaseNotes",
}
# Adresy z wcześniejszych wersji – mogą być zapisane w zakładkach.
OLD_PAGES = {
    "/Main": "/",
    "/Telefon": "/",
    "/wejscie": "/",
    "/KalendarzTelefon": "/Kalendarz",
    "/PlannerTelefon": "/Planner",
    "/ChorzyTelefon": "/Chorzy",
    "/ObrzedTelefon": "/Obrzed",
    "/WspolnotaTelefon": "/Wspolnota",
    "/UstawieniaTelefon": "/Ustawienia",
}


def _cache_control(path: str) -> str:
    if path.startswith("/assets/"):
        return "public, max-age=31536000, immutable"  # nazwy plików zawierają skrót treści
    if path.startswith(("/fonts/", "/img/")):
        return "public, max-age=604800"
    return "no-cache"


def mount_frontend(app: FastAPI, dist: Path) -> None:
    root = dist.resolve()
    # Lista plików powstaje przy starcie: żądanie wybiera tylko z niej, więc path traversal jest niemożliwy.
    files = {"/" + p.relative_to(root).as_posix(): p for p in root.rglob("*") if p.is_file()}
    index = files.get("/index.html")

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def serve(request: Request) -> Response:
        path = request.url.path
        if path in OLD_PAGES:
            return RedirectResponse(OLD_PAGES[path], status_code=308)
        if path in files and path != "/index.html":
            return FileResponse(files[path], headers={"Cache-Control": _cache_control(path)})
        if index is None:
            return Response("Frontend nie jest zbudowany.", status_code=503, media_type="text/plain")
        return FileResponse(index, status_code=200 if path in PAGES else 404, headers={"Cache-Control": "no-cache"})
