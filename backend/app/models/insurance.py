"""
Insurance models for firm-specific insurance configurations and assumptions
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text, Enum as SQLEnum
from sqlalchemy.orm import relationship
from .base import BaseModel
import enum


class InsuranceTypeEnum(enum.Enum):
    """Types of insurance"""
    LIFE = "life"
    TRAUMA = "trauma"
    TPD = "total_permanent_disability"
    INCOME_PROTECTION = "income_protection"
    HEALTH = "health"
    MORTGAGE_PROTECTION = "mortgage_protection"
    KEY_PERSON = "key_person"


class InsuranceAssumption(BaseModel):
    """
    Insurance assumptions for premium calculations and projections
    """
    __tablename__ = "insurance_assumptions"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Insurance type
    insurance_type = Column(SQLEnum(InsuranceTypeEnum), nullable=False)
    
    # Base premium rates by age band (stored as JSON)
    # Format: [{"min_age": 20, "max_age": 29, "rate_per_1000": 1.5}, ...]
    base_premium_rates = Column(JSON, nullable=False)
    
    # Annual premium increase assumptions
    premium_increase_rate = Column(Float, default=5.0)  # Annual % increase
    age_based_increase_rate = Column(Float, default=7.0)  # Additional % per year of age
    
    # Loading factors
    smoker_loading = Column(Float, default=50.0)  # % additional for smokers
    poor_health_loading = Column(Float, default=30.0)  # % additional for poor health
    dangerous_occupation_loading = Column(Float, default=25.0)  # % additional
    family_history_loading = Column(Float, default=20.0)  # % additional for family history
    
    # Gender factors (multiplier on base rate)
    male_factor = Column(Float, default=1.0)
    female_factor = Column(Float, default=0.8)  # Typically lower for life insurance
    
    # Policy features
    max_cover_age = Column(Integer, default=65)  # Maximum age for new cover
    expiry_age = Column(Integer, default=70)  # When cover typically expires
    benefit_period_options = Column(JSON)  # For income protection: [2, 5, "to_age_65"]
    waiting_period_options = Column(JSON)  # For income protection: [30, 60, 90] days
    
    # Commission structure
    initial_commission_rate = Column(Float, default=0)  # % of first year premium
    renewal_commission_rate = Column(Float, default=0)  # % of renewal premiums
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    
    # Provider information
    provider_name = Column(String(100))
    product_name = Column(String(200))
    
    # Additional info
    description = Column(Text)
    underwriting_notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="insurance_assumptions")
    
    def calculate_premium(self, age: int, sum_insured: float, gender: str = "male", 
                         is_smoker: bool = False, health_status: str = "good") -> dict:
        """Calculate insurance premium based on assumptions"""
        # Find base rate for age
        base_rate = 0
        if self.base_premium_rates:
            for rate_band in self.base_premium_rates:
                if rate_band.get("min_age", 0) <= age <= rate_band.get("max_age", 100):
                    base_rate = rate_band.get("rate_per_1000", 0)
                    break
        
        # Calculate base premium
        base_premium = (sum_insured / 1000) * base_rate
        
        # Apply gender factor
        gender_factor = self.male_factor if gender.lower() == "male" else self.female_factor
        premium = base_premium * gender_factor
        
        # Apply loadings
        total_loading = 0
        loadings_applied = []
        
        if is_smoker:
            total_loading += self.smoker_loading
            loadings_applied.append(f"Smoker: {self.smoker_loading}%")
        
        if health_status == "poor":
            total_loading += self.poor_health_loading
            loadings_applied.append(f"Poor health: {self.poor_health_loading}%")
        
        # Apply total loading
        premium = premium * (1 + total_loading / 100)
        
        return {
            "annual_premium": round(premium, 2),
            "monthly_premium": round(premium / 12, 2),
            "base_rate_per_1000": base_rate,
            "gender_factor": gender_factor,
            "total_loading_percentage": total_loading,
            "loadings_applied": loadings_applied
        }


class InsuranceProvider(BaseModel):
    """
    Insurance provider configurations
    """
    __tablename__ = "insurance_providers"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Provider details
    provider_name = Column(String(100), nullable=False)
    provider_code = Column(String(20))
    contact_phone = Column(String(50))
    contact_email = Column(String(100))
    website = Column(String(200))
    
    # Commission agreements
    life_initial_commission = Column(Float, default=0)
    life_renewal_commission = Column(Float, default=0)
    trauma_initial_commission = Column(Float, default=0)
    trauma_renewal_commission = Column(Float, default=0)
    income_protection_initial_commission = Column(Float, default=0)
    income_protection_renewal_commission = Column(Float, default=0)
    
    # Clawback terms
    clawback_period_months = Column(Integer, default=24)
    clawback_schedule = Column(JSON)  # [{"months": 12, "percentage": 100}, {"months": 24, "percentage": 50}]
    
    # Service standards
    underwriting_turnaround_days = Column(Integer)
    claims_turnaround_days = Column(Integer)
    
    # Settings
    is_preferred = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Agreement details
    agreement_start_date = Column(DateTime)
    agreement_end_date = Column(DateTime)
    agreement_notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="insurance_providers")


class InsuranceNeed(BaseModel):
    """
    Insurance needs analysis for clients
    """
    __tablename__ = "insurance_needs"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    family_member_id = Column(Integer, ForeignKey("family_members.id"))
    
    # Need identification
    insurance_type = Column(SQLEnum(InsuranceTypeEnum), nullable=False)
    purpose = Column(String(200))  # "income replacement", "mortgage protection", etc.
    
    # Need calculation
    sum_insured_required = Column(Float, nullable=False)
    calculation_method = Column(String(100))  # "income_multiple", "debt_coverage", "human_life_value"
    calculation_details = Column(JSON)  # Store calculation inputs and methodology
    
    # Existing coverage
    existing_sum_insured = Column(Float, default=0)
    existing_premium = Column(Float, default=0)
    existing_provider = Column(String(100))
    existing_policy_number = Column(String(50))
    
    # Gap analysis
    coverage_gap = Column(Float)  # Required - Existing
    
    # Recommendations
    recommended_sum_insured = Column(Float)
    recommended_provider_id = Column(Integer, ForeignKey("insurance_providers.id"))
    estimated_premium = Column(Float)
    
    # Status
    analysis_date = Column(DateTime)
    review_date = Column(DateTime)
    is_implemented = Column(Boolean, default=False)
    implementation_date = Column(DateTime)
    
    # Notes
    notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client")
    family_member = relationship("FamilyMember")
    recommended_provider = relationship("InsuranceProvider")