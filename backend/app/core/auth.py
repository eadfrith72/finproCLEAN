"""
JWT Authentication with Firm Context
Handles multi-tenant authentication and authorization
"""
import jwt
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, Union
from fastapi import HTTPException, status, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from passlib.context import CryptContext
import secrets
import uuid

from app.core.database import get_db
from app.models import User, Firm, UserSession, AuditLog
from app.models.firm import UserRoleEnum
from app.core.config import settings

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT Token scheme
security = HTTPBearer()


class AuthenticationError(HTTPException):
    """Custom authentication error"""
    def __init__(self, detail: str = "Authentication failed"):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
            headers={"WWW-Authenticate": "Bearer"}
        )


class AuthorizationError(HTTPException):
    """Custom authorization error"""
    def __init__(self, detail: str = "Access denied"):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail
        )


class AuthService:
    """
    Authentication and authorization service with firm context
    """
    
    def __init__(self):
        self.algorithm = "HS256"
        self.access_token_expire = timedelta(hours=24)
        self.refresh_token_expire = timedelta(days=30)
        self.secret_key = settings.secret_key
    
    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        """Verify a password against its hash"""
        return pwd_context.verify(plain_password, hashed_password)
    
    def hash_password(self, password: str) -> str:
        """Hash a password"""
        return pwd_context.hash(password)
    
    def create_access_token(self, user: User, session_id: str) -> str:
        """Create a JWT access token with firm context"""
        now = datetime.now(timezone.utc)
        expire = now + self.access_token_expire
        
        payload = {
            # Standard JWT claims
            "sub": str(user.id),  # Subject (user ID)
            "iat": int(now.timestamp()),  # Issued at
            "exp": int(expire.timestamp()),  # Expiration
            "jti": str(uuid.uuid4()),  # JWT ID
            
            # Custom claims for multi-tenancy
            "user_id": user.id,
            "firm_id": user.firm_id,
            "role": user.role.value,
            "session_id": session_id,
            
            # User information
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "is_active": user.is_active,
            "is_verified": user.is_verified,
            
            # Permissions
            "permissions": {
                "can_create_clients": user.can_create_clients,
                "can_edit_firm_settings": user.can_edit_firm_settings,
                "can_manage_staff": user.can_manage_staff,
                "can_view_all_clients": user.can_view_all_clients,
                "can_run_reports": user.can_run_reports,
                "can_access_assumptions": user.can_access_assumptions,
            },
            
            # Firm information
            "firm_name": user.firm.name if user.firm else None,
            "firm_status": user.firm.status.value if user.firm else None,
        }
        
        return jwt.encode(payload, self.secret_key, algorithm=self.algorithm)
    
    def create_refresh_token(self) -> str:
        """Create a secure refresh token"""
        return secrets.token_urlsafe(32)
    
    def decode_token(self, token: str) -> Dict[str, Any]:
        """Decode and validate a JWT token"""
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])
            return payload
        except jwt.ExpiredSignatureError:
            raise AuthenticationError("Token has expired")
        except jwt.InvalidTokenError:
            raise AuthenticationError("Invalid token")
    
    def authenticate_user(self, email: str, password: str, db: Session) -> Optional[User]:
        """Authenticate a user by email and password"""
        user = db.query(User).filter(User.email == email).first()
        if not user:
            return None
        if not self.verify_password(password, user.password_hash):
            return None
        if not user.is_active:
            raise AuthenticationError("Account is disabled")
        if user.firm and not user.firm.is_active:
            raise AuthenticationError("Firm account is suspended")
        
        return user
    
    def create_user_session(self, user: User, request: Request, db: Session) -> UserSession:
        """Create a new user session"""
        # Get client information
        ip_address = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent", "")
        
        # Parse user agent for device info (simplified)
        device_type = "desktop"
        if "mobile" in user_agent.lower():
            device_type = "mobile"
        elif "tablet" in user_agent.lower():
            device_type = "tablet"
        
        browser = "unknown"
        if "chrome" in user_agent.lower():
            browser = "Chrome"
        elif "firefox" in user_agent.lower():
            browser = "Firefox"
        elif "safari" in user_agent.lower():
            browser = "Safari"
        elif "edge" in user_agent.lower():
            browser = "Edge"
        
        # Create session
        session = UserSession(
            user_id=user.id,
            session_token=secrets.token_urlsafe(32),
            refresh_token=self.create_refresh_token(),
            expires_at=datetime.now(timezone.utc) + self.access_token_expire,
            ip_address=ip_address,
            user_agent=user_agent,
            device_type=device_type,
            browser=browser,
            operating_system="unknown",  # Could be enhanced with better parsing
            login_method="password"
        )
        
        db.add(session)
        db.commit()
        db.refresh(session)
        
        # Update user's last login
        user.update_last_login()
        db.commit()
        
        # Log the login
        audit_log = AuditLog.log_action(
            user=user,
            action="login",
            resource_type="user",
            resource_id=user.id,
            description=f"User logged in from {ip_address}",
            severity="info",
            category="security"
        )
        audit_log.ip_address = ip_address
        audit_log.user_agent = user_agent
        audit_log.session_id = session.session_token
        db.add(audit_log)
        db.commit()
        
        return session
    
    def logout_session(self, session_token: str, db: Session) -> bool:
        """Logout a user session"""
        session = db.query(UserSession).filter(
            UserSession.session_token == session_token,
            UserSession.is_active == True
        ).first()
        
        if session:
            session.logout()
            db.commit()
            
            # Log the logout
            audit_log = AuditLog.log_action(
                user_id=session.user_id,
                action="logout",
                resource_type="user",
                resource_id=session.user_id,
                description="User logged out",
                severity="info",
                category="security"
            )
            audit_log.session_id = session_token
            db.add(audit_log)
            db.commit()
            
            return True
        
        return False
    
    def get_user_from_token(self, token: str, db: Session) -> User:
        """Get user from JWT token with validation"""
        payload = self.decode_token(token)
        
        user_id = payload.get("user_id")
        session_id = payload.get("session_id")
        firm_id = payload.get("firm_id")
        
        if not user_id or not session_id or not firm_id:
            raise AuthenticationError("Invalid token payload")
        
        # Verify session is still active
        session = db.query(UserSession).filter(
            UserSession.session_token == session_id,
            UserSession.user_id == user_id,
            UserSession.is_active == True
        ).first()
        
        if not session or not session.is_valid:
            raise AuthenticationError("Session is invalid or expired")
        
        # Get user with firm
        user = db.query(User).filter(
            User.id == user_id,
            User.firm_id == firm_id,
            User.is_active == True
        ).first()
        
        if not user:
            raise AuthenticationError("User not found or inactive")
        
        if not user.firm.is_active:
            raise AuthenticationError("Firm account is suspended")
        
        return user
    
    def require_role(self, required_role: UserRoleEnum) -> callable:
        """Decorator to require specific user role"""
        def decorator(func):
            def wrapper(*args, **kwargs):
                # Extract current user from kwargs (injected by dependency)
                current_user = kwargs.get('current_user')
                if not current_user:
                    raise AuthorizationError("User context required")
                
                if current_user.role != required_role and current_user.role != UserRoleEnum.SUPER_ADMIN:
                    raise AuthorizationError(f"Role {required_role.value} required")
                
                return func(*args, **kwargs)
            return wrapper
        return decorator
    
    def require_permission(self, permission: str) -> callable:
        """Decorator to require specific permission"""
        def decorator(func):
            def wrapper(*args, **kwargs):
                current_user = kwargs.get('current_user')
                if not current_user:
                    raise AuthorizationError("User context required")
                
                if not getattr(current_user, permission, False) and not current_user.is_super_admin:
                    raise AuthorizationError(f"Permission {permission} required")
                
                return func(*args, **kwargs)
            return wrapper
        return decorator
    
    def require_firm_access(self, firm_id: int, current_user: User) -> bool:
        """Check if user has access to specific firm"""
        if current_user.is_super_admin:
            return True
        
        if current_user.firm_id != firm_id:
            raise AuthorizationError("Access denied to this firm")
        
        return True


