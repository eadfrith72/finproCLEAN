from pydantic import BaseModel, validator
from datetime import date
from typing import Optional, List, Dict, Any
from app.models.financial import (
    FrequencyEnum, 
    IncomeTypeEnum, 
    ExpenseTypeEnum, 
    RiskProfileEnum,
    MortgageTypeEnum
)
from .base import BaseSchema, BaseResponse

# Simple family member schema for relationships
class FamilyMemberSimple(BaseSchema):
    id: int
    first_name: str
    last_name: str
    
    class Config:
        from_attributes = True


class IncomeStreamBase(BaseSchema):
    description: str
    income_type: IncomeTypeEnum
    frequency: FrequencyEnum
    current_amount: float = 0.0
    future_amount: Optional[float] = None
    retired_amount: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    inflation_adjusted: str = "yes"
    notes: Optional[str] = None
    
    # Enhanced fields
    family_member_id: Optional[int] = None
    employer: Optional[str] = None
    tax_rate: Optional[float] = None
    is_primary_income: Optional[bool] = False
    is_passive: Optional[bool] = False
    continues_in_retirement: Optional[bool] = False
    growth_rate: Optional[float] = None
    review_date: Optional[date] = None
    payment_method: Optional[str] = None
    account_details: Optional[str] = None
    category: Optional[str] = None
    sub_category: Optional[str] = None
    is_guaranteed: Optional[bool] = False
    risk_level: Optional[str] = None
    escalation_rate: Optional[float] = None

    @validator('current_amount', 'future_amount', 'retired_amount')
    def validate_amounts(cls, v):
        if v is not None and v < 0:
            raise ValueError('Amount cannot be negative')
        return v


class IncomeStreamCreate(IncomeStreamBase):
    family_member_id: Optional[int] = None


class IncomeStreamUpdate(BaseSchema):
    description: Optional[str] = None
    income_type: Optional[IncomeTypeEnum] = None
    frequency: Optional[FrequencyEnum] = None
    current_amount: Optional[float] = None
    future_amount: Optional[float] = None
    retired_amount: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    inflation_adjusted: Optional[str] = None
    notes: Optional[str] = None
    family_member_id: Optional[int] = None
    
    # Enhanced fields for detailed income tracking
    employer: Optional[str] = None
    tax_rate: Optional[float] = None
    is_primary_income: Optional[bool] = None
    is_passive: Optional[bool] = None
    continues_in_retirement: Optional[bool] = None
    growth_rate: Optional[float] = None
    review_date: Optional[date] = None
    payment_method: Optional[str] = None
    account_details: Optional[str] = None
    category: Optional[str] = None
    sub_category: Optional[str] = None
    is_guaranteed: Optional[bool] = None
    risk_level: Optional[str] = None
    escalation_rate: Optional[float] = None


class IncomeStreamResponse(IncomeStreamBase, BaseResponse):
    client_id: int
    family_member_id: Optional[int] = None
    family_member: Optional[FamilyMemberSimple] = None
    
    class Config:
        from_attributes = True


class ExpenseCategoryBase(BaseSchema):
    description: str
    expense_type: ExpenseTypeEnum
    frequency: FrequencyEnum
    current_amount: float = 0.0
    future_amount: Optional[float] = None
    retired_amount: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    inflation_adjusted: str = "yes"
    notes: Optional[str] = None
    
    # New detailed fields
    expense_group_id: Optional[int] = None
    owner_type: Optional[str] = "household"
    family_member_id: Optional[int] = None
    is_shared: Optional[bool] = False
    client_percentage: Optional[float] = 50.0
    spouse_percentage: Optional[float] = 50.0
    is_tax_deductible: Optional[bool] = False
    tax_deductible_percentage: Optional[float] = 0.0
    is_essential: Optional[bool] = True
    continues_in_retirement: Optional[bool] = True
    retirement_percentage: Optional[float] = 100.0
    growth_rate: Optional[float] = None
    review_date: Optional[date] = None
    provider: Optional[str] = None
    account_number: Optional[str] = None
    payment_method: Optional[str] = None
    category: Optional[str] = None
    sub_category: Optional[str] = None

    @validator('current_amount', 'future_amount', 'retired_amount')
    def validate_amounts(cls, v):
        if v is not None and v < 0:
            raise ValueError('Amount cannot be negative')
        return v


class ExpenseCategoryCreate(ExpenseCategoryBase):
    pass


