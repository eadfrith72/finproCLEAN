"""
Tax-related models for firm-specific tax configurations
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text
from sqlalchemy.orm import relationship
from .base import BaseModel


class PersonalTaxRate(BaseModel):
    """
    Personal income tax rates with brackets
    Allows firms to configure tax tables for different years
    """
    __tablename__ = "personal_tax_rates"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Identification
    name = Column(String(100), nullable=False)  # e.g., "2024 Personal Tax Rates"
    tax_year = Column(Integer, nullable=False)  # e.g., 2024
    country = Column(String(3), default="NZ")  # Country code
    
    # Tax brackets stored as JSON array
    # Format: [{"min": 0, "max": 14000, "rate": 10.5}, {"min": 14001, "max": 48000, "rate": 17.5}, ...]
    tax_brackets = Column(JSON, nullable=False)
    
    # Additional rates
    acc_levy_rate = Column(Float, default=1.39)  # ACC levy percentage
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)  # Default for firm
    effective_from = Column(DateTime)
    effective_to = Column(DateTime)
    
    # Metadata
    description = Column(Text)
    
    # Relationships
    firm = relationship("Firm", back_populates="personal_tax_rates")
    
    def calculate_tax(self, annual_income: float) -> dict:
        """Calculate tax based on income using the tax brackets"""
        if not self.tax_brackets:
            return {"tax": 0, "net_income": annual_income, "effective_rate": 0}
        
        total_tax = 0
        remaining_income = annual_income
        
        for bracket in self.tax_brackets:
            if remaining_income <= 0:
                break
                
            bracket_min = bracket.get("min", 0)
            bracket_max = bracket.get("max", 999999999)
            bracket_rate = bracket.get("rate", 0) / 100  # Convert percentage to decimal
            
            if annual_income > bracket_min:
                taxable_in_bracket = min(remaining_income, bracket_max - bracket_min)
                if annual_income <= bracket_max:
                    taxable_in_bracket = annual_income - bracket_min
                
                tax_in_bracket = taxable_in_bracket * bracket_rate
                total_tax += tax_in_bracket
                remaining_income -= taxable_in_bracket
        
        # Add ACC levy
        acc_levy = annual_income * (self.acc_levy_rate / 100)
        total_tax += acc_levy
        
        net_income = annual_income - total_tax
        effective_rate = (total_tax / annual_income * 100) if annual_income > 0 else 0
        
        return {
            "gross_income": annual_income,
            "income_tax": total_tax - acc_levy,
            "acc_levy": acc_levy,
            "total_tax": total_tax,
            "net_income": net_income,
            "effective_rate": round(effective_rate, 2)
        }
    
    @classmethod
    def get_default_nz_brackets(cls, year: int = 2024):
        """Get default NZ tax brackets for a given year"""
        # Current NZ tax brackets (as of 2024)
        if year >= 2024:
            return [
                {"min": 0, "max": 14000, "rate": 10.5},
                {"min": 14001, "max": 48000, "rate": 17.5},
                {"min": 48001, "max": 70000, "rate": 30},
                {"min": 70001, "max": 180000, "rate": 33},
                {"min": 180001, "max": 999999999, "rate": 39}
            ]
        else:
            # Historical rates can be added here
            return [
                {"min": 0, "max": 14000, "rate": 10.5},
                {"min": 14001, "max": 48000, "rate": 17.5},
                {"min": 48001, "max": 70000, "rate": 30},
                {"min": 70001, "max": 999999999, "rate": 33}
            ]


class CorporateTaxRate(BaseModel):
    """
    Corporate/Company tax rates
    """
    __tablename__ = "corporate_tax_rates"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    
    # Identification
    name = Column(String(100), nullable=False)  # e.g., "2024 Company Tax Rate"
    tax_year = Column(Integer, nullable=False)
    country = Column(String(3), default="NZ")
    
    # Rates
    company_tax_rate = Column(Float, nullable=False)  # e.g., 28%
    imputation_credit_rate = Column(Float)  # e.g., 28%
    resident_withholding_tax = Column(Float, default=33)  # RWT rate
    
    # PIE rates
    pie_tax_rates = Column(JSON)  # {"10.5": 10.5, "17.5": 17.5, "28": 28}
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    
    # Relationships
    firm = relationship("Firm", back_populates="corporate_tax_rates")


class TaxScenario(BaseModel):
    """
    Tax scenarios for modeling different tax situations
    """
    __tablename__ = "tax_scenarios"
    
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"))
    
    # Scenario details
    name = Column(String(100), nullable=False)
    description = Column(Text)
    scenario_type = Column(String(50))  # "current", "proposed", "retirement"
    
    # Tax settings for this scenario
    personal_tax_rate_id = Column(Integer, ForeignKey("personal_tax_rates.id"))
    corporate_tax_rate_id = Column(Integer, ForeignKey("corporate_tax_rates.id"))
    
    # Override rates
    custom_tax_rate = Column(Float)  # Override percentage
    marginal_tax_rate = Column(Float)  # For simplified calculations
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client")
    personal_tax_rate = relationship("PersonalTaxRate")
    corporate_tax_rate = relationship("CorporateTaxRate")