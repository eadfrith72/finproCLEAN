"""
Tax management API endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.core.database import get_db
from app.core.auth import get_current_user, get_current_firm_admin
from app.models import User, PersonalTaxRate, CorporateTaxRate, TaxScenario, FirmTaxSettings
from pydantic import BaseModel, Field

router = APIRouter()


# Request/Response Schemas
class TaxBracket(BaseModel):
    min: float = Field(..., description="Minimum income for this bracket")
    max: float = Field(..., description="Maximum income for this bracket (use float('inf') for no limit)")
    rate: float = Field(..., description="Tax rate percentage for this bracket")


class PersonalTaxRateRequest(BaseModel):
    name: str
    tax_year: int
    country: str = "NZ"
    tax_brackets: List[TaxBracket]
    acc_levy_rate: float = 1.39
    is_active: bool = True
    is_default: bool = False
    effective_from: Optional[datetime] = None
    effective_to: Optional[datetime] = None
    description: Optional[str] = None


class PersonalTaxRateResponse(BaseModel):
    id: int
    firm_id: int
    name: str
    tax_year: int
    country: str
    tax_brackets: List[dict]
    acc_levy_rate: float
    is_active: bool
    is_default: bool
    effective_from: Optional[datetime]
    effective_to: Optional[datetime]
    description: Optional[str]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class TaxCalculationRequest(BaseModel):
    annual_income: float
    tax_rate_id: Optional[int] = None


class TaxCalculationResponse(BaseModel):
    gross_income: float
    income_tax: float
    acc_levy: float
    total_tax: float
    net_income: float
    effective_rate: float
    tax_brackets_applied: List[dict]


# Personal Tax Rate Endpoints
@router.get("/personal-rates", response_model=List[PersonalTaxRateResponse])
def get_personal_tax_rates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    active_only: bool = True
):
    """Get all personal tax rates for the firm"""
    query = db.query(PersonalTaxRate).filter(PersonalTaxRate.firm_id == current_user.firm_id)
    
    if active_only:
        query = query.filter(PersonalTaxRate.is_active == True)
    
    return query.order_by(PersonalTaxRate.tax_year.desc(), PersonalTaxRate.name).all()


@router.get("/personal-rates/{rate_id}", response_model=PersonalTaxRateResponse)
def get_personal_tax_rate(
    rate_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a specific personal tax rate"""
    rate = db.query(PersonalTaxRate).filter(
        PersonalTaxRate.id == rate_id,
        PersonalTaxRate.firm_id == current_user.firm_id
    ).first()
    
    if not rate:
        raise HTTPException(status_code=404, detail="Tax rate not found")
    
    return rate


