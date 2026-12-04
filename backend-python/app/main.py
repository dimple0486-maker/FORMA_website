"""FORMA intelligence service — FastAPI application.

Internal service: called only by the Node API (backend-node) with a shared key.
Run:  uvicorn app.main:app --host 127.0.0.1 --port 8000
"""

import logging
import time

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from .api.routes import router
from .core.config import get_settings
from .core.db import get_engine

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("forma.intelligence")

settings = get_settings()

app = FastAPI(
    title="FORMA Intelligence Service",
    version="1.0.0",
    description="Lead scoring, enquiry categorisation, budget insights, style & project recommendations, analytics.",
    # Interactive docs only outside production (the service is internal anyway).
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)


@app.middleware("http")
async def timing(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    if request.url.path != "/health":
        log.info("%s %s %s %.0fms", request.method, request.url.path, response.status_code, (time.perf_counter() - start) * 1000)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(SQLAlchemyError)
async def db_error(_: Request, exc: SQLAlchemyError) -> JSONResponse:
    log.error("Database error: %s", exc.__class__.__name__)
    return JSONResponse(status_code=503, content={"detail": "Database unavailable"})


@app.get("/health", tags=["meta"])
def health() -> dict[str, str]:
    """Unauthenticated liveness + database check (no data returned)."""
    try:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ok", "database": "ok"}
    except SQLAlchemyError:
        return {"status": "degraded", "database": "unreachable"}


app.include_router(router)
