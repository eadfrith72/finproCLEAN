"""
Education cost models for planning education expenses
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text
from sqlalchemy.orm import relationship
from .base import BaseModel


class EducationCost(BaseModel):
    """
    Education cost assumptions for different education levels
    """
    __tablename__ = "education_costs"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Education level
    education_level = Column(String(50), nullable=False)  # "primary", "secondary", "tertiary", "postgraduate"
    institution_type = Column(String(50), nullable=False)  # "public", "private", "integrated"
    
    # Costs (annual)
    tuition_fee = Column(Float, default=0)
    boarding_fee = Column(Float, default=0)  # If applicable
    uniform_cost = Column(Float, default=0)
    books_and_supplies = Column(Float, default=0)
    extracurricular_cost = Column(Float, default=0)
    transport_cost = Column(Float, default=0)
    other_costs = Column(Float, default=0)
    
    # Total annual cost (calculated or override)
    total_annual_cost = Column(Float, nullable=False)
    
    # Duration
    typical_duration_years = Column(Integer, nullable=False)  # e.g., 6 years for primary
    
    # Age ranges
    typical_start_age = Column(Integer)  # e.g., 5 for primary
    typical_end_age = Column(Integer)  # e.g., 11 for primary
    
    # Inflation assumption
    cost_inflation_rate = Column(Float, default=3.0)  # Annual % increase
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    
    # Geographic settings
    region = Column(String(100))  # e.g., "Auckland", "Wellington", "National"
    
    # Additional info
    description = Column(Text)
    notes = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="education_costs")
    
    def calculate_total_cost(self, start_year: int = 0, inflation_adjusted: bool = True) -> float:
        """Calculate total cost over the duration with inflation"""
        total = 0
        annual_cost = self.total_annual_cost
        
        for year in range(self.typical_duration_years):
            if inflation_adjusted and year + start_year > 0:
                # Apply inflation for future years
                inflated_cost = annual_cost * ((1 + self.cost_inflation_rate / 100) ** (year + start_year))
                total += inflated_cost
            else:
                total += annual_cost
        
        return total
    
    @classmethod
    def get_default_nz_costs(cls):
        """Get default NZ education costs"""
        return [
            {
                "education_level": "primary",
                "institution_type": "public",
                "total_annual_cost": 1500,
                "typical_duration_years": 6,
                "typical_start_age": 5,
                "typical_end_age": 11
            },
            {
                "education_level": "primary",
                "institution_type": "private",
                "total_annual_cost": 15000,
                "typical_duration_years": 6,
                "typical_start_age": 5,
                "typical_end_age": 11
            },
            {
                "education_level": "secondary",
                "institution_type": "public",
                "total_annual_cost": 2500,
                "typical_duration_years": 7,
                "typical_start_age": 11,
                "typical_end_age": 18
            },
            {
                "education_level": "secondary",
                "institution_type": "private",
                "total_annual_cost": 25000,
                "typical_duration_years": 7,
                "typical_start_age": 11,
                "typical_end_age": 18
            },
            {
                "education_level": "tertiary",
                "institution_type": "public",
                "total_annual_cost": 12000,
                "typical_duration_years": 3,
                "typical_start_age": 18,
                "typical_end_age": 21
            }
        ]


class EducationPlan(BaseModel):
    """
    Education plans for specific family members
    """
    __tablename__ = "education_plans"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=False)
    
    # Education details
    plan_name = Column(String(200))  # e.g., "Sarah's University Fund"
    education_cost_id = Column(Integer, ForeignKey("education_costs.id"))
    
    # Custom costs (override defaults)
    custom_annual_cost = Column(Float)
    custom_duration_years = Column(Integer)
    
    # Timing
    expected_start_age = Column(Integer)
    expected_start_year = Column(Integer)  # Actual year, e.g., 2030
    
    # Funding plan
    current_savings = Column(Float, default=0)
    monthly_contribution = Column(Float, default=0)
    lump_sum_contributions = Column(JSON)  # [{"year": 2025, "amount": 10000}, ...]
    
    # Investment assumptions
    expected_return_rate = Column(Float, default=6.0)  # Annual %
    
    # Settings
    is_active = Column(Boolean, default=True)
    include_in_projections = Column(Boolean, default=True)
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client")
    family_member = relationship("FamilyMember")
    education_cost = relationship("EducationCost")