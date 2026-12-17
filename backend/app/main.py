from collections import defaultdict
import time as pytime
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import analytics, assignments, assistant, attendance, auth, extras, grades, schedule, university, users
from app.core.config import get_settings
from app.database.session import init_all_databases

settings = get_settings()

# Simple in-memory rate limiter (per IP per minute)
_rate_buckets: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_PER_MIN = 300


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_all_databases()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="UniLine Full University Management System — REST API (Dual-DB PostgreSQL Architecture)",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list if settings.APP_ENV == "production" else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    if settings.APP_ENV != "test":
        client_ip = request.client.host if request.client else "unknown"
        now = pytime.time()
        window_start = now - 60.0
        bucket = [ts for ts in _rate_buckets[client_ip] if ts > window_start]
        if len(bucket) >= RATE_LIMIT_PER_MIN:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Too many requests. Please slow down."},
            )
        bucket.append(now)
        _rate_buckets[client_ip] = bucket
    return await call_next(request)


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "timezone": settings.TIMEZONE,
        "databases": ["uniline_auth", "uniline_academic"],
    }


prefix = settings.API_V1_PREFIX
app.include_router(auth.router, prefix=prefix)
app.include_router(users.router, prefix=prefix)
app.include_router(university.router, prefix=prefix)
app.include_router(schedule.router, prefix=prefix)
app.include_router(grades.router, prefix=prefix)
app.include_router(attendance.router, prefix=prefix)
app.include_router(assignments.router, prefix=prefix)
app.include_router(extras.router, prefix=prefix)
app.include_router(analytics.router, prefix=prefix)
app.include_router(assistant.router, prefix=prefix)
