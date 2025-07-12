"""
Fee and commission models for firm-specific pricing configurations
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text, Enum as SQLEnum
from sqlalchemy.orm import relationship
from .base import BaseModel
import enum


class FeeTypeEnum(enum.Enum):
    """Types of fees"""
    PERCENTAGE = "percentage"
    FIXED = "fixed"
    HOURLY = "hourly"
    TIERED = "tiered"
    BANDED = "banded"


class FeeStructure(BaseModel):
    """
    General fee structures for different services
    """
    __tablename__ = "fee_structures"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Fee identification
    name = Column(String(100), nullable=False)  # e.g., "Standard Advisory Fee"
    service_type = Column(String(50), nullable=False)  # e.g., "advisory", "implementation", "monitoring"
    fee_type = Column(SQLEnum(FeeTypeEnum), nullable=False)
    
    # Fee amounts
    base_fee = Column(Float, default=0)  # Base amount for fixed fees
    percentage_rate = Column(Float)  # For percentage-based fees
    hourly_rate = Column(Float)  # For hourly fees
    
    # Tiered/Banded structure stored as JSON
    # Format: [{"min": 0, "max": 100000, "rate": 1.5}, {"min": 100001, "max": 500000, "rate": 1.0}, ...]
    fee_tiers = Column(JSON)
    
    # GST settings
    includes_gst = Column(Boolean, default=True)
    gst_rate = Column(Float, default=15)  # GST percentage
    
    # Minimum/Maximum
    minimum_fee = Column(Float, default=0)
    maximum_fee = Column(Float)
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    
    # Additional info
    description = Column(Text)
    terms_and_conditions = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="fee_structures")
    
    def calculate_fee(self, amount: float, hours: float = 0) -> dict:
        """Calculate fee based on amount and fee structure"""
        fee = 0
        calculation_method = ""
        
        if self.fee_type == FeeTypeEnum.FIXED:
            fee = self.base_fee
            calculation_method = "Fixed fee"
            
        elif self.fee_type == FeeTypeEnum.PERCENTAGE:
            fee = amount * (self.percentage_rate / 100)
            calculation_method = f"{self.percentage_rate}% of ${amount:,.2f}"
            
        elif self.fee_type == FeeTypeEnum.HOURLY:
            fee = hours * self.hourly_rate
            calculation_method = f"{hours} hours @ ${self.hourly_rate}/hour"
            
        elif self.fee_type in [FeeTypeEnum.TIERED, FeeTypeEnum.BANDED] and self.fee_tiers:
            if self.fee_type == FeeTypeEnum.TIERED:
                # Tiered: Each tier applies to its portion
                for tier in self.fee_tiers:
                    tier_min = tier.get("min", 0)
                    tier_max = tier.get("max", float('inf'))
                    tier_rate = tier.get("rate", 0) / 100
                    
                    if amount > tier_min:
                        tier_amount = min(amount - tier_min, tier_max - tier_min)
                        fee += tier_amount * tier_rate
                calculation_method = "Tiered calculation"
            else:
                # Banded: Entire amount uses the rate of its band
                for tier in self.fee_tiers:
                    if tier.get("min", 0) <= amount <= tier.get("max", float('inf')):
                        fee = amount * (tier.get("rate", 0) / 100)
                        calculation_method = f"Band rate: {tier.get('rate')}%"
                        break
        
        # Apply minimum/maximum
        if self.minimum_fee and fee < self.minimum_fee:
            fee = self.minimum_fee
            calculation_method += " (minimum fee applied)"
        if self.maximum_fee and fee > self.maximum_fee:
            fee = self.maximum_fee
            calculation_method += " (maximum fee applied)"
        
        # Calculate GST
        gst_amount = 0
        if not self.includes_gst:
            gst_amount = fee * (self.gst_rate / 100)
        
        return {
            "fee_amount": round(fee, 2),
            "gst_amount": round(gst_amount, 2),
            "total_amount": round(fee + gst_amount, 2),
            "calculation_method": calculation_method,
            "includes_gst": self.includes_gst
        }


class CommissionRate(BaseModel):
    """
    Commission rates for different products and providers
    """
    __tablename__ = "commission_rates"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Commission identification
    product_type = Column(String(50), nullable=False)  # e.g., "kiwisaver", "investment", "insurance"
    provider_name = Column(String(100))  # e.g., "ANZ", "AMP"
    product_name = Column(String(100))  # Specific product name
    
    # Commission rates
    initial_commission = Column(Float, default=0)  # Upfront commission %
    trail_commission = Column(Float, default=0)  # Ongoing commission %
    renewal_commission = Column(Float, default=0)  # Renewal commission %
    
    # Volume bonuses stored as JSON
    # Format: [{"min_volume": 100000, "bonus_rate": 0.25}, ...]
    volume_bonuses = Column(JSON)
    
    # Clawback terms
    clawback_period_months = Column(Integer, default=24)
    clawback_percentage = Column(Float, default=100)
    
    # Settings
    is_preferred_provider = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    effective_from = Column(DateTime)
    effective_to = Column(DateTime)
    
    # Additional info
    notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="commission_rates")


class PortfolioAdministration(BaseModel):
    """
    Portfolio administration and wrap platform fees
    """
    __tablename__ = "portfolio_administration"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Platform identification
    platform_name = Column(String(100), nullable=False)  # e.g., "Aegis", "FNZ"
    platform_type = Column(String(50))  # "wrap", "custodian", "direct"
    
    # Administration fees
    admin_fee_type = Column(SQLEnum(FeeTypeEnum), nullable=False)
    admin_base_fee = Column(Float, default=0)  # Annual base fee
    admin_percentage = Column(Float, default=0)  # Percentage of FUM
    
    # Tiered admin fees
    admin_fee_tiers = Column(JSON)  # Same format as fee_tiers
    
    # Transaction fees
    buy_fee = Column(Float, default=0)  # Per transaction
    sell_fee = Column(Float, default=0)  # Per transaction
    switch_fee = Column(Float, default=0)  # Per switch
    
    # Other charges
    account_fee_annual = Column(Float, default=0)
    reporting_fee = Column(Float, default=0)
    
    # Minimum/Maximum
    minimum_investment = Column(Float, default=0)
    minimum_balance = Column(Float, default=0)
    
    # Settings
    is_preferred = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Relationships
    firm = relationship("Firm", back_populates="portfolio_administration")


class HourlyRate(BaseModel):
    """
    Hourly rates for different staff levels
    """
    __tablename__ = "hourly_rates"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Rate identification
    staff_level = Column(String(50), nullable=False)  # e.g., "senior_adviser", "adviser", "paraplanner"
    description = Column(String(200))
    
    # Rates
    standard_rate = Column(Float, nullable=False)  # Standard hourly rate
    discounted_rate = Column(Float)  # Discounted rate for volume clients
    premium_rate = Column(Float)  # Premium rate for complex work
    
    # Cost to firm (for profitability analysis)
    cost_rate = Column(Float, default=0)
    
    # Settings
    is_active = Column(Boolean, default=True)
    effective_from = Column(DateTime)
    
    # Relationships
    firm = relationship("Firm", back_populates="hourly_rates")