class ExpenseCategoryUpdate(BaseSchema):
    description: Optional[str] = None
    expense_type: Optional[ExpenseTypeEnum] = None
    frequency: Optional[FrequencyEnum] = None
    current_amount: Optional[float] = None
    future_amount: Optional[float] = None
    retired_amount: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    inflation_adjusted: Optional[str] = None
    notes: Optional[str] = None
    
    # New detailed fields
    expense_group_id: Optional[int] = None
    owner_type: Optional[str] = None
    family_member_id: Optional[int] = None
    is_shared: Optional[bool] = None
    client_percentage: Optional[float] = None
    spouse_percentage: Optional[float] = None
    is_tax_deductible: Optional[bool] = None
    tax_deductible_percentage: Optional[float] = None
    is_essential: Optional[bool] = None
    continues_in_retirement: Optional[bool] = None
    retirement_percentage: Optional[float] = None
    growth_rate: Optional[float] = None
    review_date: Optional[date] = None
    provider: Optional[str] = None
    account_number: Optional[str] = None
    payment_method: Optional[str] = None
    category: Optional[str] = None
    sub_category: Optional[str] = None


class ExpenseCategoryResponse(ExpenseCategoryBase, BaseResponse):
    client_id: int
    
    class Config:
        from_attributes = True


# Risk Profile Schemas
class RiskProfileBase(BaseSchema):
    name: str
    description: Optional[str] = None
    low_returns: float
    target_returns: float
    volatility_rating: int = 1
    default_if: Optional[str] = None
    is_active: bool = True

    @validator('low_returns', 'target_returns')
    def validate_returns(cls, v):
        if v < 0 or v > 50:
            raise ValueError('Returns must be between 0 and 50 percent')
        return v


class RiskProfileCreate(RiskProfileBase):
    pass


class RiskProfileUpdate(BaseSchema):
    name: Optional[str] = None
    description: Optional[str] = None
    low_returns: Optional[float] = None
    target_returns: Optional[float] = None
    volatility_rating: Optional[int] = None
    default_if: Optional[str] = None
    is_active: Optional[bool] = None


class RiskProfileResponse(RiskProfileBase, BaseResponse):
    class Config:
        from_attributes = True


# KiwiSaver Account Schemas
class KiwiSaverAccountBase(BaseSchema):
    provider_name: Optional[str] = None
    scheme_name: Optional[str] = None
    current_balance: float = 0.0
    contribution_rate: float = 3.0
    employer_contribution_rate: float = 3.0
    voluntary_contributions: float = 0.0
    risk_profile: RiskProfileEnum = RiskProfileEnum.BALANCED
    maturity_age: int = 65
    already_in_kiwisaver: bool = True
    use_in_retirement_summary: bool = False

    @validator('current_balance', 'voluntary_contributions')
    def validate_amounts(cls, v):
        if v < 0:
            raise ValueError('Amount cannot be negative')
        return v

    @validator('contribution_rate', 'employer_contribution_rate')
    def validate_rates(cls, v):
        if v < 0 or v > 100:
            raise ValueError('Contribution rate must be between 0 and 100 percent')
        return v


class KiwiSaverAccountCreate(KiwiSaverAccountBase):
    family_member_id: int


class KiwiSaverAccountUpdate(BaseSchema):
    provider_name: Optional[str] = None
    scheme_name: Optional[str] = None
    current_balance: Optional[float] = None
    contribution_rate: Optional[float] = None
    employer_contribution_rate: Optional[float] = None
    voluntary_contributions: Optional[float] = None
    risk_profile: Optional[RiskProfileEnum] = None
    maturity_age: Optional[int] = None
    already_in_kiwisaver: Optional[bool] = None
    use_in_retirement_summary: Optional[bool] = None
    family_member_id: Optional[int] = None


class KiwiSaverAccountResponse(KiwiSaverAccountBase, BaseResponse):
    client_id: int
    family_member_id: int
    low_projection: float = 0.0
    target_projection: float = 0.0
    calculation_metadata: Optional[Dict[str, Any]] = None
    
    class Config:
        from_attributes = True


# Recurring Expense Schemas
class RecurringExpenseBase(BaseSchema):
    name: str
    description: Optional[str] = None
    amount: float
    frequency: FrequencyEnum
    start_year: int
    end_year: Optional[int] = None
    start_age: Optional[int] = None
    end_age: Optional[int] = None
    inflation_adjusted: bool = True
    notes: Optional[str] = None

    @validator('amount')
    def validate_amount(cls, v):
        if v < 0:
            raise ValueError('Amount cannot be negative')
        return v

    @validator('start_year', 'end_year')
    def validate_years(cls, v):
        if v is not None and v < 0:
            raise ValueError('Year must be positive')
        return v


class RecurringExpenseCreate(RecurringExpenseBase):
    trigger_family_member_id: Optional[int] = None


