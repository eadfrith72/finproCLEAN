from sqlalchemy import Column, String, Integer, Float, ForeignKey, Date, Enum, JSON, Boolean, Text
from sqlalchemy.orm import relationship
from enum import Enum as PyEnum
from .base import BaseModel


class FrequencyEnum(PyEnum):
    WEEKLY = "weekly"
    FORTNIGHTLY = "fortnightly"
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"
    ANNUALLY = "annually"


class IncomeTypeEnum(PyEnum):
    EMPLOYMENT = "employment"
    INVESTMENT = "investment"
    PENSION = "pension"
    BUSINESS = "business"
    OTHER = "other"


class ExpenseTypeEnum(PyEnum):
    LIVING = "living"
    ACCOMMODATION = "accommodation"
    DISCRETIONARY = "discretionary"
    FINANCIAL = "financial"
    EDUCATION = "education"
    INSURANCE = "insurance"
    OTHER = "other"


class RiskProfileEnum(PyEnum):
    CONSERVATIVE = "conservative"
    MODERATE_CONSERVATIVE = "moderate_conservative"
    BALANCED = "balanced"
    MODERATE_GROWTH = "moderate_growth"
    GROWTH = "growth"
    AGGRESSIVE_GROWTH = "aggressive_growth"


class EmploymentStatusEnum(PyEnum):
    EMPLOYED = "employed"
    SELF_EMPLOYED = "self_employed"
    UNEMPLOYED = "unemployed"
    RETIRED = "retired"
    STUDENT = "student"
    OTHER = "other"


class MortgageTypeEnum(PyEnum):
    PRINCIPAL_AND_INTEREST = "principal_and_interest"
    INTEREST_ONLY = "interest_only"
    REVOLVING_CREDIT = "revolving_credit"
    OFFSET = "offset"


class IncomeStream(BaseModel):
    __tablename__ = "income_streams"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=True)
    
    description = Column(String(255), nullable=False)
    income_type = Column(Enum(IncomeTypeEnum), nullable=False)
    frequency = Column(Enum(FrequencyEnum), nullable=False)
    
    current_amount = Column(Float, nullable=False, default=0.0)
    future_amount = Column(Float, nullable=True)
    retired_amount = Column(Float, nullable=True)
    
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    
    inflation_adjusted = Column(String(10), default="yes")
    notes = Column(String(500))
    
    # Enhanced fields
    employer = Column(String(200), nullable=True)  # Name of employer/payer
    tax_rate = Column(Float, nullable=True)  # Specific tax rate for this income
    is_primary_income = Column(Boolean, default=False)  # Main income source
    is_passive = Column(Boolean, default=False)  # Passive vs active income
    continues_in_retirement = Column(Boolean, default=False)  # Does it continue after retirement
    growth_rate = Column(Float, nullable=True)  # Custom growth rate
    review_date = Column(Date, nullable=True)  # When to review this income
    payment_method = Column(String(50), nullable=True)  # How it's paid
    account_details = Column(String(200), nullable=True)  # Bank account or reference
    category = Column(String(100), nullable=True)  # Income category
    sub_category = Column(String(100), nullable=True)  # Sub-category
    is_guaranteed = Column(Boolean, default=False)  # Is income guaranteed
    risk_level = Column(String(20), nullable=True)  # Risk level (low, medium, high)
    escalation_rate = Column(Float, nullable=True)  # Annual increase rate
    
    client = relationship("Client", back_populates="income_streams")
    family_member = relationship("FamilyMember", back_populates="income_streams")


class ExpenseGroup(BaseModel):
    __tablename__ = "expense_groups"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=True, index=True)
    
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    display_order = Column(Integer, default=0)
    icon = Column(String(10), nullable=True)  # emoji or icon name
    is_active = Column(Boolean, default=True)
    
    firm = relationship("Firm", back_populates="expense_groups")
    expense_templates = relationship("ExpenseTemplate", back_populates="expense_group", cascade="all, delete-orphan")
    expense_categories = relationship("ExpenseCategory", back_populates="expense_group")