@router.post("/personal-rates", response_model=PersonalTaxRateResponse)
def create_personal_tax_rate(
    rate_data: PersonalTaxRateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Create a new personal tax rate"""
    # If setting as default, unset other defaults
    if rate_data.is_default:
        db.query(PersonalTaxRate).filter(
            PersonalTaxRate.firm_id == current_user.firm_id,
            PersonalTaxRate.is_default == True
        ).update({"is_default": False})
    
    # Convert tax brackets to proper format
    tax_brackets = [bracket.dict() for bracket in rate_data.tax_brackets]
    
    tax_rate = PersonalTaxRate(
        firm_id=current_user.firm_id,
        name=rate_data.name,
        tax_year=rate_data.tax_year,
        country=rate_data.country,
        tax_brackets=tax_brackets,
        acc_levy_rate=rate_data.acc_levy_rate,
        is_active=rate_data.is_active,
        is_default=rate_data.is_default,
        effective_from=rate_data.effective_from,
        effective_to=rate_data.effective_to,
        description=rate_data.description
    )
    
    db.add(tax_rate)
    db.commit()
    db.refresh(tax_rate)
    
    return tax_rate


@router.put("/personal-rates/{rate_id}", response_model=PersonalTaxRateResponse)
def update_personal_tax_rate(
    rate_id: int,
    rate_data: PersonalTaxRateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update a personal tax rate"""
    tax_rate = db.query(PersonalTaxRate).filter(
        PersonalTaxRate.id == rate_id,
        PersonalTaxRate.firm_id == current_user.firm_id
    ).first()
    
    if not tax_rate:
        raise HTTPException(status_code=404, detail="Tax rate not found")
    
    # If setting as default, unset other defaults
    if rate_data.is_default and not tax_rate.is_default:
        db.query(PersonalTaxRate).filter(
            PersonalTaxRate.firm_id == current_user.firm_id,
            PersonalTaxRate.is_default == True,
            PersonalTaxRate.id != rate_id
        ).update({"is_default": False})
    
    # Update fields
    tax_rate.name = rate_data.name
    tax_rate.tax_year = rate_data.tax_year
    tax_rate.country = rate_data.country
    tax_rate.tax_brackets = [bracket.dict() for bracket in rate_data.tax_brackets]
    tax_rate.acc_levy_rate = rate_data.acc_levy_rate
    tax_rate.is_active = rate_data.is_active
    tax_rate.is_default = rate_data.is_default
    tax_rate.effective_from = rate_data.effective_from
    tax_rate.effective_to = rate_data.effective_to
    tax_rate.description = rate_data.description
    
    db.commit()
    db.refresh(tax_rate)
    
    return tax_rate


@router.delete("/personal-rates/{rate_id}")
def delete_personal_tax_rate(
    rate_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Delete a personal tax rate"""
    tax_rate = db.query(PersonalTaxRate).filter(
        PersonalTaxRate.id == rate_id,
        PersonalTaxRate.firm_id == current_user.firm_id
    ).first()
    
    if not tax_rate:
        raise HTTPException(status_code=404, detail="Tax rate not found")
    
    db.delete(tax_rate)
    db.commit()
    
    return {"message": "Tax rate deleted successfully"}


@router.post("/personal-rates/calculate", response_model=TaxCalculationResponse)
def calculate_personal_tax(
    request: TaxCalculationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Calculate tax based on income and tax rate"""
    # Get the tax rate to use
    if request.tax_rate_id:
        tax_rate = db.query(PersonalTaxRate).filter(
            PersonalTaxRate.id == request.tax_rate_id,
            PersonalTaxRate.firm_id == current_user.firm_id
        ).first()
    else:
        # Use the default rate
        tax_rate = db.query(PersonalTaxRate).filter(
            PersonalTaxRate.firm_id == current_user.firm_id,
            PersonalTaxRate.is_default == True,
            PersonalTaxRate.is_active == True
        ).first()
    
    if not tax_rate:
        raise HTTPException(status_code=404, detail="No tax rate found")
    
    # Calculate tax
    result = tax_rate.calculate_tax(request.annual_income)
    
    # Add bracket details
    brackets_applied = []
    remaining_income = request.annual_income
    
    for bracket in tax_rate.tax_brackets:
        if remaining_income <= 0:
            break
        
        bracket_min = bracket.get("min", 0)
        bracket_max = bracket.get("max", float('inf'))
        bracket_rate = bracket.get("rate", 0)
        
        if request.annual_income > bracket_min:
            taxable_in_bracket = min(remaining_income, bracket_max - bracket_min)
            if request.annual_income <= bracket_max:
                taxable_in_bracket = request.annual_income - bracket_min
            
            tax_in_bracket = taxable_in_bracket * (bracket_rate / 100)
            
            brackets_applied.append({
                "bracket": f"${bracket_min:,.0f} - ${bracket_max:,.0f}" if bracket_max != float('inf') else f"${bracket_min:,.0f}+",
                "rate": bracket_rate,
                "taxable_amount": taxable_in_bracket,
                "tax_amount": tax_in_bracket
            })
            
            remaining_income -= taxable_in_bracket
    
    result["tax_brackets_applied"] = brackets_applied
    
    return result


@router.post("/personal-rates/create-defaults")
def create_default_personal_tax_rates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Create default NZ personal tax rates for the current year"""
    try:
        # Check if defaults already exist
        existing = db.query(PersonalTaxRate).filter(
            PersonalTaxRate.firm_id == current_user.firm_id
        ).first()
        
        if existing:
            raise HTTPException(status_code=400, detail="Tax rates already exist for this firm")
        
        # Create default 2024 rates
        current_year = datetime.now().year
        default_rate = PersonalTaxRate(
            firm_id=current_user.firm_id,
            name=f"{current_year} NZ Personal Tax Rates",
            tax_year=current_year,
            country="NZ",
            tax_brackets=PersonalTaxRate.get_default_nz_brackets(current_year),
            acc_levy_rate=1.39,
            is_active=True,
            is_default=True,
            description="Standard New Zealand personal income tax rates"
        )
        
        db.add(default_rate)
        
        # Create default corporate tax rates
        corporate_rate = CorporateTaxRate(
            firm_id=current_user.firm_id,
            name=f"{current_year} NZ Corporate Tax Rates",
            tax_year=current_year,
            country="NZ",
            company_tax_rate=28.0,
            imputation_credit_rate=28.0,
            resident_withholding_tax=33.0,
            pie_tax_rates={
                "10.5": 10.5,
                "17.5": 17.5,
                "28": 28.0
            },
            is_active=True,
            is_default=True
        )
        db.add(corporate_rate)
        
        # Create comprehensive tax settings
        tax_settings = FirmTaxSettings(
            firm_id=current_user.firm_id,
            **FirmTaxSettings.get_default_settings()
        )
        db.add(tax_settings)
        
        db.commit()
        
        return {"message": "Default tax rates and settings created successfully"}
    except Exception as e:
        import traceback
        print(f"Error in create_default_personal_tax_rates: {str(e)}")
        print(traceback.format_exc())
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")