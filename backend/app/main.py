"""
RenalScan – Production FastAPI Application
- CORS configured for specified frontend domains
- Safe request logging middleware (zero PHI/image logging)
- In-memory lifecycle management
"""

from __future__ import annotations

import logging
import sys
import time
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.api.routes import router
from app.api.deps import limiter, HAS_SLOWAPI
from app.services.keras_service import KerasService

# ---------------------------------------------------------------------------
# Logging Configuration
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("renalscan.app")


# ---------------------------------------------------------------------------
# Lifespan Handler
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting %s v%s...", settings.APP_NAME, settings.APP_VERSION)
    logger.info("CORS origins allowed: %s", settings.CORS_ORIGINS)
    logger.info("LLM Provider configured: %s (model: %s)", settings.LLM_PROVIDER, settings.LLM_MODEL_NAME)

    # Initialize local Keras model if available (do not abort server startup if ML backend DLLs fail)
    try:
        KerasService.load_model()
    except Exception as exc:
        logger.warning(
            "Backend starting without Keras ML model loaded (%s). "
            "/health, /metrics, and /api/analyze remain available; /predict will return 503.",
            exc,
        )

    yield

    logger.info("Shutting down %s...", settings.APP_NAME)


# ---------------------------------------------------------------------------
# Application Initialization
# ---------------------------------------------------------------------------
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Production-grade CT Scan Clinical Analysis API using Multimodal Vision LLMs.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# SlowAPI integration if available
if HAS_SLOWAPI and limiter:
    from slowapi.errors import RateLimitExceeded
    from slowapi.middleware import SlowAPIMiddleware
    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content={"error": {"code": "RATE_LIMIT_EXCEEDED", "message": "Rate limit exceeded. Please try again later."}}
        )

# ---------------------------------------------------------------------------
# CORS Configuration (supports local dev + Vercel deployments + Private Network Access)
# ---------------------------------------------------------------------------
@app.middleware("http")
async def private_network_access_middleware(request: Request, call_next):
    response = await call_next(request)
    if request.headers.get("access-control-request-private-network") == "true":
        response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


# ---------------------------------------------------------------------------
# HIPAA & Privacy Compliant Request Logging Middleware
# ---------------------------------------------------------------------------
@app.middleware("http")
async def safe_logging_middleware(request: Request, call_next):
    req_id = str(uuid.uuid4())[:8]
    start_time = time.perf_counter()
    client_ip = request.client.host if request.client else "unknown"

    # NOTE: Never log headers, query values, or request bodies that could contain PHI or image bytes
    logger.info("[%s] --> %s %s from %s", req_id, request.method, request.url.path, client_ip)

    try:
        response = await call_next(request)
        duration_ms = (time.perf_counter() - start_time) * 1000
        logger.info(
            "[%s] <-- %d %s (%.1f ms)",
            req_id,
            response.status_code,
            request.url.path,
            duration_ms,
        )
        response.headers["X-Request-ID"] = req_id
        return response
    except Exception as exc:
        duration_ms = (time.perf_counter() - start_time) * 1000
        logger.error("[%s] <-- FAILED %s (%.1f ms): %s", req_id, request.url.path, duration_ms, str(exc))
        raise


# ---------------------------------------------------------------------------
# Structured Exception Handlers
# ---------------------------------------------------------------------------
@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": f"HTTP_{exc.status_code}",
                "message": exc.detail if isinstance(exc.detail, str) else str(exc.detail),
            }
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Invalid request parameters.",
                "details": exc.errors(),
            }
        },
    )


# ---------------------------------------------------------------------------
# Router Registration
# ---------------------------------------------------------------------------
app.include_router(router)