class ExpenseTemplate(BaseModel):
    __tablename__ = "expense_templates"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=True, index=True)
    expense_group_id = Column(Integer, ForeignKey("expense_groups.id"), nullable=False)
    
    name = Column(String(100), nullable=False)
    description = Column(String(255), nullable=True)
    suggested_frequency = Column(String(20), default="monthly")
    suggested_amount = Column(Float, default=0.0)
    display_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    
    firm = relationship("Firm")
    expense_group = relationship("ExpenseGroup", back_populates="expense_templates")


class ExpenseCategory(BaseModel):
    __tablename__ = "expense_categories"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    expense_group_id = Column(Integer, ForeignKey("expense_groups.id"), nullable=True)
    
    description = Column(String(255), nullable=False)
    expense_type = Column(Enum(ExpenseTypeEnum), nullable=False)
    frequency = Column(Enum(FrequencyEnum), nullable=False)
    
    current_amount = Column(Float, nullable=False, default=0.0)
    future_amount = Column(Float, nullable=True)
    retired_amount = Column(Float, nullable=True)
    
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    
    inflation_adjusted = Column(String(10), default="yes")
    notes = Column(String(500))
    
    # Ownership and allocation fields
    owner_type = Column(String(20), default="household")  # household, client, spouse, family_member
    family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=True)
    is_shared = Column(Boolean, default=False)
    client_percentage = Column(Float, default=50.0)  # If shared between client and spouse
    spouse_percentage = Column(Float, default=50.0)
    
    # Tax fields
    is_tax_deductible = Column(Boolean, default=False)
    tax_deductible_percentage = Column(Float, default=0.0)
    
    # Planning fields
    is_essential = Column(Boolean, default=True)  # Essential vs discretionary
    continues_in_retirement = Column(Boolean, default=True)
    retirement_percentage = Column(Float, default=100.0)  # What % continues in retirement
    growth_rate = Column(Float, nullable=True)  # Custom growth rate (if different from inflation)
    
    # Management fields
    review_date = Column(Date, nullable=True)
    provider = Column(String(200), nullable=True)  # Who you pay (e.g., "Spark", "Genesis Energy")
    account_number = Column(String(100), nullable=True)
    payment_method = Column(String(50), nullable=True)  # cash, credit_card, direct_debit, etc.
    
    # Categorization (in addition to expense_group)
    category = Column(String(100), nullable=True)  # More detailed category
    sub_category = Column(String(100), nullable=True)  # Sub-category
    
    # Track if this was created from a template
    template_id = Column(Integer, ForeignKey("expense_templates.id"), nullable=True)
    
    client = relationship("Client", back_populates="expense_categories")
    expense_group = relationship("ExpenseGroup", back_populates="expense_categories")
    template = relationship("ExpenseTemplate")
    family_member = relationship("FamilyMember")


class LumpSum(BaseModel):
    __tablename__ = "lump_sums"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    
    description = Column(String(255), nullable=False)
    amount = Column(Float, nullable=False)
    target_date = Column(Date, nullable=False)
    lump_sum_type = Column(String(50))  # income, expense
    inflation_adjusted = Column(String(10), default="yes")
    notes = Column(String(500))
    
    client = relationship("Client", back_populates="lump_sums")


class RetirementProjection(BaseModel):
    __tablename__ = "retirement_projections"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    
    scenario_name = Column(String(100), default="Base Scenario")
    retirement_age = Column(Integer, nullable=False)
    life_expectancy = Column(Integer, default=90)
    
    total_income_current = Column(Float, default=0.0)
    total_expenses_current = Column(Float, default=0.0)
    surplus_deficit_current = Column(Float, default=0.0)
    
    total_income_retired = Column(Float, default=0.0)
    total_expenses_retired = Column(Float, default=0.0)
    surplus_deficit_retired = Column(Float, default=0.0)
    
    required_retirement_fund = Column(Float, default=0.0)
    current_retirement_savings = Column(Float, default=0.0)
    additional_savings_required = Column(Float, default=0.0)
    
    calculation_metadata = Column(JSON)
    
    client = relationship("Client", back_populates="retirement_projections")


