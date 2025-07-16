"""
Investment and asset class models for firm-specific investment configurations
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text, Enum as SQLEnum
from sqlalchemy.orm import relationship
from .base import BaseModel
import enum


class AssetTypeEnum(enum.Enum):
    """Types of assets"""
    CASH = "cash"
    FIXED_INTEREST = "fixed_interest"
    PROPERTY = "property"
    EQUITY_NZ = "equity_nz"
    EQUITY_AUST = "equity_aust"
    EQUITY_INTL = "equity_intl"
    ALTERNATIVE = "alternative"
    COMMODITY = "commodity"
    OTHER = "other"


class AssetClass(BaseModel):
    """
    Asset class definitions with risk characteristics
    """
    __tablename__ = "asset_classes"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Asset class identification
    name = Column(String(100), nullable=False)  # e.g., "NZ Equities"
    code = Column(String(20), nullable=False)  # e.g., "NZE"
    asset_type = Column(SQLEnum(AssetTypeEnum), nullable=False)
    
    # Risk classification
    is_defensive = Column(Boolean, default=False)
    defensive_percentage = Column(Float, default=0)  # 0-100
    growth_percentage = Column(Float, default=100)  # 0-100
    
    # Expected returns (annualized %)
    expected_return = Column(Float, nullable=False)
    expected_return_low = Column(Float)  # Low scenario
    expected_return_high = Column(Float)  # High scenario
    
    # Risk metrics
    expected_volatility = Column(Float)  # Standard deviation
    maximum_drawdown = Column(Float)  # Historical max drawdown %
    
    # Correlation with other asset classes (stored as JSON)
    # Format: {"NZE": 1.0, "AUE": 0.8, "INTL": 0.7, ...}
    correlations = Column(JSON)
    
    # Investment constraints
    minimum_allocation = Column(Float, default=0)  # Minimum % in portfolio
    maximum_allocation = Column(Float, default=100)  # Maximum % in portfolio
    
    # Tax characteristics
    tax_rate = Column(Float)  # Specific tax rate if different
    is_pie_eligible = Column(Boolean, default=True)
    
    # Display settings
    color_code = Column(String(7))  # Hex color for charts
    display_order = Column(Integer, default=0)
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)  # Firm default
    
    # Additional info
    description = Column(Text)
    benchmark_index = Column(String(100))  # e.g., "NZX 50"
    
    # Relationships
    firm = relationship("Firm", back_populates="asset_classes")


class ApprovedInvestment(BaseModel):
    """
    Approved investment products for the firm
    """
    __tablename__ = "approved_investments"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Product identification
    product_name = Column(String(200), nullable=False)
    product_code = Column(String(50))  # Internal or provider code
    provider = Column(String(100), nullable=False)
    
    # Product type
    product_type = Column(String(50), nullable=False)  # "managed_fund", "etf", "direct_equity", etc.
    asset_class_id = Column(Integer, ForeignKey("asset_classes.id"))
    
    # Investment details
    minimum_investment = Column(Float, default=0)
    management_fee = Column(Float)  # Annual management fee %
    performance_fee = Column(Float, default=0)  # Performance fee %
    buy_spread = Column(Float, default=0)  # Buy spread %
    sell_spread = Column(Float, default=0)  # Sell spread %
    
    # Risk and return
    risk_rating = Column(Integer)  # 1-7 scale
    expected_return = Column(Float)
    historical_return_1yr = Column(Float)
    historical_return_3yr = Column(Float)
    historical_return_5yr = Column(Float)
    
    # Platform availability (stored as JSON array)
    # Format: ["Aegis", "FNZ", "Direct"]
    available_platforms = Column(JSON)
    
    # Research and ratings
    research_rating = Column(String(10))  # e.g., "Buy", "Hold", "Sell"
    research_date = Column(DateTime)
    research_notes = Column(Text)
    
    # Compliance
    is_approved = Column(Boolean, default=True)
    approval_date = Column(DateTime)
    review_date = Column(DateTime)
    
    # Settings
    is_preferred = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Additional info
    fact_sheet_url = Column(String(500))
    pds_url = Column(String(500))
    notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="approved_investments")
    asset_class = relationship("AssetClass")


class ModelPortfolio(BaseModel):
    """
    Model portfolios for different risk profiles
    """
    __tablename__ = "model_portfolios"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Portfolio identification
    name = Column(String(100), nullable=False)  # e.g., "Conservative Portfolio"
    code = Column(String(20))  # e.g., "CON"
    risk_profile_id = Column(Integer, ForeignKey("risk_profiles.id"))
    
    # Portfolio type
    portfolio_type = Column(String(50))  # "strategic", "tactical", "retirement", etc.
    
    # Asset allocation stored as JSON
    # Format: [{"asset_class_id": 1, "allocation": 20}, {"asset_class_id": 2, "allocation": 30}, ...]
    asset_allocation = Column(JSON, nullable=False)
    
    # Rebalancing rules
    rebalance_frequency = Column(String(20))  # "quarterly", "annually", "threshold"
    rebalance_threshold = Column(Float, default=5)  # Deviation % to trigger rebalance
    
    # Expected metrics
    expected_return = Column(Float)
    expected_volatility = Column(Float)
    
    # Investment constraints
    minimum_investment = Column(Float, default=0)
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)  # Default for risk profile
    
    # Additional info
    description = Column(Text)
    investment_philosophy = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="model_portfolios")
    risk_profile = relationship("RiskProfile")
    investment_selections = relationship("PortfolioInvestmentSelection", back_populates="model_portfolio", cascade="all, delete-orphan")
    
    def get_total_defensive_allocation(self) -> float:
        """Calculate total defensive allocation"""
        total_defensive = 0
        if self.asset_allocation:
            # This would need to join with asset_classes to get defensive percentages
            # Simplified version shown
            for allocation in self.asset_allocation:
                # Would need to look up asset class defensive percentage
                pass
        return total_defensive


class PortfolioInvestmentSelection(BaseModel):
    """
    Specific investment selections within a model portfolio
    """
    __tablename__ = "portfolio_investment_selections"
    
    model_portfolio_id = Column(Integer, ForeignKey("model_portfolios.id"), nullable=False)
    approved_investment_id = Column(Integer, ForeignKey("approved_investments.id"), nullable=False)
    asset_class_id = Column(Integer, ForeignKey("asset_classes.id"), nullable=False)
    
    # Allocation within the asset class
    allocation_percentage = Column(Float, nullable=False)  # % of the asset class allocation
    
    # Optional override for expected returns
    override_expected_return = Column(Float)
    
    # Notes about this selection
    notes = Column(Text)
    
    # Relationships
    model_portfolio = relationship("ModelPortfolio", back_populates="investment_selections")
    approved_investment = relationship("ApprovedInvestment")
    asset_class = relationship("AssetClass")


class InvestmentRestriction(BaseModel):
    """
    Client or firm-level investment restrictions
    """
    __tablename__ = "investment_restrictions"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"))  # Null for firm-level
    
    # Restriction details
    restriction_type = Column(String(50), nullable=False)  # "exclude", "limit", "require"
    scope = Column(String(50))  # "asset_class", "product", "provider", "sector"
    
    # What to restrict
    asset_class_id = Column(Integer, ForeignKey("asset_classes.id"))
    product_id = Column(Integer, ForeignKey("approved_investments.id"))
    provider_name = Column(String(100))
    sector_name = Column(String(100))
    
    # Restriction parameters
    maximum_allocation = Column(Float)  # For "limit" type
    minimum_allocation = Column(Float)  # For "require" type
    
    # Reason
    reason = Column(Text)
    
    # Settings
    is_active = Column(Boolean, default=True)
    effective_from = Column(DateTime)
    effective_to = Column(DateTime)
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client")
    asset_class = relationship("AssetClass")
    product = relationship("ApprovedInvestment")


class PortfolioTypeEnum(enum.Enum):
    """Types of client portfolios"""
    CURRENT = "CURRENT"  # Client's existing portfolio
    ADVISED = "ADVISED"  # Recommended portfolio


class PortfolioStatusEnum(enum.Enum):
    """Status of client portfolios"""
    DRAFT = "DRAFT"
    PROPOSED = "PROPOSED"
    APPROVED = "APPROVED"
    ACTIVE = "ACTIVE"
    CLOSED = "CLOSED"


class ClientPortfolio(BaseModel):
    """
    Individual client portfolio instances (current holdings or advised recommendations)
    """
    __tablename__ = "client_portfolios"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    
    # Portfolio identification
    name = Column(String(200), nullable=False)  # e.g., "Current Portfolio", "Conservative Growth Recommendation"
    portfolio_type = Column(SQLEnum(PortfolioTypeEnum), nullable=False)
    
    # Model portfolio reference (for advised portfolios)
    model_portfolio_id = Column(Integer, ForeignKey("model_portfolios.id"))
    
    # Portfolio values and timing
    total_value = Column(Float, default=0)
    available_cash = Column(Float, default=0)
    cash_in = Column(Float, default=0)  # Additional cash coming in
    cash_out = Column(Float, default=0)  # Cash being withdrawn
    fees = Column(Float, default=0)  # Transaction fees
    
    # Portfolio status and dates
    status = Column(SQLEnum(PortfolioStatusEnum), default=PortfolioStatusEnum.DRAFT)
    portfolio_date = Column(DateTime)  # Date portfolio is effective
    
    # Investment parameters
    investment_timeframe = Column(Integer)  # Investment horizon in years
    target_amount = Column(Float)  # Target portfolio value
    
    # Notes and descriptions
    description = Column(Text)
    adviser_notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client")
    model_portfolio = relationship("ModelPortfolio")
    investment_holdings = relationship("ClientInvestmentHolding", back_populates="client_portfolio", cascade="all, delete-orphan")


class ClientInvestmentHolding(BaseModel):
    """
    Track client's actual investment holdings within a portfolio
    """
    __tablename__ = "client_investment_holdings"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_portfolio_id = Column(Integer, ForeignKey("client_portfolios.id"), nullable=False)
    approved_investment_id = Column(Integer, ForeignKey("approved_investments.id"), nullable=False)
    
    # Investment details
    units_held = Column(Float)
    current_value = Column(Float, nullable=False)
    target_value = Column(Float)  # For advised portfolios
    
    # Purchase information
    purchase_price = Column(Float)
    purchase_date = Column(DateTime)
    
    # Planning flags
    hold_outside_advised = Column(Boolean, default=False)  # Exclude from advised portfolio calculations
    
    # Notes
    notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm")
    client_portfolio = relationship("ClientPortfolio", back_populates="investment_holdings")
    approved_investment = relationship("ApprovedInvestment")


class InvestmentPlanningSession(BaseModel):
    """
    Track investment planning sessions for clients
    """
    __tablename__ = "investment_planning_sessions"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    adviser_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Portfolio references
    current_portfolio_id = Column(Integer, ForeignKey("client_portfolios.id"))
    advised_portfolio_id = Column(Integer, ForeignKey("client_portfolios.id"))
    
    # Session information
    session_date = Column(DateTime, nullable=False)
    session_name = Column(String(200))
    
    # Cash flow summary
    total_current_value = Column(Float, default=0)
    total_advised_value = Column(Float, default=0)
    total_cash_available = Column(Float, default=0)
    
    # Session status
    status = Column(SQLEnum(PortfolioStatusEnum), default=PortfolioStatusEnum.DRAFT)
    
    # Notes
    session_notes = Column(Text)
    recommendation_rationale = Column(Text)
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client")
    adviser = relationship("User")
    current_portfolio = relationship("ClientPortfolio", foreign_keys=[current_portfolio_id])
    advised_portfolio = relationship("ClientPortfolio", foreign_keys=[advised_portfolio_id])


class ClientPortfolioRecommendation(BaseModel):
    """
    Track portfolio recommendations made to clients
    """
    __tablename__ = "client_portfolio_recommendations"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    model_portfolio_id = Column(Integer, ForeignKey("model_portfolios.id"), nullable=False)
    recommended_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    planning_session_id = Column(Integer, ForeignKey("investment_planning_sessions.id"))
    
    # Recommendation details
    recommendation_date = Column(DateTime, nullable=False)
    rationale = Column(Text)
    expected_return = Column(Float)
    risk_assessment = Column(Text)
    
    # Client response
    status = Column(SQLEnum(PortfolioStatusEnum), default=PortfolioStatusEnum.PROPOSED)
    client_response_date = Column(DateTime)
    client_feedback = Column(Text)
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client")
    model_portfolio = relationship("ModelPortfolio")
    recommended_by = relationship("User")
    planning_session = relationship("InvestmentPlanningSession")