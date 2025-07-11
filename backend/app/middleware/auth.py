"""
Authentication and authorization middleware
Handles automatic firm-level data filtering and security
"""
from fastapi import Request, HTTPException, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp
from sqlalchemy.orm import Session, Query
from sqlalchemy import inspect
from typing import Optional, Dict, Any, List
import jwt
import time
import uuid

from app.core.database import get_db, SessionLocal
from app.core.auth import auth_service, AuthenticationError, AuthorizationError
from app.models import User, Firm
from app.models.firm import UserRoleEnum


class FirmContextMiddleware(BaseHTTPMiddleware):
    """
    Middleware to inject firm context and handle multi-tenant data filtering
    """
    
    def __init__(self, app: ASGIApp):
        super().__init__(app)
        self.excluded_paths = {
            "/docs", "/redoc", "/openapi.json", "/health",
            "/auth/login", "/auth/register", "/auth/refresh",
            "/auth/forgot-password", "/auth/reset-password",
            "/auth/accept-invitation"
        }
    
    async def dispatch(self, request: Request, call_next):
        """Process request with firm context"""
        # Generate request ID for tracing
        request_id = str(uuid.uuid4())
        request.state.request_id = request_id
        
        # Skip middleware for excluded paths
        if any(request.url.path.startswith(path) for path in self.excluded_paths):
            return await call_next(request)
        
        # Skip for OPTIONS requests
        if request.method == "OPTIONS":
            return await call_next(request)
        
        try:
            # Extract and validate token
            user_context = await self._extract_user_context(request)
            
            if user_context:
                # Inject user context into request
                request.state.user = user_context
                request.state.firm_id = user_context.firm_id
                
                # Validate firm access for the request
                await self._validate_firm_access(request, user_context)
            
            # Process request
            start_time = time.time()
            response = await call_next(request)
            process_time = time.time() - start_time
            
            # Add response headers
            response.headers["X-Request-ID"] = request_id
            response.headers["X-Process-Time"] = str(process_time)
            
            if user_context:
                response.headers["X-Firm-ID"] = str(user_context.firm_id)
                response.headers["X-User-Role"] = user_context.role.value
            
            return response
            
        except AuthenticationError as e:
            return JSONResponse(
                status_code=status.HTTP_401_UNAUTHORIZED,
                content={"detail": str(e), "request_id": request_id},
                headers={"WWW-Authenticate": "Bearer"}
            )
        except AuthorizationError as e:
            return JSONResponse(
                status_code=status.HTTP_403_FORBIDDEN,
                content={"detail": str(e), "request_id": request_id}
            )
        except Exception as e:
            return JSONResponse(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                content={"detail": "Internal server error", "request_id": request_id}
            )
    
    async def _extract_user_context(self, request: Request) -> Optional[User]:
        """Extract user context from JWT token"""
        # Get authorization header
        auth_header = request.headers.get("authorization")
        if not auth_header or not auth_header.startswith("Bearer "):
            return None
        
        token = auth_header.split(" ")[1]
        
        # Get database session
        db = SessionLocal()
        try:
            user = auth_service.get_user_from_token(token, db)
            return user
        finally:
            db.close()
    
    async def _validate_firm_access(self, request: Request, user: User):
        """Validate firm access for specific endpoints"""
        # Extract firm_id from path parameters if present
        path_params = request.path_params
        firm_id_from_path = path_params.get("firm_id")
        
        if firm_id_from_path:
            firm_id = int(firm_id_from_path)
            
            # Super admins can access any firm
            if user.is_super_admin:
                return
            
            # Regular users can only access their own firm
            if user.firm_id != firm_id:
                raise AuthorizationError("Access denied to this firm")


