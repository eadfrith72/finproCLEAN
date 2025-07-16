"""
Firm models for multi-tenant architecture
"""
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, Enum as SQLEnum, Float, JSON
from sqlalchemy.orm import relationship
from .base import BaseModel
import enum
from datetime import datetime


class UserRoleEnum(enum.Enum):
    """User roles within a firm"""
    SUPER_ADMIN = "super_admin"  # System-wide admin (FinPRO staff)
    FIRM_ADMIN = "firm_admin"    # Firm owner/administrator
    ADVISER = "adviser"          # Licensed financial adviser
    ASSISTANT = "assistant"      # Support staff
    CLIENT = "client"            # Client portal access


class FirmStatusEnum(enum.Enum):
    """Firm account status"""
    ACTIVE = "active"
    SUSPENDED = "suspended"
    TRIAL = "trial"
    INACTIVE = "inactive"


class Firm(BaseModel):
    """
    Central firm/tenant entity for multi-tenant architecture
    Each firm represents a financial advisory business
    """
    __tablename__ = "firms"
    
    # Basic Information
    name = Column(String(200), nullable=False, index=True)
    trading_name = Column(String(200))  # DBA name if different
    abn = Column(String(20))  # Australian Business Number
    acn = Column(String(20))  # Australian Company Number
    
    # Contact Information
    email = Column(String(255), nullable=False, index=True)
    phone = Column(String(50))
    website = Column(String(255))
    
    # Compliance & Licensing
    afsl_number = Column(String(20))  # Australian Financial Services License
    fsp_number = Column(String(20))   # Financial Service Provider (NZ)
    license_holder_name = Column(String(200))
    
    # Business Details
    description = Column(Text)
    established_date = Column(DateTime)
    
    # System Settings
    status = Column(SQLEnum(FirmStatusEnum), default=FirmStatusEnum.TRIAL, nullable=False)
    timezone = Column(String(50), default="Pacific/Auckland")
    currency = Column(String(3), default="NZD")
    date_format = Column(String(20), default="DD/MM/YYYY")
    
    # Subscription & Billing
    subscription_plan = Column(String(50), default="trial")
    billing_email = Column(String(255))
    max_clients = Column(Integer, default=50)
    max_advisers = Column(Integer, default=3)
    
    # Feature Flags
    kiwisaver_enabled = Column(Boolean, default=True)
    retirement_planning_enabled = Column(Boolean, default=True)
    investment_tracking_enabled = Column(Boolean, default=True)
    client_portal_enabled = Column(Boolean, default=False)
    # TODO: Add these columns to database
    # insurance_planning_enabled = Column(Boolean, default=False)
    # estate_planning_enabled = Column(Boolean, default=False)
    
    # Additional settings - TODO: Add these columns to database
    # max_storage_mb = Column(Integer, default=1000)  # 1GB default
    # trial_expires_at = Column(DateTime)
    
    # Relationships
    users = relationship("User", back_populates="firm", cascade="all, delete-orphan")
    clients = relationship("Client", back_populates="firm", cascade="all, delete-orphan")
    addresses = relationship("Address", back_populates="firm", cascade="all, delete-orphan")
    firm_settings = relationship("FirmSettings", back_populates="firm", uselist=False, cascade="all, delete-orphan")
    
    # Tax and financial relationships
    personal_tax_rates = relationship("PersonalTaxRate", back_populates="firm", cascade="all, delete-orphan")
    corporate_tax_rates = relationship("CorporateTaxRate", back_populates="firm", cascade="all, delete-orphan")
    tax_settings = relationship("FirmTaxSettings", back_populates="firm", uselist=False, cascade="all, delete-orphan")
    investment_tax_regimes = relationship("InvestmentTaxRegime", back_populates="firm", cascade="all, delete-orphan")
    fee_structures = relationship("FeeStructure", back_populates="firm", cascade="all, delete-orphan")
    commission_rates = relationship("CommissionRate", back_populates="firm", cascade="all, delete-orphan")
    hourly_rates = relationship("HourlyRate", back_populates="firm", cascade="all, delete-orphan")
    
    # Investment relationships
    asset_classes = relationship("AssetClass", back_populates="firm", cascade="all, delete-orphan")
    approved_investments = relationship("ApprovedInvestment", back_populates="firm", cascade="all, delete-orphan")
    model_portfolios = relationship("ModelPortfolio", back_populates="firm", cascade="all, delete-orphan")
    
    # Other relationships
    education_costs = relationship("EducationCost", back_populates="firm", cascade="all, delete-orphan")
    insurance_assumptions = relationship("InsuranceAssumption", back_populates="firm", cascade="all, delete-orphan")
    insurance_providers = relationship("InsuranceProvider", back_populates="firm", cascade="all, delete-orphan")
    nz_superannuation = relationship("NZSuperannuation", back_populates="firm", cascade="all, delete-orphan")
    government_benefits = relationship("GovernmentBenefit", back_populates="firm", cascade="all, delete-orphan")
    properties = relationship("Property", back_populates="firm", cascade="all, delete-orphan")
    invitations = relationship("FirmInvitation", back_populates="firm", cascade="all, delete-orphan")
    risk_profiles = relationship("RiskProfile", back_populates="firm", cascade="all, delete-orphan")
    kiwisaver_providers = relationship("KiwiSaverProvider", back_populates="firm", cascade="all, delete-orphan")
    risk_questionnaires = relationship("RiskQuestionnaire", back_populates="firm", cascade="all, delete-orphan")
    
    # New relationships for firm assumptions
    personal_tax_rates = relationship("PersonalTaxRate", back_populates="firm", cascade="all, delete-orphan")
    corporate_tax_rates = relationship("CorporateTaxRate", back_populates="firm", cascade="all, delete-orphan")
    fee_structures = relationship("FeeStructure", back_populates="firm", cascade="all, delete-orphan")
    commission_rates = relationship("CommissionRate", back_populates="firm", cascade="all, delete-orphan")
    portfolio_administration = relationship("PortfolioAdministration", back_populates="firm", cascade="all, delete-orphan")
    hourly_rates = relationship("HourlyRate", back_populates="firm", cascade="all, delete-orphan")
    asset_classes = relationship("AssetClass", back_populates="firm", cascade="all, delete-orphan")
    approved_investments = relationship("ApprovedInvestment", back_populates="firm", cascade="all, delete-orphan")
    model_portfolios = relationship("ModelPortfolio", back_populates="firm", cascade="all, delete-orphan")
    
    # Document management relationships
    document_templates = relationship("DocumentTemplate", back_populates="firm", cascade="all, delete-orphan")
    
    # Expense management relationships
    expense_groups = relationship("ExpenseGroup", back_populates="firm", cascade="all, delete-orphan")
    
    def __str__(self):
        return self.name
    
    @property
    def display_name(self):
        """Return trading name if available, otherwise firm name"""
        return self.trading_name or self.name
    
    @property
    def is_active(self):
        """Check if firm is in active status (includes trial accounts)"""
        return self.status in [FirmStatusEnum.ACTIVE, FirmStatusEnum.TRIAL]
    
    @property
    def is_trial(self):
        """Check if firm is in trial period"""
        return self.status == FirmStatusEnum.TRIAL
    
    def get_primary_address(self):
        """Get the primary business address"""
        return next((addr for addr in self.addresses if addr.is_primary), None)