class Address(BaseModel):
    __tablename__ = "addresses"
    
    # Multi-tenant support
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=True)
    family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=True)
    
    address_type = Column(String(50), default="residential")  # residential, postal, business
    street_address = Column(String(255))
    suburb = Column(String(100))
    city = Column(String(100))
    postcode = Column(String(10))
    country = Column(String(100), default="New Zealand")
    
    is_primary = Column(Boolean, default=True)
    
    firm = relationship("Firm", back_populates="addresses")
    user = relationship("User", back_populates="addresses")
    client = relationship("Client", back_populates="addresses")
    family_member = relationship("FamilyMember", back_populates="addresses")


class RiskProfile(BaseModel):
    __tablename__ = "risk_profiles"
    
    # Multi-tenant support - firm-specific risk profiles
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=True, index=True)
    
    name = Column(String(100), nullable=False)  # Remove unique constraint for firm-specific profiles
    description = Column(Text)
    
    # Return Expectations
    low_returns = Column(Float, nullable=False)  # Annual percentage
    target_returns = Column(Float, nullable=False)  # Annual percentage
    high_returns = Column(Float)  # Annual percentage (optimistic scenario)
    
    # Risk Characteristics
    volatility_rating = Column(Integer, default=1)  # 1-10 scale
    max_drawdown = Column(Float)  # Maximum expected loss percentage
    
    # Additional Risk Metrics from old finpro
    source = Column(String(200))  # Source/methodology of the risk profile
    portfolio_type = Column(String(50))  # Portfolio classification
    recommended_min_years = Column(Integer)  # Minimum investment timeframe
    expected_loss_1_year_in = Column(Integer)  # e.g., "1 in 5 years"
    variation_over_long_term = Column(Float)  # Long-term return variation %
    
    # Risk Assessment Integration
    risk_profile_enum = Column(String(50))  # Maps to RiskProfileEnum
    min_score = Column(Float)  # Minimum questionnaire score for this profile
    max_score = Column(Float)  # Maximum questionnaire score for this profile
    
    # Asset Allocation Recommendations
    # Format: {"1": 20.5, "2": 30.0, ...} where keys are asset_class_ids and values are percentages
    asset_allocation = Column(JSON)
    
    # Lifecycle Management
    default_if = Column(String(100))  # "From retirement year", "5 years short of full retirement", etc.
    suitable_for_retirement = Column(Boolean, default=True)
    suitable_for_pre_retirement = Column(Boolean, default=True)
    
    # Configuration
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    
    # Additional Metadata
    created_by_user_id = Column(Integer, ForeignKey("users.id"))
    color_code = Column(String(7), default="#3b82f6")  # For UI display
    
    # Relationships
    firm = relationship("Firm", back_populates="risk_profiles")
    created_by = relationship("User", foreign_keys=[created_by_user_id])
    
    def get_expected_return(self, scenario="target"):
        """Get expected return based on scenario"""
        if scenario == "low":
            return self.low_returns
        elif scenario == "high":
            return self.high_returns or self.target_returns
        else:
            return self.target_returns
    
    def is_suitable_for_age(self, age, retirement_age=65):
        """Check if this risk profile is suitable for given age"""
        years_to_retirement = retirement_age - age
        
        if years_to_retirement <= 0:
            return self.suitable_for_retirement
        else:
            return self.suitable_for_pre_retirement
    
    def __str__(self):
        return f"{self.name} ({self.target_returns}% target return)"


class KiwiSaverAccount(BaseModel):
    __tablename__ = "kiwisaver_accounts"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=False)
    
    # Link to firm-specific provider configuration
    provider_id = Column(Integer, ForeignKey("kiwisaver_providers.id"), nullable=True)
    provider_name = Column(String(100))  # Keep for backward compatibility
    scheme_name = Column(String(100))
    
    current_balance = Column(Float, default=0.0)
    contribution_rate = Column(Float, default=3.0)  # Employee contribution percentage
    employer_contribution_rate = Column(Float, default=3.0)  # Employer contribution percentage
    
    voluntary_contributions = Column(Float, default=0.0)  # Annual amount
    
    # Employment income for KiwiSaver calculations (can differ from family member's annual income)
    employment_income = Column(Float, nullable=True)
    
    risk_profile = Column(Enum(RiskProfileEnum), default=RiskProfileEnum.BALANCED)
    maturity_age = Column(Integer, default=65)
    
    already_in_kiwisaver = Column(Boolean, default=True)
    use_in_retirement_summary = Column(Boolean, default=False)
    
    # Calculation results (populated by calculation engine)
    low_projection = Column(Float, default=0.0)
    target_projection = Column(Float, default=0.0)
    calculation_metadata = Column(JSON)
    
    client = relationship("Client", back_populates="kiwisaver_accounts")
    family_member = relationship("FamilyMember", back_populates="kiwisaver_accounts")
    provider = relationship("KiwiSaverProvider", back_populates="kiwisaver_accounts")


