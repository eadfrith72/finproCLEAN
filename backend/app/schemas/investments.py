"""
Pydantic schemas for investment management
"""
from pydantic import BaseModel, Field, validator
from typing import Optional, List, Dict
from datetime import datetime
from app.models.investments import AssetTypeEnum


class AssetAllocationItem(BaseModel):
    """Schema for asset allocation within a portfolio"""
    asset_class_id: int
    allocation: float = Field(..., ge=0, le=100, description="Allocation percentage (0-100)")


class AssetClassBase(BaseModel):
    """Base schema for asset class"""
    name: str = Field(..., max_length=100, description="Asset class name")
    code: str = Field(..., max_length=20, description="Asset class code")
    asset_type: AssetTypeEnum
    is_defensive: bool = False
    defensive_percentage: float = Field(0, ge=0, le=100)
    growth_percentage: float = Field(100, ge=0, le=100)
    expected_return: float = Field(..., description="Expected annual return %")
    expected_return_low: Optional[float] = None
    expected_return_high: Optional[float] = None
    expected_volatility: Optional[float] = None
    maximum_drawdown: Optional[float] = None
    correlations: Optional[Dict[str, float]] = None
    minimum_allocation: float = Field(0, ge=0, le=100)
    maximum_allocation: float = Field(100, ge=0, le=100)
    tax_rate: Optional[float] = None
    is_pie_eligible: bool = True
    color_code: Optional[str] = Field(None, max_length=7, pattern="^#[0-9A-Fa-f]{6}$")
    display_order: int = 0
    is_active: bool = True
    is_default: bool = False
    description: Optional[str] = None
    benchmark_index: Optional[str] = Field(None, max_length=100)

    @validator('defensive_percentage', 'growth_percentage')
    def validate_percentages(cls, v, values):
        if 'defensive_percentage' in values and 'growth_percentage' in values:
            total = values['defensive_percentage'] + values['growth_percentage']
            if abs(total - 100) > 0.01:
                raise ValueError(f"Defensive and growth percentages must sum to 100%, got {total}%")
        return v


class AssetClassCreate(AssetClassBase):
    """Schema for creating an asset class"""
    pass


class AssetClassUpdate(BaseModel):
    """Schema for updating an asset class"""
    name: Optional[str] = Field(None, max_length=100)
    code: Optional[str] = Field(None, max_length=20)
    asset_type: Optional[AssetTypeEnum] = None
    is_defensive: Optional[bool] = None
    defensive_percentage: Optional[float] = Field(None, ge=0, le=100)
    growth_percentage: Optional[float] = Field(None, ge=0, le=100)
    expected_return: Optional[float] = None
    expected_return_low: Optional[float] = None
    expected_return_high: Optional[float] = None
    expected_volatility: Optional[float] = None
    maximum_drawdown: Optional[float] = None
    correlations: Optional[Dict[str, float]] = None
    minimum_allocation: Optional[float] = Field(None, ge=0, le=100)
    maximum_allocation: Optional[float] = Field(None, ge=0, le=100)
    tax_rate: Optional[float] = None
    is_pie_eligible: Optional[bool] = None
    color_code: Optional[str] = Field(None, max_length=7, pattern="^#[0-9A-Fa-f]{6}$")
    display_order: Optional[int] = None
    is_active: Optional[bool] = None
    is_default: Optional[bool] = None
    description: Optional[str] = None
    benchmark_index: Optional[str] = Field(None, max_length=100)


class AssetClassResponse(AssetClassBase):
    """Schema for asset class response"""
    id: int
    firm_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        orm_mode = True
        from_attributes = True


class ApprovedInvestmentBase(BaseModel):
    """Base schema for approved investment"""
    product_name: str = Field(..., max_length=200)
    product_code: Optional[str] = Field(None, max_length=50)
    provider: str = Field(..., max_length=100)
    product_type: str = Field(..., max_length=50, description="e.g. managed_fund, etf, direct_equity")
    asset_class_id: Optional[int] = None
    minimum_investment: float = Field(0, ge=0)
    management_fee: Optional[float] = Field(None, ge=0, description="Annual management fee %")
    performance_fee: float = Field(0, ge=0, description="Performance fee %")
    buy_spread: float = Field(0, ge=0, description="Buy spread %")
    sell_spread: float = Field(0, ge=0, description="Sell spread %")
    risk_rating: Optional[int] = Field(None, ge=1, le=7, description="Risk rating 1-7")
    expected_return: Optional[float] = None
    historical_return_1yr: Optional[float] = None
    historical_return_3yr: Optional[float] = None
    historical_return_5yr: Optional[float] = None
    available_platforms: Optional[List[str]] = None
    research_rating: Optional[str] = Field(None, max_length=10)
    research_date: Optional[datetime] = None
    research_notes: Optional[str] = None
    is_approved: bool = True
    approval_date: Optional[datetime] = None
    review_date: Optional[datetime] = None
    is_preferred: bool = False
    is_active: bool = True
    fact_sheet_url: Optional[str] = Field(None, max_length=500)
    pds_url: Optional[str] = Field(None, max_length=500)
    notes: Optional[str] = None


class ApprovedInvestmentCreate(ApprovedInvestmentBase):
    """Schema for creating an approved investment"""
    pass