class FirmSettings(BaseModel):
    """
    Configurable firm-level preferences and defaults
    """
    __tablename__ = "firm_settings"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, unique=True)
    
    # Display & Branding
    logo_url = Column(String(500))
    primary_color = Column(String(7), default="#3b82f6")  # Hex color
    secondary_color = Column(String(7), default="#10b981")
    custom_css = Column(Text)
    
    # Regional Settings
    default_currency = Column(String(3), default="NZD")
    default_timezone = Column(String(50), default="Pacific/Auckland")
    date_format = Column(String(20), default="DD/MM/YYYY")
    number_format = Column(String(20), default="1,234.56")
    
    # Business Hours
    business_hours_start = Column(String(5), default="09:00")
    business_hours_end = Column(String(5), default="17:00")
    business_days = Column(Text)  # JSON array of business days
    
    # Default Client Settings
    default_retirement_age = Column(Integer, default=65)
    default_life_expectancy = Column(Integer, default=85)
    default_life_expectancy_male = Column(Integer, default=84)
    default_life_expectancy_female = Column(Integer, default=86)
    default_inflation_rate = Column(Integer, default=250)  # 2.5% stored as basis points
    default_investment_timeframe = Column(Integer, default=10)  # years
    
    # Health & Lifestyle Impact on Life Expectancy
    life_expectancy_smoker_reduction = Column(Integer, default=5)  # Years reduction
    life_expectancy_poor_health_reduction = Column(Integer, default=10)  # Years reduction
    life_expectancy_excellent_health_increase = Column(Integer, default=5)  # Years increase
    
    # KiwiSaver Defaults
    default_kiwisaver_contribution_rate = Column(Integer, default=300)  # 3% as basis points
    default_employer_contribution_rate = Column(Integer, default=300)   # 3% as basis points
    default_kiwisaver_maturity_age = Column(Integer, default=65)
    default_kiwisaver_fees = Column(Integer, default=95)  # 0.95% as basis points
    
    # KiwiSaver Advanced Settings
    kiwisaver_max_workplace_contribution_rate = Column(Integer, default=1000)  # 10% as basis points
    kiwisaver_tax_credit_amount = Column(Float, default=521.43)  # Annual government contribution
    kiwisaver_tax_credit_rate = Column(Integer, default=50)  # 50% match rate as basis points
    kiwisaver_tax_credit_max = Column(Float, default=1042.86)  # Maximum member contribution for credit
    kiwisaver_minimum_contribution_amount = Column(Float, default=1042.86)  # Minimum annual contribution
    kiwisaver_age_eligibility = Column(Integer, default=18)  # Minimum age to join
    kiwisaver_age_subsidies_end = Column(Integer, default=65)  # Age when government contributions stop
    kiwisaver_expected_age_entitlement = Column(Integer, default=65)  # Expected withdrawal age
    
    # Planning Assumptions
    default_discount_rate = Column(Integer, default=600)  # 6% as basis points
    conservative_return_rate = Column(Integer, default=400)  # 4% as basis points
    balanced_return_rate = Column(Integer, default=600)  # 6% as basis points
    growth_return_rate = Column(Integer, default=800)  # 8% as basis points
    
    # Insurance Assumptions
    insurance_premium_increase_rate = Column(Integer, default=500)  # 5% annual increase as basis points
    life_insurance_loading_smoker = Column(Integer, default=5000)  # 50% loading as basis points
    disability_insurance_loading_manual = Column(Integer, default=2500)  # 25% loading for manual workers
    trauma_insurance_loading_family_history = Column(Integer, default=2000)  # 20% loading
    
    # Client Management
    client_review_frequency_months = Column(Integer, default=12)
    document_retention_years = Column(Integer, default=7)
    
    # Communication Preferences
    email_notifications_enabled = Column(Boolean, default=True)
    sms_notifications_enabled = Column(Boolean, default=False)
    client_portal_notifications = Column(Boolean, default=True)
    client_portal_welcome_message = Column(Text)
    report_footer_text = Column(Text)
    
    # Compliance Requirements
    fact_find_required = Column(Boolean, default=True)
    risk_profile_required = Column(Boolean, default=True)
    soa_required = Column(Boolean, default=True)
    annual_review_required = Column(Boolean, default=True)
    
    # Regional Settings
    gst_rate = Column(Integer, default=1500)  # 15% as basis points
    financial_year_end = Column(String(5), default="31/03")  # DD/MM format
    
    # Privacy & Compliance
    data_retention_years = Column(Integer, default=7)
    privacy_policy_url = Column(String(500))
    terms_of_service_url = Column(String(500))
    
    # Compliance Texts and Disclosures
    risk_disclosure_statement = Column(Text)  # Standard risk disclosure text
    fee_disclosure_statement = Column(Text)  # Fee disclosure text
    conflict_of_interest_policy = Column(Text)  # COI policy text
    complaints_procedure = Column(Text)  # How to make complaints
    disclaimer_text = Column(Text)  # General disclaimer for reports
    
    # Referral Sources
    referral_sources = Column(JSON)  # ["Existing Client", "Professional Referral", "Website", etc.]
    
    # Relationships
    firm = relationship("Firm", back_populates="firm_settings")


