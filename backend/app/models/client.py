from sqlalchemy import Column, String, Date, ForeignKey, Integer, Boolean, Text, Enum, DateTime
from sqlalchemy.orm import relationship
from .base import BaseModel
from .financial import RiskProfileEnum, EmploymentStatusEnum


class Client(BaseModel):
    __tablename__ = "clients"
    
    # Firm Association (CRITICAL for multi-tenancy)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    
    # User Relationships
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    primary_adviser_id = Column(Integer, ForeignKey("users.id"))
    
    # Personal Information
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    preferred_name = Column(String(100))
    
    # Contact Information
    email = Column(String(255), index=True)  # Remove unique constraint for multi-tenancy
    phone = Column(String(20))
    mobile = Column(String(20))
    
    # Personal Details
    date_of_birth = Column(Date)
    gender = Column(String(20))
    marital_status = Column(String(50))
    
    # Employment and Financial
    employment_status = Column(Enum(EmploymentStatusEnum))
    occupation = Column(String(200))
    employer = Column(String(200))
    annual_income = Column(Integer)  # Gross annual income
    
    # Risk and Investment
    initial_risk_profile = Column(Enum(RiskProfileEnum), default=RiskProfileEnum.BALANCED)
    retired_risk_profile = Column(Enum(RiskProfileEnum), default=RiskProfileEnum.CONSERVATIVE)
    
    # Retirement Planning
    expected_retirement_age = Column(Integer, default=65)
    target_retirement_income = Column(Integer)  # Annual amount needed in retirement
    
    # Financial Goals
    current_net_worth = Column(Integer, default=0)
    monthly_surplus = Column(Integer, default=0)
    
    # Admin
    notes = Column(Text)
    is_active = Column(Boolean, default=True)
    
    # Relationships
    firm = relationship("Firm", back_populates="clients")
    created_by = relationship("User", foreign_keys=[created_by_user_id], back_populates="created_clients")
    primary_adviser = relationship("User", foreign_keys=[primary_adviser_id], back_populates="assigned_clients")
    family_members = relationship("FamilyMember", back_populates="client", cascade="all, delete-orphan")
    addresses = relationship("Address", back_populates="client", cascade="all, delete-orphan")
    income_streams = relationship("IncomeStream", back_populates="client", cascade="all, delete-orphan")
    expense_categories = relationship("ExpenseCategory", back_populates="client", cascade="all, delete-orphan")
    kiwisaver_accounts = relationship("KiwiSaverAccount", back_populates="client", cascade="all, delete-orphan")
    recurring_expenses = relationship("RecurringExpense", back_populates="client", cascade="all, delete-orphan")
    financial_goals = relationship("FinancialGoal", back_populates="client", cascade="all, delete-orphan")
    retirement_projections = relationship("RetirementProjection", back_populates="client", cascade="all, delete-orphan")
    risk_assessments = relationship("ClientRiskAssessment", back_populates="client", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="client", cascade="all, delete-orphan")
    lump_sums = relationship("LumpSum", back_populates="client", cascade="all, delete-orphan")
    mortgages = relationship("Mortgage", back_populates="client", cascade="all, delete-orphan")
    
    @property
    def full_name(self):
        """Return full name"""
        return f"{self.first_name} {self.last_name}"
    
    @property
    def display_name(self):
        """Return preferred name or first name"""
        return self.preferred_name or self.first_name
    
    def get_age(self):
        """Calculate current age based on date of birth"""
        if not self.date_of_birth:
            return None
        from datetime import date
        today = date.today()
        return today.year - self.date_of_birth.year - ((today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day))


class FamilyMember(BaseModel):
    __tablename__ = "family_members"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    
    # Personal Information
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    preferred_name = Column(String(100))
    date_of_birth = Column(Date)
    gender = Column(String(20))
    
    # Relationship Information
    relationship_type = Column(String(50), nullable=False)  # spouse, partner, child, dependent, parent, other
    is_dependent = Column(Boolean, default=False)
    is_financially_dependent = Column(Boolean, default=False)
    
    # Employment and Income
    employment_status = Column(Enum(EmploymentStatusEnum))
    occupation = Column(String(200))
    employer = Column(String(200))
    # annual_income removed - use income_streams instead for comprehensive income tracking
    
    # Investment and Risk
    initial_risk_profile = Column(Enum(RiskProfileEnum), default=RiskProfileEnum.BALANCED)
    
    # Retirement Planning (for adults)
    expected_retirement_age = Column(Integer, default=65)
    already_retired = Column(Boolean, default=False)
    
    # KiwiSaver Details
    kiwisaver_member = Column(Boolean, default=False)
    kiwisaver_contribution_rate = Column(Integer, default=3)  # Percentage
    
    # Contact Information (for adults)
    email = Column(String(255))
    phone = Column(String(20))
    
    # Admin
    notes = Column(Text)
    is_active = Column(Boolean, default=True)
    
    # Relationships
    client = relationship("Client", back_populates="family_members")
    addresses = relationship("Address", back_populates="family_member", cascade="all, delete-orphan")
    income_streams = relationship("IncomeStream", back_populates="family_member")
    kiwisaver_accounts = relationship("KiwiSaverAccount", back_populates="family_member", cascade="all, delete-orphan")
    risk_assessments = relationship("ClientRiskAssessment", back_populates="family_member", cascade="all, delete-orphan")
    
    def get_age(self):
        """Calculate current age based on date of birth"""
        if not self.date_of_birth:
            return None
        from datetime import date
        today = date.today()
        return today.year - self.date_of_birth.year - ((today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day))
    
    @property
    def full_name(self):
        """Return full name"""
        return f"{self.first_name} {self.last_name}"
    
    @property
    def display_name(self):
        """Return preferred name or first name"""
        return self.preferred_name or self.first_name