class ApprovedInvestmentUpdate(BaseModel):
    """Schema for updating an approved investment"""
    product_name: Optional[str] = Field(None, max_length=200)
    product_code: Optional[str] = Field(None, max_length=50)
    provider: Optional[str] = Field(None, max_length=100)
    product_type: Optional[str] = Field(None, max_length=50)
    asset_class_id: Optional[int] = None
    minimum_investment: Optional[float] = Field(None, ge=0)
    management_fee: Optional[float] = Field(None, ge=0)
    performance_fee: Optional[float] = Field(None, ge=0)
    buy_spread: Optional[float] = Field(None, ge=0)
    sell_spread: Optional[float] = Field(None, ge=0)
    risk_rating: Optional[int] = Field(None, ge=1, le=7)
    expected_return: Optional[float] = None
    historical_return_1yr: Optional[float] = None
    historical_return_3yr: Optional[float] = None
    historical_return_5yr: Optional[float] = None
    available_platforms: Optional[List[str]] = None
    research_rating: Optional[str] = Field(None, max_length=10)
    research_date: Optional[datetime] = None
    research_notes: Optional[str] = None
    is_approved: Optional[bool] = None
    approval_date: Optional[datetime] = None
    review_date: Optional[datetime] = None
    is_preferred: Optional[bool] = None
    is_active: Optional[bool] = None
    fact_sheet_url: Optional[str] = Field(None, max_length=500)
    pds_url: Optional[str] = Field(None, max_length=500)
    notes: Optional[str] = None


class ApprovedInvestmentResponse(ApprovedInvestmentBase):
    """Schema for approved investment response"""
    id: int
    firm_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    asset_class: Optional[AssetClassResponse] = None

    class Config:
        orm_mode = True
        from_attributes = True


class ModelPortfolioBase(BaseModel):
    """Base schema for model portfolio"""
    name: str = Field(..., max_length=100, description="Portfolio name")
    code: Optional[str] = Field(None, max_length=20, description="Portfolio code")
    risk_profile_id: Optional[int] = None
    portfolio_type: Optional[str] = Field(None, max_length=50, description="e.g. strategic, tactical, retirement")
    asset_allocation: List[AssetAllocationItem] = Field(..., description="Asset class allocations")
    rebalance_frequency: Optional[str] = Field(None, max_length=20, description="e.g. quarterly, annually")
    rebalance_threshold: float = Field(5, ge=0, le=100, description="Deviation % to trigger rebalance")
    expected_return: Optional[float] = None
    expected_volatility: Optional[float] = None
    minimum_investment: float = Field(0, ge=0)
    is_active: bool = True
    is_default: bool = False
    description: Optional[str] = None
    investment_philosophy: Optional[str] = None

    @validator('asset_allocation')
    def validate_allocation_sum(cls, v):
        if v:
            total = sum(item.allocation for item in v)
            if abs(total - 100) > 0.01:
                raise ValueError(f"Asset allocations must sum to 100%, got {total}%")
        return v


class ModelPortfolioCreate(ModelPortfolioBase):
    """Schema for creating a model portfolio"""
    pass


class ModelPortfolioUpdate(BaseModel):
    """Schema for updating a model portfolio"""
    name: Optional[str] = Field(None, max_length=100)
    code: Optional[str] = Field(None, max_length=20)
    risk_profile_id: Optional[int] = None
    portfolio_type: Optional[str] = Field(None, max_length=50)
    asset_allocation: Optional[List[AssetAllocationItem]] = None
    rebalance_frequency: Optional[str] = Field(None, max_length=20)
    rebalance_threshold: Optional[float] = Field(None, ge=0, le=100)
    expected_return: Optional[float] = None
    expected_volatility: Optional[float] = None
    minimum_investment: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None
    is_default: Optional[bool] = None
    description: Optional[str] = None
    investment_philosophy: Optional[str] = None


class ModelPortfolioResponse(ModelPortfolioBase):
    """Schema for model portfolio response"""
    id: int
    firm_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        orm_mode = True
        from_attributes = True


class PortfolioAllocationDetail(BaseModel):
    """Detailed allocation information including asset class details"""
    asset_class: AssetClassResponse
    allocation: float
    defensive_allocation: float
    growth_allocation: float


class PortfolioAllocationDetailsResponse(BaseModel):
    """Response for portfolio allocation details endpoint"""
    portfolio: Dict
    allocations: List[PortfolioAllocationDetail]
    summary: Dict[str, float]


class PortfolioInvestmentSelectionBase(BaseModel):
    """Base schema for portfolio investment selection"""
    approved_investment_id: int
    asset_class_id: int
    allocation_percentage: float = Field(..., ge=0, le=100, description="% of the asset class allocation")
    override_expected_return: Optional[float] = None
    notes: Optional[str] = None


class PortfolioInvestmentSelectionCreate(PortfolioInvestmentSelectionBase):
    """Schema for creating a portfolio investment selection"""
    pass


class PortfolioInvestmentSelectionUpdate(BaseModel):
    """Schema for updating a portfolio investment selection"""
    allocation_percentage: Optional[float] = Field(None, ge=0, le=100)
    override_expected_return: Optional[float] = None
    notes: Optional[str] = None


class PortfolioInvestmentSelectionResponse(PortfolioInvestmentSelectionBase):
    """Schema for portfolio investment selection response"""
    id: int
    model_portfolio_id: int
    approved_investment: Optional[ApprovedInvestmentResponse] = None
    asset_class: Optional[AssetClassResponse] = None
    
    class Config:
        orm_mode = True
        from_attributes = True


class ModelPortfolioWithSelectionsResponse(ModelPortfolioResponse):
    """Schema for model portfolio with investment selections"""
    investment_selections: List[PortfolioInvestmentSelectionResponse] = []
    risk_profile: Optional[Dict] = None