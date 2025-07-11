"""
Authentication API endpoints
Handles login, logout, registration, and token management
"""
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr, validator
from typing import Optional
from datetime import datetime

from app.core.database import get_db
from app.core.auth import auth_service, get_current_user, AuthenticationError, AuthorizationError
from app.models import User, Firm, FirmInvitation, UserSession, AuditLog
from app.models.firm import UserRoleEnum, FirmStatusEnum
from app.schemas.auth import (
    LoginRequest, LoginResponse, RegisterRequest, RegisterResponse,
    ChangePasswordRequest, ForgotPasswordRequest, ResetPasswordRequest,
    UserProfileResponse, RefreshTokenRequest, LogoutRequest
)

router = APIRouter()


@router.post("/login", response_model=LoginResponse)
async def login(
    request: Request,
    login_data: LoginRequest,
    db: Session = Depends(get_db)
):
    """
    Authenticate user and return JWT tokens with firm context
    """
    try:
        print(f"Login attempt for: {login_data.email}")
        # Authenticate user
        user = auth_service.authenticate_user(
            email=login_data.email,
            password=login_data.password,
            db=db
        )
        print(f"Auth result: {user}")
        
        if not user:
            raise AuthenticationError("Invalid email or password")
        
        print(f"Creating session for user: {user.id}")
        # Create user session
        session = auth_service.create_user_session(user, request, db)
        print(f"Session created: {session}")
        
        # Generate JWT tokens
        access_token = auth_service.create_access_token(user, session.session_token)
        
        return LoginResponse(
            access_token=access_token,
            refresh_token=session.refresh_token,
            token_type="bearer",
            expires_in=auth_service.access_token_expire.total_seconds(),
            user=UserProfileResponse.from_user(user),
            firm={
                "id": user.firm.id,
                "name": user.firm.name,
                "trading_name": user.firm.trading_name,
                "status": user.firm.status.value,
                "features": {
                    "kiwisaver_enabled": user.firm.kiwisaver_enabled,
                    "retirement_planning_enabled": user.firm.retirement_planning_enabled,
                    "investment_tracking_enabled": user.firm.investment_tracking_enabled,
                    "client_portal_enabled": user.firm.client_portal_enabled,
                }
            }
        )
        
    except AuthenticationError:
        # Log failed login attempt
        audit_log = AuditLog(
            user_id=None,
            firm_id=None,
            action="login_failed",
            resource_type="user",
            description=f"Failed login attempt for {login_data.email}",
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent", ""),
            severity="warning",
            category="security"
        )
        db.add(audit_log)
        db.commit()
        raise
    except Exception as e:
        print(f"Login error: {type(e).__name__}: {str(e)}")
        import traceback
        traceback.print_exc()
        raise


