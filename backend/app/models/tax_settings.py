"""
Comprehensive tax settings models for all tax-related configurations
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text
from sqlalchemy.orm import relationship
from .base import BaseModel


class FirmTaxSettings(BaseModel):
    """
    Comprehensive tax settings for a firm
    Captures all tax-related configurations in one place
    """
    __tablename__ = "firm_tax_settings"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, unique=True)
    
    # GST Settings
    gst_rate = Column(Float, default=15.0)  # GST rate as percentage
    gst_on_percentage_of_fee = Column(Float, default=70.0)  # % of fees subject to GST
    
    # Student Loan Settings
    student_loan_threshold = Column(Float, default=22828)  # Annual threshold
    student_loan_repayment_rate = Column(Float, default=12.0)  # Rate above threshold
    
    # Trust Tax Settings
    trust_tax_rate = Column(Float, default=33.0)  # Standard trust tax rate
    minor_beneficiary_tax_rate = Column(Float, default=33.0)  # Tax rate for minors
    
    # ESCT (Employer Superannuation Contribution Tax) Rates
    esct_rates = Column(JSON, default=lambda: [
        {"income_from": 0, "income_to": 16800, "rate": 10.5},
        {"income_from": 16801, "income_to": 57600, "rate": 17.5},
        {"income_from": 57601, "income_to": 84000, "rate": 30},
        {"income_from": 84001, "income_to": 216000, "rate": 33},
        {"income_from": 216001, "income_to": 999999999, "rate": 39}
    ])
    
    # Investment Tax Settings
    fif_tax_rate = Column(Float, default=5.0)  # Foreign Investment Fund deemed rate
    withholding_tax_rate = Column(Float, default=33.0)  # Default withholding tax
    
    # Other Settings
    is_active = Column(Boolean, default=True)
    effective_from = Column(DateTime)
    effective_to = Column(DateTime)
    
    # Relationships
    firm = relationship("Firm", back_populates="tax_settings")
    
    @classmethod
    def get_default_settings(cls):
        """Get default NZ tax settings"""
        return {
            "gst_rate": 15.0,
            "gst_on_percentage_of_fee": 70.0,
            "student_loan_threshold": 22828,
            "student_loan_repayment_rate": 12.0,
            "trust_tax_rate": 33.0,
            "minor_beneficiary_tax_rate": 33.0,
            "esct_rates": [
                {"income_from": 0, "income_to": 16800, "rate": 10.5},
                {"income_from": 16801, "income_to": 57600, "rate": 17.5},
                {"income_from": 57601, "income_to": 84000, "rate": 30},
                {"income_from": 84001, "income_to": 216000, "rate": 33},
                {"income_from": 216001, "income_to": 999999999, "rate": 39}
            ],
            "fif_tax_rate": 5.0,
            "withholding_tax_rate": 33.0
        }


class InvestmentTaxRegime(BaseModel):
    """
    Investment tax regime definitions
    """
    __tablename__ = "investment_tax_regimes"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Regime details
    regime_type = Column(String(50), nullable=False)  # PIE, FIF, Unit Trust, etc.
    name = Column(String(100), nullable=False)
    description = Column(Text)
    
    # Tax treatment
    tax_rates = Column(JSON)  # Different rates for different income levels
    tax_calculation_method = Column(String(50))  # "flat", "marginal", "deemed"
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    
    # Relationships
    firm = relationship("Firm", back_populates="investment_tax_regimes")