class FirmInvitation(BaseModel):
    """
    Staff invitation system for firms
    """
    __tablename__ = "firm_invitations"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Invitation Details
    email = Column(String(255), nullable=False, index=True)
    role = Column(SQLEnum(UserRoleEnum), nullable=False)
    invited_by_user_id = Column(Integer, ForeignKey("users.id"))
    
    # Personal Information (pre-filled for invitation)
    first_name = Column(String(100))
    last_name = Column(String(100))
    message = Column(Text)
    
    # Professional Information (for advisers)
    fsp_number = Column(String(20))
    afsl_representative_number = Column(String(20))
    
    # Invitation Status
    token = Column(String(255), nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=False)
    accepted_at = Column(DateTime)
    declined_at = Column(DateTime)
    
    # Permissions (for advisers)
    can_create_clients = Column(Boolean, default=True)
    can_edit_firm_settings = Column(Boolean, default=False)
    can_manage_staff = Column(Boolean, default=False)
    can_view_reports = Column(Boolean, default=True)
    
    # Relationships
    firm = relationship("Firm", back_populates="invitations")
    invited_by = relationship("User", foreign_keys=[invited_by_user_id])
    
    @property
    def is_expired(self):
        """Check if invitation has expired"""
        return datetime.utcnow() > self.expires_at
    
    @property
    def is_pending(self):
        """Check if invitation is still pending"""
        return not self.accepted_at and not self.declined_at and not self.is_expired
    
    @property
    def full_name(self):
        """Get full name if provided"""
        if self.first_name and self.last_name:
            return f"{self.first_name} {self.last_name}"
        return self.email


class KiwiSaverProvider(BaseModel):
    """
    Firm-specific KiwiSaver provider configuration
    """
    __tablename__ = "kiwisaver_providers"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Provider Details
    name = Column(String(200), nullable=False)
    code = Column(String(20))  # Internal provider code
    website = Column(String(255))
    phone = Column(String(50))
    
    # Fund Options
    conservative_fund_name = Column(String(200))
    balanced_fund_name = Column(String(200))
    growth_fund_name = Column(String(200))
    aggressive_fund_name = Column(String(200))
    
    # Commission & Fees
    commission_rate = Column(Integer, default=0)  # Basis points
    annual_fee = Column(Integer, default=0)       # Dollars
    performance_fee_rate = Column(Integer, default=0)  # Basis points
    
    # Settings
    is_default = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    recommended = Column(Boolean, default=False)
    
    # Relationships
    firm = relationship("Firm", back_populates="kiwisaver_providers")
    kiwisaver_accounts = relationship("KiwiSaverAccount", back_populates="provider")
    
    def __str__(self):
        return self.name