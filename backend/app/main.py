"""
EventAble Backend - FastAPI Application

This is the main entry point for the EventAble API. It initializes the FastAPI
application, configures middleware, and registers all route modules.
"""

# Fix Python 3.14 protobuf compatibility issue (must be before any Google imports)
import os
os.environ['PROTOCOL_BUFFERS_PYTHON_IMPLEMENTATION'] = 'python'

from contextlib import asynccontextmanager
from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.config import settings
from app.routes import (
    auth_router,
    events_router,
    zones_router,
    requirements_router,
    assignments_router,
    verifications_router,
    issues_router,
    public_router,
    feedback_router,
    analytics_router,
)
from app.routes.volunteer_applications import router as volunteer_applications_router
from app.routes.volunteer_messages import router as volunteer_messages_router
from app.database import test_connection


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run startup and shutdown checks."""
    print(f"Starting {settings.APP_NAME} (debug={settings.DEBUG})")
    if test_connection():
        print("Database connected")
    else:
        print("Database connection check failed; verify credentials")
    yield
    print(f"Shutting down {settings.APP_NAME}")


# Initialize FastAPI application
app = FastAPI(
    title=settings.APP_NAME,
    description="API for event accessibility management",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)


# Configure CORS middleware
# This allows frontend applications to make requests to the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,  # Frontend URLs
    allow_credentials=True,  # Allow cookies and auth headers
    allow_methods=["*"],  # Allow all HTTP methods (GET, POST, PUT, DELETE, etc.)
    allow_headers=["*"],  # Allow all headers
)


# Health check endpoint
@app.get(
    "/health",
    tags=["Health"],
    summary="Health check",
    status_code=status.HTTP_200_OK,
)
async def health_check():
    """
    Check if the API is running and database is accessible.
    
    Returns:
    - status: "healthy" or "unhealthy"
    - database: "connected" or "disconnected"
    - version: API version
    
    This endpoint is used by:
    - Load balancers to route traffic
    - Monitoring systems to detect downtime
    - Deployment systems to verify successful deployment
    """
    db_status = "connected" if test_connection() else "disconnected"
    is_healthy = db_status == "connected"
    
    return {
        "status": "healthy" if is_healthy else "unhealthy",
        "database": db_status,
        "version": "1.0.0",
        "app": settings.APP_NAME,
    }


# Root endpoint
@app.get(
    "/",
    tags=["Root"],
    summary="API root",
)
async def root():
    """
    API root endpoint with links to documentation.
    
    This is what users see when they visit the API base URL.
    """
    return {
        "message": "Welcome to EventAble API",
        "version": "1.0.0",
        "documentation": {
            "swagger": "/docs",
            "redoc": "/redoc",
        },
        "health": "/health",
        "endpoints": {
            "auth": "/api/v1/auth",
            "events": "/api/v1/events",
            "zones": "/api/v1/events/{event_id}/zones",
            "requirements": "/api/v1/events/{event_id}/requirements",
            "assignments": "/api/v1/assignments",
            "volunteer": "/api/v1/volunteer/my-tasks",
            "verifications": "/api/v1/verifications",
            "issues": "/api/v1/issues",
            "public": "/api/v1/public/events",
            "feedback": "/api/v1/events/{event_id}/feedback",
            "ai_analytics": "/api/v1/events/{event_id}/analyze-feedback",
        },
    }


# Register route modules
# All routes are prefixed with /api/v1 for versioning
app.include_router(auth_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(events_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(zones_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(requirements_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(assignments_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(verifications_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(issues_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(public_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(feedback_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(analytics_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(volunteer_applications_router, prefix=f"/api/{settings.API_VERSION}")
app.include_router(volunteer_messages_router, prefix=f"/api/{settings.API_VERSION}")


# Global exception handler for unhandled errors
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """
    Catch-all exception handler for unexpected errors.
    
    In production, this should log errors to a monitoring service (Sentry, etc.)
    and return a generic error message to avoid leaking sensitive information.
    """
    # In debug mode, return detailed error for development
    if settings.DEBUG:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": "Internal Server Error",
                "detail": str(exc),
                "type": type(exc).__name__,
            },
        )
    
    # In production, return generic error
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": "Internal Server Error",
            "detail": "An unexpected error occurred. Please try again later.",
        },
    )