class QueryFilterMiddleware:
    """
    SQLAlchemy query filter for automatic firm-level data isolation
    """
    
    @staticmethod
    def apply_firm_filter(query: Query, model, user: User) -> Query:
        """
        Automatically apply firm-level filtering to queries
        """
        # Skip filtering for super admins
        if user.is_super_admin:
            return query
        
        # Get model's table columns
        mapper = inspect(model)
        columns = [col.name for col in mapper.columns]
        
        # Apply firm filter if model has firm_id
        if hasattr(model, 'firm_id') and 'firm_id' in columns:
            return query.filter(model.firm_id == user.firm_id)
        
        # Apply client-based firm filter for models related to clients
        elif hasattr(model, 'client_id') and 'client_id' in columns:
            from app.models import Client
            return query.join(Client).filter(Client.firm_id == user.firm_id)
        
        # Apply family member-based firm filter
        elif hasattr(model, 'family_member_id') and 'family_member_id' in columns:
            from app.models import Client, FamilyMember
            return query.join(FamilyMember).join(Client).filter(Client.firm_id == user.firm_id)
        
        # For user model, filter by firm unless viewing own profile
        elif model.__name__ == 'User':
            return query.filter(model.firm_id == user.firm_id)
        
        return query


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Rate limiting middleware for API protection
    """
    
    def __init__(self, app: ASGIApp, requests_per_minute: int = 60):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.request_counts: Dict[str, List[float]] = {}
    
    async def dispatch(self, request: Request, call_next):
        """Apply rate limiting"""
        # Get client identifier (IP + User ID if authenticated)
        client_id = self._get_client_id(request)
        
        # Check rate limit
        if not self._is_allowed(client_id):
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Rate limit exceeded"}
            )
        
        return await call_next(request)
    
    def _get_client_id(self, request: Request) -> str:
        """Get unique client identifier"""
        ip = request.client.host if request.client else "unknown"
        
        # Try to get user ID from token
        user_id = "anonymous"
        auth_header = request.headers.get("authorization")
        if auth_header and auth_header.startswith("Bearer "):
            try:
                token = auth_header.split(" ")[1]
                payload = jwt.decode(token, options={"verify_signature": False})
                user_id = str(payload.get("user_id", "anonymous"))
            except:
                pass
        
        return f"{ip}:{user_id}"
    
    def _is_allowed(self, client_id: str) -> bool:
        """Check if request is within rate limit"""
        now = time.time()
        minute_ago = now - 60
        
        # Clean old requests
        if client_id in self.request_counts:
            self.request_counts[client_id] = [
                req_time for req_time in self.request_counts[client_id]
                if req_time > minute_ago
            ]
        else:
            self.request_counts[client_id] = []
        
        # Check limit
        if len(self.request_counts[client_id]) >= self.requests_per_minute:
            return False
        
        # Add current request
        self.request_counts[client_id].append(now)
        return True


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Security headers middleware for API protection
    """
    
    async def dispatch(self, request: Request, call_next):
        """Add security headers to response"""
        response = await call_next(request)
        
        # Add security headers
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        response.headers["Content-Security-Policy"] = "default-src 'self'"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        
        return response


class CORSMiddleware(BaseHTTPMiddleware):
    """
    CORS middleware for frontend integration
    """
    
    def __init__(self, app: ASGIApp, allowed_origins: List[str] = None):
        super().__init__(app)
        self.allowed_origins = allowed_origins or ["http://localhost:3002"]
    
    async def dispatch(self, request: Request, call_next):
        """Handle CORS headers"""
        origin = request.headers.get("origin")
        
        # Handle preflight requests
        if request.method == "OPTIONS":
            response = JSONResponse(content={})
        else:
            response = await call_next(request)
        
        # Add CORS headers
        if origin in self.allowed_origins:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type, X-Requested-With"
            response.headers["Access-Control-Max-Age"] = "86400"
        
        return response


# Dependency for getting current user with firm context
async def get_current_user_with_context(request: Request) -> User:
    """
    FastAPI dependency to get current user with firm context from middleware
    """
    if not hasattr(request.state, 'user') or not request.state.user:
        raise AuthenticationError("Authentication required")
    
    return request.state.user


# Helper function to get filtered query
def get_firm_filtered_query(query: Query, model, user: User) -> Query:
    """
    Helper function to apply firm filtering to any query
    """
    return QueryFilterMiddleware.apply_firm_filter(query, model, user)