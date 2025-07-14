"""
User models with firm association and role-based permissions
"""
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from .base import BaseModel
from app.models.firm import UserRoleEnum
from datetime import datetime
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class User(BaseModel):
    """
    User model with firm association and role-based permissions
    """
    __tablename__ = "users"
    
    # Basic Information
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    preferred_name = Column(String(100))
    
    # Contact Information
    phone = Column(String(50))
    mobile = Column(String(50))
    job_title = Column(String(200))
    
    # Firm Association
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    role = Column(SQLEnum(UserRoleEnum), nullable=False, default=UserRoleEnum.ASSISTANT)
    
    # Authentication & Status
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    last_login = Column(DateTime)
    password_reset_token = Column(String(255))
    password_reset_expires = Column(DateTime)
    email_verification_token = Column(String(255))
    
    # Professional Information (for advisers)
    fsp_number = Column(String(20))  # Financial Service Provider number
    afsl_representative_number = Column(String(20))  # AFSL representative number
    qualifications = Column(Text)
    specializations = Column(Text)  # JSON array of specialization areas
    
    # Permissions
    can_create_clients = Column(Boolean, default=True)
    can_edit_firm_settings = Column(Boolean, default=False)
    can_manage_staff = Column(Boolean, default=False)
    can_view_all_clients = Column(Boolean, default=False)
    can_run_reports = Column(Boolean, default=True)
    can_access_assumptions = Column(Boolean, default=False)
    
    # Settings
    timezone = Column(String(50))
    language = Column(String(10), default="en")
    theme_preference = Column(String(20), default="light")
    email_notifications = Column(Boolean, default=True)
    
    # Professional Development
    cpd_hours_required = Column(Integer, default=20)  # Annual CPD hours
    cpd_hours_completed = Column(Integer, default=0)
    license_expiry_date = Column(DateTime)
    
    # Relationships
    firm = relationship("Firm", back_populates="users")
    addresses = relationship("Address", back_populates="user", cascade="all, delete-orphan")
    created_clients = relationship("Client", foreign_keys="Client.created_by_user_id", back_populates="created_by")
    assigned_clients = relationship("Client", foreign_keys="Client.primary_adviser_id", back_populates="primary_adviser")
    user_sessions = relationship("UserSession", back_populates="user", cascade="all, delete-orphan")
    
    # Risk Assessment Relationships
    created_questionnaires = relationship("RiskQuestionnaire", foreign_keys="RiskQuestionnaire.created_by_user_id", back_populates="created_by")
    updated_questionnaires = relationship("RiskQuestionnaire", foreign_keys="RiskQuestionnaire.updated_by_user_id", back_populates="updated_by")
    conducted_assessments = relationship("ClientRiskAssessment", foreign_keys="ClientRiskAssessment.conducted_by_user_id", back_populates="conducted_by")
    reviewed_assessments = relationship("ClientRiskAssessment", foreign_keys="ClientRiskAssessment.reviewed_by_user_id", back_populates="reviewed_by")
    created_risk_profiles = relationship("RiskProfile", foreign_keys="RiskProfile.created_by_user_id", back_populates="created_by")
    
    # Document management relationships
    documents_created = relationship("Document", foreign_keys="Document.adviser_id", back_populates="adviser")
    
    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.email})"
    
    @property
    def full_name(self):
        """Return full name"""
        return f"{self.first_name} {self.last_name}"
    
    @property
    def display_name(self):
        """Return preferred name or first name"""
        return self.preferred_name or self.first_name
    
    @property
    def is_super_admin(self):
        """Check if user is a super admin"""
        return self.role == UserRoleEnum.SUPER_ADMIN
    
    @property
    def is_firm_admin(self):
        """Check if user is a firm admin"""
        return self.role == UserRoleEnum.FIRM_ADMIN
    
    @property
    def is_adviser(self):
        """Check if user is an adviser"""
        return self.role == UserRoleEnum.ADVISER
    
    @property
    def is_staff(self):
        """Check if user is firm staff (not client)"""
        return self.role != UserRoleEnum.CLIENT
    
    @property
    def can_manage_firm(self):
        """Check if user can manage firm settings"""
        # Allow advisers to manage firm settings as they are trusted users
        return self.role in [UserRoleEnum.SUPER_ADMIN, UserRoleEnum.FIRM_ADMIN, UserRoleEnum.ADVISER] or self.can_edit_firm_settings
    
    @property
    def requires_fsp(self):
        """Check if user role requires FSP registration"""
        return self.role == UserRoleEnum.ADVISER
    
    @property
    def is_licensed(self):
        """Check if adviser has valid licensing"""
        if not self.requires_fsp:
            return True
        return bool(self.fsp_number or self.afsl_representative_number)
    
    def verify_password(self, password: str) -> bool:
        """Verify user password"""
        return pwd_context.verify(password, self.password_hash)
    
    def set_password(self, password: str):
        """Set user password hash"""
        self.password_hash = pwd_context.hash(password)
    
    def update_last_login(self):
        """Update last login timestamp"""
        self.last_login = datetime.utcnow()
    
    def can_access_client(self, client_id: int) -> bool:
        """Check if user can access specific client"""
        if self.can_view_all_clients or self.is_firm_admin or self.is_super_admin:
            return True
        
        # Check if user is assigned to this client
        from app.models.client import Client
        client = Client.query.filter_by(id=client_id, firm_id=self.firm_id).first()
        if client:
            return (client.primary_adviser_id == self.id or 
                   client.created_by_user_id == self.id)
        
        return False


