"""Single-service deployment: the JSON API under /api and the built Angular app at /.

    uvicorn app.web:create_web_app --factory --host 0.0.0.0 --port $PORT

The Angular routes (/summary, /exceptions, ...) share names with API endpoints, which is why the API
lives under /api here. Environment: STATIC_DIR (built frontend), DEMO_SEED (invoices to generate when
the database is empty), plus the usual DATABASE_URL, REVIEWER_API_KEY, MAX_GENERATE, MAX_UPLOAD_MB.
"""
import logging
import os
from datetime import date
from pathlib import Path

from fastapi import FastAPI
from sqlalchemy import func, select
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.staticfiles import StaticFiles

from app import db, generator, llm, main, pipeline

log = logging.getLogger("recon.web")


class SPAStaticFiles(StaticFiles):
    """Serves files, and index.html for any unknown path so Angular routes survive a reload."""

    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code == 404:
                return await super().get_response("index.html", scope)
            raise


def seed_demo(engine, n: int) -> bool:
    """Load synthetic data and reconcile, but only into an empty database. Returns True if it seeded."""
    with engine.connect() as conn:
        existing = conn.execute(select(func.count()).select_from(db.invoices)).scalar_one()
    if existing:
        return False
    data = generator.generate(n=n, seed=42, as_of=date.today())
    pipeline.load_reference(engine, data["vendors"], data["customers"], data["tax_rates"])
    pipeline.ingest(engine, data["invoices"], data["payments"])
    result = pipeline.reconcile(engine)
    log.info("demo data seeded: %s invoices, %s exceptions", n, result["exceptions"])
    return True


def create_web_app(engine=None, suggester: llm.Suggester | None = None, static_dir: str | None = None) -> FastAPI:
    engine = engine or db.get_engine()
    api = main.create_app(engine, suggester)
    seed = int(os.getenv("DEMO_SEED", "0"))
    if seed:
        seed_demo(engine, seed)

    web = FastAPI(title="Invoice Reconciliation Platform", docs_url=None, redoc_url=None, openapi_url=None)
    web.mount("/api", api)

    static = Path(static_dir or os.getenv("STATIC_DIR", "static"))
    if static.is_dir():
        web.mount("/", SPAStaticFiles(directory=static, html=True), name="spa")
    else:
        log.warning("STATIC_DIR %s not found; serving the API only", static)
    return web