@router.post("/logout")
async def logout(
    logout_data: LogoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Logout user and invalidate session
    """
    success = auth_service.logout_session(logout_data.session_token, db)
    
    if success:
        return {"message": "Successfully logged out"}
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid session token"
        )


@router.post("/refresh", response_model=LoginResponse)
async def refresh_token(
    request: Request,
    refresh_data: RefreshTokenRequest,
    db: Session = Depends(get_db)
):
    """
    Refresh access token using refresh token
    """
    # Find session by refresh token
    session = db.query(UserSession).filter(
        UserSession.refresh_token == refresh_data.refresh_token,
        UserSession.is_active == True
    ).first()
    
    if not session or not session.is_valid:
        raise AuthenticationError("Invalid or expired refresh token")
    
    # Get user
    user = db.query(User).filter(User.id == session.user_id).first()
    if not user or not user.is_active:
        raise AuthenticationError("User not found or inactive")
    
    # Generate new tokens
    new_refresh_token = auth_service.create_refresh_token()
    session.refresh_token = new_refresh_token
    session.expires_at = datetime.utcnow() + auth_service.access_token_expire
    db.commit()
    
    access_token = auth_service.create_access_token(user, session.session_token)
    
    return LoginResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        token_type="bearer",
        expires_in=auth_service.access_token_expire.total_seconds(),
        user=UserProfileResponse.from_user(user),
        firm={
            "id": user.firm.id,
            "name": user.firm.name,
            "trading_name": user.firm.trading_name,
            "status": user.firm.status.value,
        }
    )


@router.post("/register", response_model=RegisterResponse)
async def register_firm(
    request: Request,
    register_data: RegisterRequest,
    db: Session = Depends(get_db)
):
    """
    Register new firm and admin user
    """
    # Check if email already exists
    existing_user = db.query(User).filter(User.email == register_data.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Check if firm name already exists
    existing_firm = db.query(Firm).filter(Firm.name == register_data.firm_name).first()
    if existing_firm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Firm name already exists"
        )
    
    try:
        # Create firm
        firm = Firm(
            name=register_data.firm_name,
            trading_name=register_data.trading_name,
            email=register_data.email,
            phone=register_data.phone,
            status=FirmStatusEnum.TRIAL,
            afsl_number=register_data.afsl_number,
            fsp_number=register_data.fsp_number
        )
        db.add(firm)
        db.flush()  # Get firm ID
        
        # Create admin user
        admin_user = User(
            email=register_data.email,
            password_hash=auth_service.hash_password(register_data.password),
            first_name=register_data.first_name,
            last_name=register_data.last_name,
            firm_id=firm.id,
            role=UserRoleEnum.FIRM_ADMIN,
            is_active=True,
            is_verified=False,  # Email verification required
            can_create_clients=True,
            can_edit_firm_settings=True,
            can_manage_staff=True,
            can_view_all_clients=True,
            can_run_reports=True,
            can_access_assumptions=True
        )
        db.add(admin_user)
        db.commit()
        
        # Log the registration
        audit_log = AuditLog.log_action(
            user=admin_user,
            action="register",
            resource_type="firm",
            resource_id=firm.id,
            description=f"New firm registered: {firm.name}",
            severity="info",
            category="system"
        )
        audit_log.ip_address = request.client.host if request.client else None
        audit_log.user_agent = request.headers.get("user-agent", "")
        db.add(audit_log)
        db.commit()
        
        return RegisterResponse(
            message="Firm registered successfully",
            firm_id=firm.id,
            user_id=admin_user.id,
            verification_required=True
        )
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Registration failed"
        )


@router.post("/accept-invitation", response_model=RegisterResponse)
async def accept_invitation(
    request: Request,
    token: str,
    password: str,
    db: Session = Depends(get_db)
):
    """
    Accept firm invitation and create user account
    """
    # Find invitation
    invitation = db.query(FirmInvitation).filter(
        FirmInvitation.token == token,
        FirmInvitation.is_pending == True
    ).first()
    
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired invitation"
        )
    
    # Check if user already exists
    existing_user = db.query(User).filter(User.email == invitation.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User already exists"
        )
    
    try:
        # Create user
        user = User(
            email=invitation.email,
            password_hash=auth_service.hash_password(password),
            first_name=invitation.first_name or "",
            last_name=invitation.last_name or "",
            firm_id=invitation.firm_id,
            role=invitation.role,
            is_active=True,
            is_verified=True,
            can_create_clients=invitation.can_create_clients,
            can_edit_firm_settings=invitation.can_edit_firm_settings,
            can_manage_staff=invitation.can_manage_staff,
            can_view_all_clients=invitation.role in [UserRoleEnum.FIRM_ADMIN, UserRoleEnum.SUPER_ADMIN],
            can_run_reports=invitation.can_view_reports,
            can_access_assumptions=invitation.role in [UserRoleEnum.FIRM_ADMIN, UserRoleEnum.ADVISER]
        )
        db.add(user)
        
        # Mark invitation as accepted
        invitation.accepted_at = datetime.utcnow()
        
        db.commit()
        
        # Log the acceptance
        audit_log = AuditLog.log_action(
            user=user,
            action="invitation_accepted",
            resource_type="user",
            resource_id=user.id,
            description=f"User accepted invitation to join firm",
            severity="info",
            category="system"
        )
        db.add(audit_log)
        db.commit()
        
        return RegisterResponse(
            message="Invitation accepted successfully",
            firm_id=user.firm_id,
            user_id=user.id,
            verification_required=False
        )
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to accept invitation"
        )


@router.post("/change-password")
async def change_password(
    password_data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Change user password
    """
    # Verify current password
    if not auth_service.verify_password(password_data.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect"
        )
    
    # Update password
    current_user.password_hash = auth_service.hash_password(password_data.new_password)
    
    # Invalidate all existing sessions (force re-login)
    db.query(UserSession).filter(
        UserSession.user_id == current_user.id,
        UserSession.is_active == True
    ).update({"is_active": False})
    
    db.commit()
    
    # Log password change
    audit_log = AuditLog.log_action(
        user=current_user,
        action="password_changed",
        resource_type="user",
        resource_id=current_user.id,
        description="User changed password",
        severity="info",
        category="security"
    )
    db.add(audit_log)
    db.commit()
    
    return {"message": "Password changed successfully. Please log in again."}


@router.get("/me", response_model=UserProfileResponse)
async def get_current_user_profile(
    current_user: User = Depends(get_current_user)
):
    """
    Get current user profile
    """
    return UserProfileResponse.from_user(current_user)


@router.get("/sessions")
async def get_user_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get user's active sessions
    """
    sessions = db.query(UserSession).filter(
        UserSession.user_id == current_user.id,
        UserSession.is_active == True
    ).order_by(UserSession.created_at.desc()).all()
    
    return [
        {
            "id": session.id,
            "created_at": session.created_at,
            "expires_at": session.expires_at,
            "ip_address": session.ip_address,
            "device_type": session.device_type,
            "browser": session.browser,
            "operating_system": session.operating_system,
            "is_current": True  # Could be enhanced to detect current session
        }
        for session in sessions
    ]


@router.delete("/sessions/{session_id}")
async def revoke_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Revoke a specific user session
    """
    session = db.query(UserSession).filter(
        UserSession.id == session_id,
        UserSession.user_id == current_user.id,
        UserSession.is_active == True
    ).first()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found"
        )
    
    session.logout()
    db.commit()
    
    return {"message": "Session revoked successfully"}