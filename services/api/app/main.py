import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from redis.asyncio import Redis

from app.config import get_settings
from app.database.indexes import ensure_schema
from app.database.mongo import create_client, database
from app.errors import install_error_handlers
from app.logs import setup_logging
from app.routers import (
    admin,
    auth,
    billing,
    dashboard,
    files,
    management,
    properties,
    publishing,
    realtime,
    shortlists,
    websites,
)
from app.services.plans import seed_plans
from automation.adapters.registry import sync_registry

log = logging.getLogger("post100.http")


async def prepare_database(db) -> None:
    await ensure_schema(db)
    await seed_plans(db)
    await sync_registry(db)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    client = create_client()
    app.state.db = database(client)
    app.state.redis = Redis.from_url(settings.redis_url)
    await prepare_database(app.state.db)
    yield
    await app.state.redis.aclose()
    await client.close()


def create_app() -> FastAPI:
    setup_logging()
    settings = get_settings()
    production = settings.environment == "production"
    app = FastAPI(
        title="POST100 API", version="0.1.0", lifespan=lifespan,
        docs_url=None if production else "/docs",
        openapi_url=None if production else "/openapi.json",
    )
    install_error_handlers(app)
    app.add_middleware(
        CORSMiddleware, allow_origins=settings.cors_list,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["Content-Disposition"],
    )

    @app.middleware("http")
    async def access_log(request: Request, call_next):
        request_id, started = uuid.uuid4().hex[:12], time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        # Path only: query strings carry signed file tokens.
        log.info("request", extra={
            "requestId": request_id, "method": request.method, "path": request.url.path,
            "status": response.status_code, "ms": int((time.perf_counter() - started) * 1000),
        })
        return response

    api = APIRouter(prefix="/api/v1")
    for module in (auth, properties, publishing, websites, dashboard, management, billing,
                   admin, files, shortlists):
        api.include_router(module.router)
    app.include_router(api)
    app.include_router(realtime.router)

    @app.get("/health/live", tags=["health"])
    async def live():
        return {"status": "ok"}

    @app.get("/health/ready", tags=["health"])
    async def ready(request: Request):
        checks = {}
        for name, probe in (("mongodb", lambda: request.app.state.db.command("ping")),
                            ("redis", lambda: request.app.state.redis.ping())):
            try:
                await probe()
                checks[name] = "ok"
            except Exception:
                checks[name] = "unavailable"
        healthy = all(v == "ok" for v in checks.values())
        return JSONResponse({"status": "ok" if healthy else "degraded", "checks": checks},
                            status_code=200 if healthy else 503)

    return app


app = create_app()