# Create global auth service instance
auth_service = AuthService()


# Dependency functions for FastAPI
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """FastAPI dependency to get current authenticated user"""
    try:
        token = credentials.credentials
        user = auth_service.get_user_from_token(token, db)
        return user
    except Exception as e:
        raise AuthenticationError(str(e))


async def get_current_active_user(current_user: User = Depends(get_current_user)) -> User:
    """FastAPI dependency to get current active user"""
    if not current_user.is_active:
        raise AuthenticationError("User account is disabled")
    return current_user


async def get_current_firm_admin(current_user: User = Depends(get_current_active_user)) -> User:
    """FastAPI dependency requiring firm admin or higher"""
    if not current_user.can_manage_firm:
        raise AuthorizationError("Firm admin access required")
    return current_user


async def get_current_adviser(current_user: User = Depends(get_current_active_user)) -> User:
    """FastAPI dependency requiring adviser role or higher"""
    if current_user.role not in [UserRoleEnum.ADVISER, UserRoleEnum.FIRM_ADMIN, UserRoleEnum.SUPER_ADMIN]:
        raise AuthorizationError("Adviser access required")
    return current_user


async def get_current_super_admin(current_user: User = Depends(get_current_active_user)) -> User:
    """FastAPI dependency requiring super admin role"""
    if not current_user.is_super_admin:
        raise AuthorizationError("Super admin access required")
    return current_user


# Token response models
class TokenResponse:
    """Token response model"""
    def __init__(self, access_token: str, refresh_token: str, token_type: str = "bearer"):
        self.access_token = access_token
        self.refresh_token = refresh_token
        self.token_type = token_type


class UserContext:
    """User context for template and request processing"""
    def __init__(self, user: User):
        self.user = user
        self.firm = user.firm
        self.permissions = {
            "can_create_clients": user.can_create_clients,
            "can_edit_firm_settings": user.can_edit_firm_settings,
            "can_manage_staff": user.can_manage_staff,
            "can_view_all_clients": user.can_view_all_clients,
            "can_run_reports": user.can_run_reports,
            "can_access_assumptions": user.can_access_assumptions,
        }
    
    def can(self, permission: str) -> bool:
        """Check if user has specific permission"""
        return self.permissions.get(permission, False) or self.user.is_super_admin
    
    def can_access_firm(self, firm_id: int) -> bool:
        """Check if user can access specific firm"""
        return self.user.is_super_admin or self.user.firm_id == firm_id