class RecurringExpense(BaseModel):
    __tablename__ = "recurring_expenses"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    
    name = Column(String(255), nullable=False)
    description = Column(Text)
    
    amount = Column(Float, nullable=False)
    frequency = Column(Enum(FrequencyEnum), nullable=False)
    
    start_year = Column(Integer, nullable=False)  # Year from today (1, 2, 3, etc.)
    end_year = Column(Integer, nullable=True)  # Year from today, or NULL for indefinite
    
    # Age-based conditions (e.g., education costs)
    trigger_family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=True)
    start_age = Column(Integer, nullable=True)  # Start when family member reaches this age
    end_age = Column(Integer, nullable=True)  # End when family member reaches this age
    
    inflation_adjusted = Column(Boolean, default=True)
    notes = Column(Text)
    
    client = relationship("Client", back_populates="recurring_expenses")
    trigger_family_member = relationship("FamilyMember")


class FinancialGoal(BaseModel):
    __tablename__ = "financial_goals"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    
    goal_name = Column(String(255), nullable=False)
    goal_type = Column(String(50), nullable=False)  # retirement, education, travel, property, etc.
    
    target_amount = Column(Float, nullable=False)
    target_date = Column(Date, nullable=True)
    
    current_savings = Column(Float, default=0.0)
    monthly_contribution = Column(Float, default=0.0)
    
    priority = Column(Integer, default=1)  # 1-5 scale
    
    description = Column(Text)
    notes = Column(Text)
    
    is_active = Column(Boolean, default=True)
    
    client = relationship("Client", back_populates="financial_goals")


class Mortgage(BaseModel):
    __tablename__ = "mortgages"
    
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    property_description = Column(String(255), nullable=False)
    
    # Current State
    current_value = Column(Float, default=0.0)
    current_balance = Column(Float, default=0.0)
    current_interest_rate = Column(Float, default=0.0)
    current_payment = Column(Float, default=0.0)
    current_payment_frequency = Column(Enum(FrequencyEnum), default=FrequencyEnum.MONTHLY)
    current_loan_term_years = Column(Integer, default=30)
    current_years_remaining = Column(Integer)
    current_mortgage_type = Column(Enum(MortgageTypeEnum), default=MortgageTypeEnum.PRINCIPAL_AND_INTEREST)
    current_offset_balance = Column(Float, default=0.0)
    
    # Advised State
    advised_value = Column(Float)
    advised_balance = Column(Float)
    advised_interest_rate = Column(Float)
    advised_payment = Column(Float)
    advised_payment_frequency = Column(Enum(FrequencyEnum))
    advised_loan_term_years = Column(Integer)
    advised_years_remaining = Column(Integer)
    advised_mortgage_type = Column(Enum(MortgageTypeEnum))
    advised_offset_balance = Column(Float)
    advised_extra_payments = Column(Float, default=0.0)
    
    # Additional fields
    lender_name = Column(String(255))
    loan_start_date = Column(Date)
    fixed_rate_end_date = Column(Date)
    is_investment_property = Column(Boolean, default=False)
    rental_income = Column(Float, default=0.0)
    rental_frequency = Column(Enum(FrequencyEnum))
    
    # Tracking
    notes = Column(Text)
    is_active = Column(Boolean, default=True)
    calculation_metadata = Column(JSON)
    
    # Relationships
    client = relationship("Client", back_populates="mortgages")