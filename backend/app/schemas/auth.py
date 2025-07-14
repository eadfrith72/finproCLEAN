"""
Authentication schemas for request/response models
"""
from pydantic import BaseModel, EmailStr, validator, Field
from typing import Optional, Dict, Any, List
from datetime import datetime
from app.models.firm import UserRoleEnum


class LoginRequest(BaseModel):
    """Login request schema"""
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    remember_me: bool = False


class LogoutRequest(BaseModel):
    """Logout request schema"""
    session_token: str


class RefreshTokenRequest(BaseModel):
    """Refresh token request schema"""
    refresh_token: str


class RegisterRequest(BaseModel):
    """Firm registration request schema"""
    # Firm details
    firm_name: str = Field(..., min_length=2, max_length=200)
    trading_name: Optional[str] = Field(None, max_length=200)
    phone: Optional[str] = Field(None, max_length=50)
    afsl_number: Optional[str] = Field(None, max_length=20)
    fsp_number: Optional[str] = Field(None, max_length=20)
    
    # Admin user details
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    
    # Terms and conditions
    accept_terms: bool = Field(..., description="Must accept terms and conditions")
    
    @validator('confirm_password')
    def passwords_match(cls, v, values, **kwargs):
        if 'password' in values and v != values['password']:
            raise ValueError('Passwords do not match')
        return v
    
    @validator('accept_terms')
    def must_accept_terms(cls, v):
        if not v:
            raise ValueError('Must accept terms and conditions')
        return v


class ChangePasswordRequest(BaseModel):
    """Change password request schema"""
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_new_password: str = Field(..., min_length=8, max_length=128)
    
    @validator('confirm_new_password')
    def passwords_match(cls, v, values, **kwargs):
        if 'new_password' in values and v != values['new_password']:
            raise ValueError('New passwords do not match')
        return v


class ForgotPasswordRequest(BaseModel):
    """Forgot password request schema"""
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    """Reset password request schema"""
    token: str
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_new_password: str = Field(..., min_length=8, max_length=128)
    
    @validator('confirm_new_password')
    def passwords_match(cls, v, values, **kwargs):
        if 'new_password' in values and v != values['new_password']:
            raise ValueError('Passwords do not match')
        return v


class UserProfileResponse(BaseModel):
    """User profile response schema"""
    id: int
    email: str
    first_name: str
    last_name: str
    preferred_name: Optional[str] = None
    phone: Optional[str] = None
    mobile: Optional[str] = None
    job_title: Optional[str] = None
    role: UserRoleEnum
    is_active: bool
    is_verified: bool
    last_login: Optional[datetime] = None
    
    # Professional information
    fsp_number: Optional[str] = None
    afsl_representative_number: Optional[str] = None
    qualifications: Optional[str] = None
    specializations: Optional[str] = None
    
    # Permissions
    permissions: Dict[str, bool]
    
    # Settings
    timezone: Optional[str] = None
    language: str = "en"
    theme_preference: str = "light"
    email_notifications: bool = True
    
    # Professional development
    cpd_hours_required: int = 20
    cpd_hours_completed: int = 0
    license_expiry_date: Optional[datetime] = None
    
    class Config:
        from_attributes = True
    
    @classmethod
    def from_user(cls, user):
        """Create UserProfileResponse from User model"""
        return cls(
            id=user.id,
            email=user.email,
            first_name=user.first_name,
            last_name=user.last_name,
            preferred_name=user.preferred_name,
            phone=user.phone,
            mobile=user.mobile,
            job_title=user.job_title,
            role=user.role,
            is_active=user.is_active,
            is_verified=user.is_verified,
            last_login=user.last_login,
            fsp_number=user.fsp_number,
            afsl_representative_number=user.afsl_representative_number,
            qualifications=user.qualifications,
            specializations=user.specializations,
            permissions={
                "can_create_clients": user.can_create_clients,
                "can_edit_firm_settings": user.can_edit_firm_settings,
                "can_manage_staff": user.can_manage_staff,
                "can_view_all_clients": user.can_view_all_clients,
                "can_run_reports": user.can_run_reports,
                "can_access_assumptions": user.can_access_assumptions,
            },
            timezone=user.timezone,
            language=user.language,
            theme_preference=user.theme_preference,
            email_notifications=user.email_notifications,
            cpd_hours_required=user.cpd_hours_required,
            cpd_hours_completed=user.cpd_hours_completed,
            license_expiry_date=user.license_expiry_date,
        )


class FirmInfoResponse(BaseModel):
    """Firm information response schema"""
    id: int
    name: str
    trading_name: Optional[str] = None
    status: str
    features: Dict[str, bool]
    subscription_plan: str = "trial"
    max_clients: int = 50
    max_advisers: int = 3


class LoginResponse(BaseModel):
    """Login response schema"""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: float
    user: UserProfileResponse
    firm: Dict[str, Any]


class RegisterResponse(BaseModel):
    """Registration response schema"""
    message: str
    firm_id: int
    user_id: int
    verification_required: bool = True


class TokenValidationResponse(BaseModel):
    """Token validation response schema"""
    valid: bool
    user_id: Optional[int] = None
    firm_id: Optional[int] = None
    role: Optional[str] = None
    expires_at: Optional[datetime] = None


class SessionResponse(BaseModel):
    """User session response schema"""
    id: int
    created_at: datetime
    expires_at: datetime
    ip_address: Optional[str] = None
    device_type: Optional[str] = None
    browser: Optional[str] = None
    operating_system: Optional[str] = None
    is_current: bool = False


class InvitationRequest(BaseModel):
    """Staff invitation request schema"""
    email: EmailStr
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    role: UserRoleEnum
    message: Optional[str] = Field(None, max_length=500)
    
    # Professional info (required for advisers)
    fsp_number: Optional[str] = Field(None, max_length=20)
    afsl_representative_number: Optional[str] = Field(None, max_length=20)
    
    # Permissions
    can_create_clients: bool = True
    can_edit_firm_settings: bool = False
    can_manage_staff: bool = False
    can_view_reports: bool = True


class InvitationResponse(BaseModel):
    """Staff invitation response schema"""
    id: int
    email: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    role: UserRoleEnum
    token: str
    expires_at: datetime
    is_pending: bool
    invited_by: Dict[str, Any]
    
    class Config:
        from_attributes = True


class AcceptInvitationRequest(BaseModel):
    """Accept invitation request schema"""
    token: str
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    
    @validator('confirm_password')
    def passwords_match(cls, v, values, **kwargs):
        if 'password' in values and v != values['password']:
            raise ValueError('Passwords do not match')
        return v


class AuditLogResponse(BaseModel):
    """Audit log response schema"""
    id: int
    created_at: datetime
    action: str
    resource_type: str
    resource_id: Optional[int] = None
    description: Optional[str] = None
    user_email: Optional[str] = None
    ip_address: Optional[str] = None
    severity: str = "info"
    category: str = "data"
    
    class Config:
        from_attributes = True


class PermissionCheckRequest(BaseModel):
    """Permission check request schema"""
    permission: str
    resource_type: Optional[str] = None
    resource_id: Optional[int] = None


class PermissionCheckResponse(BaseModel):
    """Permission check response schema"""
    allowed: bool
    reason: Optional[str] = None