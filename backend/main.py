import logging
import asyncio
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from routers import auth, friends, game_invitations, profile, game_ws

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(game_ws.monitor_afk())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="Wielka Studencka Batalla",
    version="1.0.0",
    lifespan=lifespan,
)

@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    is_embedded_rules = (
        request.url.path == "/zasady/zasady.html"
        and request.query_params.get("first-game") == "1"
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = (
        "SAMEORIGIN" if is_embedded_rules else "DENY"
    )
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = (
        "camera=(), microphone=(), geolocation=()"
    )
    response.headers["Strict-Transport-Security"] = "max-age=31536000"

    # API zwraca dane użytkownika (nie cache'ujemy), a pliki statyczne mają być
    # za każdym razem sprawdzane (ETag), żeby przeglądarka nie trzymała starych skryptów.
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    else:
        response.headers["Cache-Control"] = "no-cache"

    is_board = request.url.path in ("/plansza/", "/plansza/index.html")
    script_sources = "'self' https://www.youtube.com" if is_board else "'self'"
    frame_sources = "'self' https://www.youtube.com" if is_board else "'self'"
    frame_ancestors = "'self'" if is_embedded_rules else "'none'"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        f"script-src {script_sources}; "
        f"frame-src {frame_sources}; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; "
        "object-src 'none'; "
        "base-uri 'self'; "
        "form-action 'self'; "
        f"frame-ancestors {frame_ancestors}"
    )
    return response

ALLOWED_ORIGINS = [
    "http://localhost",
    "http://localhost:8000",
    "http://localhost:3000",
    "http://localhost:5500",
    "http://localhost:5501",
    "http://127.0.0.1",
    "http://127.0.0.1:8000",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5500",
    "http://127.0.0.1:5501",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_API_PREFIX = "/api"
app.include_router(auth.router, prefix=_API_PREFIX)
app.include_router(profile.router, prefix=_API_PREFIX)
app.include_router(friends.router, prefix=_API_PREFIX)
app.include_router(game_invitations.router, prefix=_API_PREFIX)
app.include_router(game_ws.router, prefix=_API_PREFIX)

# Publiczny jest wyłącznie katalog frontend/ (kod, .env i migracje są poza nim)
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

# Tabele bazy danych należy tworzyć przez migracje (np. Alembic), nie Base.metadata.create_all
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="static")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)

