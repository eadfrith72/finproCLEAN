"""
Government benefits and entitlements models
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text
from sqlalchemy.orm import relationship
from .base import BaseModel
from datetime import datetime


class NZSuperannuation(BaseModel):
    """
    NZ Superannuation rates and settings
    """
    __tablename__ = "nz_superannuation"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Rate identification
    effective_date = Column(DateTime, nullable=False)
    rate_type = Column(String(50), nullable=False)  # "single_living_alone", "single_sharing", "married_both_qualify", etc.
    
    # Payment rates (after tax)
    weekly_rate = Column(Float, nullable=False)
    fortnightly_rate = Column(Float, nullable=False)
    annual_rate = Column(Float, nullable=False)
    
    # Gross rates (before tax)
    gross_weekly_rate = Column(Float)
    gross_annual_rate = Column(Float)
    
    # Tax code
    standard_tax_code = Column(String(10), default="M")  # M tax code is standard
    
    # Qualification criteria
    qualifying_age = Column(Integer, default=65)
    residency_years_required = Column(Integer, default=10)  # Years resident in NZ
    residency_years_after_50 = Column(Integer, default=5)  # Years resident after age 50
    
    # Settings
    is_current = Column(Boolean, default=True)
    is_projected = Column(Boolean, default=False)  # For future rate projections
    
    # Relationships
    firm = relationship("Firm", back_populates="nz_superannuation")
    
    @classmethod
    def get_current_rates(cls):
        """Get current NZ Super rates (as of 2024)"""
        # These are example rates - should be updated regularly
        return [
            {
                "rate_type": "single_living_alone",
                "weekly_rate": 496.37,
                "fortnightly_rate": 992.74,
                "annual_rate": 25811.24,
                "gross_annual_rate": 29513.00
            },
            {
                "rate_type": "single_sharing",
                "weekly_rate": 456.60,
                "fortnightly_rate": 913.20,
                "annual_rate": 23743.20,
                "gross_annual_rate": 27135.00
            },
            {
                "rate_type": "married_both_qualify",
                "weekly_rate": 379.20,  # Per person
                "fortnightly_rate": 758.40,
                "annual_rate": 19718.40,
                "gross_annual_rate": 22537.00
            },
            {
                "rate_type": "married_one_qualifies",
                "weekly_rate": 360.22,  # For the couple
                "fortnightly_rate": 720.44,
                "annual_rate": 18731.44,
                "gross_annual_rate": 21407.00
            }
        ]


class GovernmentBenefit(BaseModel):
    """
    Other government benefits and entitlements
    """
    __tablename__ = "government_benefits"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Benefit identification
    benefit_name = Column(String(100), nullable=False)  # e.g., "Working for Families", "Accommodation Supplement"
    benefit_type = Column(String(50), nullable=False)  # "income_tested", "universal", "age_based"
    
    # Eligibility criteria
    min_age = Column(Integer)
    max_age = Column(Integer)
    income_threshold = Column(Float)  # Maximum income to qualify
    asset_threshold = Column(Float)  # Maximum assets to qualify
    
    # Calculation rules (stored as JSON)
    # Different benefits have different calculation methods
    calculation_rules = Column(JSON)
    
    # Payment rates
    base_rate = Column(Float)
    max_rate = Column(Float)
    min_rate = Column(Float)
    
    # Abatement rules
    abatement_threshold = Column(Float)  # Income level where benefit starts reducing
    abatement_rate = Column(Float)  # Cents per dollar reduction
    
    # Settings
    is_active = Column(Boolean, default=True)
    effective_from = Column(DateTime)
    effective_to = Column(DateTime)
    
    # Additional info
    description = Column(Text)
    eligibility_notes = Column(Text)
    application_process = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="government_benefits")


class AccommodationSupplement(BaseModel):
    """
    Accommodation Supplement rates by area
    """
    __tablename__ = "accommodation_supplement"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Area identification
    area_code = Column(String(10), nullable=False)  # Area 1, 2, 3, 4
    area_name = Column(String(100))  # e.g., "Auckland Central"
    regions = Column(JSON)  # List of regions/cities in this area
    
    # Maximum rates by household type
    single_no_children = Column(Float)
    couple_no_children = Column(Float)
    single_one_child = Column(Float)
    single_two_plus_children = Column(Float)
    couple_one_child = Column(Float)
    couple_two_plus_children = Column(Float)
    
    # Income thresholds
    income_threshold_single = Column(Float)
    income_threshold_couple = Column(Float)
    income_threshold_with_children = Column(Float)
    
    # Cash asset thresholds
    cash_asset_threshold_single = Column(Float, default=8100)
    cash_asset_threshold_couple = Column(Float, default=16200)
    
    # Settings
    is_current = Column(Boolean, default=True)
    effective_date = Column(DateTime)
    
    # Relationships
    firm = relationship("Firm")


class WorkingForFamilies(BaseModel):
    """
    Working for Families tax credits
    """
    __tablename__ = "working_for_families"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Credit type
    credit_type = Column(String(50), nullable=False)  # "family_tax_credit", "in_work_tax_credit", etc.
    
    # Rates
    eldest_child_rate = Column(Float)  # Weekly rate for eldest child
    subsequent_child_rate = Column(Float)  # Weekly rate for each additional child
    
    # Work requirements
    min_hours_single = Column(Integer, default=20)  # Minimum hours per week
    min_hours_couple = Column(Integer, default=30)  # Combined hours for couples
    
    # Income thresholds and abatement
    full_entitlement_threshold = Column(Float, default=42700)  # Income below which full credit received
    abatement_rate = Column(Float, default=27)  # Cents per dollar above threshold
    
    # Settings
    is_current = Column(Boolean, default=True)
    effective_date = Column(DateTime)
    
    # Relationships
    firm = relationship("Firm")