class UserSession(BaseModel):
    """
    User session tracking for security and audit purposes
    """
    __tablename__ = "user_sessions"
    
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    
    # Session Information
    session_token = Column(String(255), unique=True, nullable=False, index=True)
    refresh_token = Column(String(255), unique=True, index=True)
    expires_at = Column(DateTime, nullable=False)
    
    # Client Information
    ip_address = Column(String(45))  # IPv6 compatible
    user_agent = Column(Text)
    device_type = Column(String(50))  # mobile, desktop, tablet
    browser = Column(String(100))
    operating_system = Column(String(100))
    
    # Session Status
    is_active = Column(Boolean, default=True)
    logged_out_at = Column(DateTime)
    
    # Security
    login_method = Column(String(50), default="password")  # password, sso, api_key
    two_factor_verified = Column(Boolean, default=False)
    
    # Relationships
    user = relationship("User", back_populates="user_sessions")
    
    @property
    def is_expired(self):
        """Check if session has expired"""
        return datetime.utcnow() > self.expires_at
    
    @property
    def is_valid(self):
        """Check if session is valid and active"""
        return self.is_active and not self.is_expired and not self.logged_out_at
    
    def logout(self):
        """Mark session as logged out"""
        self.is_active = False
        self.logged_out_at = datetime.utcnow()


class UserPreferences(BaseModel):
    """
    User-specific preferences and settings
    """
    __tablename__ = "user_preferences"
    
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, unique=True)
    
    # Dashboard Preferences
    default_dashboard = Column(String(50), default="clients")
    dashboard_layout = Column(Text)  # JSON layout configuration
    quick_actions = Column(Text)     # JSON array of preferred quick actions
    
    # Report Preferences
    default_report_format = Column(String(20), default="pdf")
    include_disclaimers = Column(Boolean, default=True)
    auto_save_reports = Column(Boolean, default=True)
    
    # Notification Preferences
    email_new_client = Column(Boolean, default=True)
    email_report_ready = Column(Boolean, default=True)
    email_system_updates = Column(Boolean, default=True)
    email_marketing = Column(Boolean, default=False)
    
    # Client Management Preferences
    default_client_view = Column(String(50), default="list")
    auto_assign_to_self = Column(Boolean, default=True)
    show_inactive_clients = Column(Boolean, default=False)
    
    # Planning Preferences
    default_retirement_age = Column(Integer)  # Override firm default if set
    default_risk_profile = Column(String(50))
    preferred_calculation_method = Column(String(50), default="conservative")
    
    # Relationships
    user = relationship("User", foreign_keys=[user_id])


class AuditLog(BaseModel):
    """
    Audit logging for compliance and security
    """
    __tablename__ = "audit_logs"
    
    user_id = Column(Integer, ForeignKey("users.id"), index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    
    # Action Information
    action = Column(String(100), nullable=False, index=True)  # create, update, delete, view, login
    resource_type = Column(String(50), nullable=False)       # client, user, firm, report
    resource_id = Column(Integer)                            # ID of affected resource
    
    # Details
    description = Column(Text)
    changes = Column(Text)      # JSON of what changed
    ip_address = Column(String(45))
    user_agent = Column(Text)
    
    # Context
    session_id = Column(String(255))
    request_id = Column(String(255))
    
    # Classification
    severity = Column(String(20), default="info")  # info, warning, error, critical
    category = Column(String(50))                   # security, compliance, data, system
    
    # Relationships
    user = relationship("User", foreign_keys=[user_id])
    firm = relationship("Firm", foreign_keys=[firm_id])
    
    @classmethod
    def log_action(cls, user, action, resource_type, resource_id=None, 
                  description=None, changes=None, severity="info", category="data"):
        """Convenience method to create audit log entries"""
        log_entry = cls(
            user_id=user.id if user else None,
            firm_id=user.firm_id if user else None,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            description=description,
            changes=changes,
            severity=severity,
            category=category
        )
        return log_entry