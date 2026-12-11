from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.bookings import router as bookings_router
from app.api.events import router as events_router
from app.core.config import settings
from app.database import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure database tables exist when the application starts."""
    init_db()
    yield


app = FastAPI(
    title="Eventra API",
    description="Event discovery and ticket booking platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "application": "Eventra",
    }
