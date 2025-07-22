from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import traceback

# Import routers
from app.api.auth import router as auth_router
from app.api.clients import router as clients_router
from app.api.retirement import router as retirement_router
from app.api.staff import router as staff_router
from app.api.firm_settings import router as firm_settings_router
from app.api.risk_assessment import router as risk_assessment_router
from app.api.tax import router as tax_router
from app.api.documents import router as documents_router
from app.api.document_sections import router as document_sections_router
from app.api.investments import router as investments_router
from app.api.client_portfolios import router as client_portfolios_router
from app.api.kiwisaver_soa import router as kiwisaver_soa_router

# Import middleware
from app.middleware.auth import (
    FirmContextMiddleware,
    RateLimitMiddleware,
    SecurityHeadersMiddleware,
    CORSMiddleware as CustomCORSMiddleware
)

# Import database
from app.core.database import engine, Base


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    # Startup
    print("🚀 Starting FinPro Modern API...")
    
    # Create database tables
    # Note: In production, use Alembic migrations instead
    # Base.metadata.create_all(bind=engine)
    
    yield
    
    # Shutdown
    print("🛑 Shutting down FinPro Modern API...")


app = FastAPI(
    title="FinPro Modern API",
    description="Modern multi-tenant retirement planning application API",
    version="2.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json"
)

# Add security headers middleware (first)
app.add_middleware(SecurityHeadersMiddleware)

# Add rate limiting middleware (increased for development)
app.add_middleware(RateLimitMiddleware, requests_per_minute=300)

# Add firm context middleware (critical for multi-tenancy)
app.add_middleware(FirmContextMiddleware)

# Add CORS middleware (last middleware, first to process)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000", 
        "http://localhost:3001",
        "http://localhost:3002",
        "http://localhost:3003"  # Current frontend port
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-Process-Time", "X-Firm-ID", "X-User-Role"]
)

# Include routers
app.include_router(auth_router, prefix="/api/auth", tags=["authentication"])
app.include_router(clients_router, prefix="/api/clients", tags=["clients"])
app.include_router(retirement_router, prefix="/api/retirement", tags=["retirement"])
app.include_router(staff_router, prefix="/api/staff", tags=["staff"])
app.include_router(firm_settings_router, prefix="/api/firm", tags=["firm-settings"])
app.include_router(risk_assessment_router, prefix="/api/risk", tags=["risk-assessment"])
app.include_router(tax_router, prefix="/api/tax", tags=["tax"])
app.include_router(documents_router, prefix="/api/documents", tags=["documents"])
app.include_router(document_sections_router, prefix="/api/documents/sections", tags=["document-sections"])
app.include_router(kiwisaver_soa_router, prefix="/api/documents/kiwisaver-soa", tags=["kiwisaver-soa"])
app.include_router(investments_router, prefix="/api/investments", tags=["investments"])
app.include_router(client_portfolios_router, prefix="/api", tags=["client-portfolios"])


@app.get("/")
async def root():
    return {"message": "FinPro Modern API", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    # Log the error details
    print(f"ERROR: {type(exc).__name__}: {str(exc)}")
    print(f"Request path: {request.url.path}")
    print(f"Request method: {request.method}")
    print(f"Traceback: {traceback.format_exc()}")
    
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "request_id": request.headers.get("X-Request-ID"),
            "error": str(exc),  # Include error in development
            "type": type(exc).__name__
        }
    )