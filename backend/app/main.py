import logging
import time
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI
from mangum import Mangum
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool
from app.core.config import settings
from app.core.database import DatabaseUnavailableError
from app.core.rate_limit import RateLimitMiddleware
from app.api import tasks
from app.api import voice
from app.api import auth
from app.api import frontfix
from app.services import auth_store, task_store


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("main")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        await run_in_threadpool(task_store.init_db)
        await run_in_threadpool(auth_store.init_auth_db)
    except (DatabaseUnavailableError, ValueError, Exception) as exc:
        logger.warning(
            "Database initialization deferred on startup (%s: %s). "
            "Ensure PostgreSQL is running and credentials/tunnel are active.",
            type(exc).__name__,
            exc,
        )
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Multilingual Voice-to-Task AI Assistant API with PWA support",
    lifespan=lifespan,
)


@app.exception_handler(DatabaseUnavailableError)
async def database_unavailable_handler(
    _request,
    exc: DatabaseUnavailableError,
):
    logger.error("Database unavailable (%s)", type(exc).__name__)
    return JSONResponse(
        status_code=503,
        content={"detail": "Database temporarily unavailable."},
    )

@app.exception_handler(Exception)
async def unhandled_exception_handler(_request, exc: Exception):
    if hasattr(exc, "status_code") and hasattr(exc, "detail"):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    logger.error("Unhandled error: %s", exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred. You can diagnose this issue in FrontFix AI."},
    )


@app.middleware("http")
async def add_security_and_trace_headers(request, call_next):
    request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
    started_at = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - started_at) * 1000, 1)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "microphone=(self), camera=(), geolocation=()"
    return response

# CORS is intentionally limited to explicitly configured frontend origins.
app.add_middleware(
    RateLimitMiddleware,
    requests_per_minute=settings.API_RATE_LIMIT_PER_MINUTE,
    voice_requests_per_minute=settings.VOICE_RATE_LIMIT_PER_MINUTE,
    audio_requests_per_minute=settings.AUDIO_RATE_LIMIT_PER_MINUTE,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API routers
app.include_router(voice.router, prefix=settings.API_V1_STR)
app.include_router(tasks.router, prefix=settings.API_V1_STR)
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(frontfix.router, prefix=settings.API_V1_STR)


@app.get("/health", tags=["Health"])
@app.get("/api/health", tags=["Health"])
async def health_check():
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "database_configured": bool(settings.DATABASE_URL.strip() or settings.PGPASSWORD),
        "gemini_configured": bool(settings.effective_gemini_key),
        "elevenlabs_configured": bool(settings.effective_elevenlabs_key),
        "groq_configured": bool(settings.GROQ_API_KEY),
        "openai_configured": bool(settings.effective_openai_key),
    }


@app.get("/", tags=["Root"])
async def root():
    return {
        "status": "online",
        "message": "Welcome to VoiceTasks & FrontFix AI API",
        "docs": "/docs",
        "health": "/health",
        "frontfix": "/api/frontfix/health"
    }

handler = Mangum(app)