class RecurringExpenseUpdate(BaseSchema):
    name: Optional[str] = None
    description: Optional[str] = None
    amount: Optional[float] = None
    frequency: Optional[FrequencyEnum] = None
    start_year: Optional[int] = None
    end_year: Optional[int] = None
    start_age: Optional[int] = None
    end_age: Optional[int] = None
    inflation_adjusted: Optional[bool] = None
    notes: Optional[str] = None
    trigger_family_member_id: Optional[int] = None


class RecurringExpenseResponse(RecurringExpenseBase, BaseResponse):
    client_id: int
    trigger_family_member_id: Optional[int] = None
    
    class Config:
        from_attributes = True


# Financial Goal Schemas
class FinancialGoalBase(BaseSchema):
    goal_name: str
    goal_type: str
    target_amount: float
    target_date: Optional[date] = None
    current_savings: float = 0.0
    monthly_contribution: float = 0.0
    priority: int = 1
    description: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool = True

    @validator('target_amount', 'current_savings', 'monthly_contribution')
    def validate_amounts(cls, v):
        if v < 0:
            raise ValueError('Amount cannot be negative')
        return v

    @validator('priority')
    def validate_priority(cls, v):
        if v < 1 or v > 5:
            raise ValueError('Priority must be between 1 and 5')
        return v


class FinancialGoalCreate(FinancialGoalBase):
    pass


class FinancialGoalUpdate(BaseSchema):
    goal_name: Optional[str] = None
    goal_type: Optional[str] = None
    target_amount: Optional[float] = None
    target_date: Optional[date] = None
    current_savings: Optional[float] = None
    monthly_contribution: Optional[float] = None
    priority: Optional[int] = None
    description: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class FinancialGoalResponse(FinancialGoalBase, BaseResponse):
    client_id: int
    
    class Config:
        from_attributes = True


class LumpSumBase(BaseSchema):
    description: str
    amount: float
    target_date: date
    lump_sum_type: Optional[str] = None
    inflation_adjusted: str = "yes"
    notes: Optional[str] = None

    @validator('amount')
    def validate_amount(cls, v):
        if v < 0:
            raise ValueError('Amount cannot be negative')
        return v


class LumpSumCreate(LumpSumBase):
    pass


class LumpSumUpdate(BaseSchema):
    description: Optional[str] = None
    amount: Optional[float] = None
    target_date: Optional[date] = None
    lump_sum_type: Optional[str] = None
    inflation_adjusted: Optional[str] = None
    notes: Optional[str] = None


class LumpSumResponse(LumpSumBase, BaseResponse):
    client_id: int
    
    class Config:
        from_attributes = True


class RetirementProjectionBase(BaseSchema):
    scenario_name: str = "Base Scenario"
    retirement_age: int
    life_expectancy: int = 90
    total_income_current: float = 0.0
    total_expenses_current: float = 0.0
    surplus_deficit_current: float = 0.0
    total_income_retired: float = 0.0
    total_expenses_retired: float = 0.0
    surplus_deficit_retired: float = 0.0
    required_retirement_fund: float = 0.0
    current_retirement_savings: float = 0.0
    additional_savings_required: float = 0.0

    @validator('retirement_age', 'life_expectancy')
    def validate_ages(cls, v):
        if v < 0 or v > 120:
            raise ValueError('Age must be between 0 and 120')
        return v


class RetirementProjectionCreate(RetirementProjectionBase):
    pass


class RetirementProjectionUpdate(BaseSchema):
    scenario_name: Optional[str] = None
    retirement_age: Optional[int] = None
    life_expectancy: Optional[int] = None
    total_income_current: Optional[float] = None
    total_expenses_current: Optional[float] = None
    surplus_deficit_current: Optional[float] = None
    total_income_retired: Optional[float] = None
    total_expenses_retired: Optional[float] = None
    surplus_deficit_retired: Optional[float] = None
    required_retirement_fund: Optional[float] = None
    current_retirement_savings: Optional[float] = None
    additional_savings_required: Optional[float] = None


class RetirementProjectionResponse(RetirementProjectionBase, BaseResponse):
    client_id: int
    calculation_metadata: Optional[Dict[str, Any]] = None
    
    class Config:
        from_attributes = True


# Comprehensive Client Financial Summary
class ClientFinancialSummary(BaseSchema):
    client_id: int
    total_annual_income: float = 0.0
    total_annual_expenses: float = 0.0
    annual_surplus_deficit: float = 0.0
    total_kiwisaver_balance: float = 0.0
    retirement_savings_goal: float = 0.0
    years_to_retirement: int = 0
    monthly_savings_required: float = 0.0
    
    income_streams: List[IncomeStreamResponse] = []
    expense_categories: List[ExpenseCategoryResponse] = []
    kiwisaver_accounts: List[KiwiSaverAccountResponse] = []
    financial_goals: List[FinancialGoalResponse] = []
    
    class Config:
        from_attributes = True


class RetirementSummary(BaseSchema):
    income_streams: List[IncomeStreamResponse]
    expense_categories: List[ExpenseCategoryResponse]
    lump_sums: List[LumpSumResponse]
    kiwisaver_accounts: Optional[List[KiwiSaverAccountResponse]] = []
    financial_goals: Optional[List[FinancialGoalResponse]] = []
    projections: List[RetirementProjectionResponse]
    financial_summary: Optional[ClientFinancialSummary] = None


# Mortgage Schemas
class MortgageBase(BaseSchema):
    property_description: str
    
    # Current State
    current_value: float = 0.0
    current_balance: float = 0.0
    current_interest_rate: float = 0.0
    current_payment: float = 0.0
    current_payment_frequency: FrequencyEnum = FrequencyEnum.MONTHLY
    current_loan_term_years: int = 30
    current_years_remaining: Optional[int] = None
    current_mortgage_type: MortgageTypeEnum = MortgageTypeEnum.PRINCIPAL_AND_INTEREST
    current_offset_balance: float = 0.0
    
    # Advised State
    advised_value: Optional[float] = None
    advised_balance: Optional[float] = None
    advised_interest_rate: Optional[float] = None
    advised_payment: Optional[float] = None
    advised_payment_frequency: Optional[FrequencyEnum] = None
    advised_loan_term_years: Optional[int] = None
    advised_years_remaining: Optional[int] = None
    advised_mortgage_type: Optional[MortgageTypeEnum] = None
    advised_offset_balance: Optional[float] = None
    advised_extra_payments: Optional[float] = None
    
    # Additional fields
    lender_name: Optional[str] = None
    loan_start_date: Optional[date] = None
    fixed_rate_end_date: Optional[date] = None
    is_investment_property: bool = False
    rental_income: Optional[float] = None
    rental_frequency: Optional[FrequencyEnum] = None
    
    notes: Optional[str] = None
    
    @validator('current_interest_rate', 'advised_interest_rate')
    def validate_interest_rate(cls, v):
        if v is not None and (v < 0 or v > 100):
            raise ValueError('Interest rate must be between 0 and 100')
        return v
    
    @validator('current_value', 'current_balance', 'current_payment', 'advised_value', 'advised_balance', 'advised_payment')
    def validate_amounts(cls, v):
        if v is not None and v < 0:
            raise ValueError('Amount cannot be negative')
        return v


class MortgageCreate(MortgageBase):
    pass


class MortgageUpdate(BaseSchema):
    property_description: Optional[str] = None
    
    # Current State
    current_value: Optional[float] = None
    current_balance: Optional[float] = None
    current_interest_rate: Optional[float] = None
    current_payment: Optional[float] = None
    current_payment_frequency: Optional[FrequencyEnum] = None
    current_loan_term_years: Optional[int] = None
    current_years_remaining: Optional[int] = None
    current_mortgage_type: Optional[MortgageTypeEnum] = None
    current_offset_balance: Optional[float] = None
    
    # Advised State
    advised_value: Optional[float] = None
    advised_balance: Optional[float] = None
    advised_interest_rate: Optional[float] = None
    advised_payment: Optional[float] = None
    advised_payment_frequency: Optional[FrequencyEnum] = None
    advised_loan_term_years: Optional[int] = None
    advised_years_remaining: Optional[int] = None
    advised_mortgage_type: Optional[MortgageTypeEnum] = None
    advised_offset_balance: Optional[float] = None
    advised_extra_payments: Optional[float] = None
    
    # Additional fields
    lender_name: Optional[str] = None
    loan_start_date: Optional[date] = None
    fixed_rate_end_date: Optional[date] = None
    is_investment_property: Optional[bool] = None
    rental_income: Optional[float] = None
    rental_frequency: Optional[FrequencyEnum] = None
    
    notes: Optional[str] = None


class MortgageResponse(MortgageBase, BaseResponse):
    client_id: int
    calculation_metadata: Optional[Dict[str, Any]] = None
    
    # Calculated fields
    current_equity: Optional[float] = None
    advised_equity: Optional[float] = None
    current_ltv: Optional[float] = None  # Loan to Value ratio
    advised_ltv: Optional[float] = None
    years_saved: Optional[int] = None  # Years saved with advised scenario
    interest_saved: Optional[float] = None  # Total interest saved with advised scenario
    
    class Config:
        from_attributes = True