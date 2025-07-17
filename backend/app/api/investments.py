"""
API endpoints for investment management
"""
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
import csv
import io
import logging
from datetime import datetime
from app.core.database import get_db
from app.core.auth import get_current_active_user
from app.middleware.auth import get_firm_filtered_query
from app.models import (
    User, 
    AssetClass, 
    ApprovedInvestment, 
    ModelPortfolio,
    RiskProfile,
    PortfolioInvestmentSelection,
    AssetTypeEnum
)
from app.schemas.investments import (
    AssetClassCreate,
    AssetClassUpdate,
    AssetClassResponse,
    ApprovedInvestmentCreate,
    ApprovedInvestmentUpdate,
    ApprovedInvestmentResponse,
    ModelPortfolioCreate,
    ModelPortfolioUpdate,
    ModelPortfolioResponse,
    AssetAllocationItem,
    PortfolioInvestmentSelectionCreate,
    PortfolioInvestmentSelectionUpdate,
    PortfolioInvestmentSelectionResponse,
    ModelPortfolioWithSelectionsResponse,
    PortfolioAllocationDetailsResponse,
    PortfolioAllocationDetail
)

logger = logging.getLogger(__name__)

router = APIRouter()


# Asset Class Endpoints
@router.get("/asset-classes", response_model=List[AssetClassResponse])
def get_asset_classes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    skip: int = 0,
    limit: int = 100,
    is_active: Optional[bool] = None
):
    """Get all asset classes for the firm"""
    query = db.query(AssetClass).filter(AssetClass.firm_id == current_user.firm_id)
    
    if is_active is not None:
        query = query.filter(AssetClass.is_active == is_active)
    
    query = query.order_by(AssetClass.display_order, AssetClass.name)
    
    return query.offset(skip).limit(limit).all()


@router.post("/asset-classes", response_model=AssetClassResponse)
def create_asset_class(
    asset_class: AssetClassCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new asset class"""
    # Check if code already exists for this firm
    existing = db.query(AssetClass).filter(
        AssetClass.firm_id == current_user.firm_id,
        AssetClass.code == asset_class.code
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Asset class code already exists")
    
    # Validate defensive/growth percentages
    total_percentage = asset_class.defensive_percentage + asset_class.growth_percentage
    if abs(total_percentage - 100) > 0.01:  # Allow small floating point differences
        raise HTTPException(
            status_code=400, 
            detail=f"Defensive and growth percentages must sum to 100%, got {total_percentage}%"
        )
    
    db_asset_class = AssetClass(
        firm_id=current_user.firm_id,
        **asset_class.dict()
    )
    db.add(db_asset_class)
    db.commit()
    db.refresh(db_asset_class)
    
    return db_asset_class


@router.put("/asset-classes/{asset_class_id}", response_model=AssetClassResponse)
def update_asset_class(
    asset_class_id: int,
    asset_class_update: AssetClassUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an asset class"""
    asset_class = db.query(AssetClass).filter(
        AssetClass.id == asset_class_id,
        AssetClass.firm_id == current_user.firm_id
    ).first()
    
    if not asset_class:
        raise HTTPException(status_code=404, detail="Asset class not found")
    
    update_data = asset_class_update.dict(exclude_unset=True)
    
    # If updating percentages, validate they sum to 100
    if 'defensive_percentage' in update_data or 'growth_percentage' in update_data:
        defensive = update_data.get('defensive_percentage', asset_class.defensive_percentage)
        growth = update_data.get('growth_percentage', asset_class.growth_percentage)
        total = defensive + growth
        
        if abs(total - 100) > 0.01:
            raise HTTPException(
                status_code=400,
                detail=f"Defensive and growth percentages must sum to 100%, got {total}%"
            )
    
    for field, value in update_data.items():
        setattr(asset_class, field, value)
    
    db.commit()
    db.refresh(asset_class)
    
    return asset_class


@router.delete("/asset-classes/{asset_class_id}")
def delete_asset_class(
    asset_class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete an asset class"""
    asset_class = db.query(AssetClass).filter(
        AssetClass.id == asset_class_id,
        AssetClass.firm_id == current_user.firm_id
    ).first()
    
    if not asset_class:
        raise HTTPException(status_code=404, detail="Asset class not found")
    
    # Check if asset class is used in any approved investments or portfolios
    if db.query(ApprovedInvestment).filter(
        ApprovedInvestment.asset_class_id == asset_class_id
    ).first():
        raise HTTPException(
            status_code=400, 
            detail="Cannot delete asset class that is used by approved investments"
        )
    
    db.delete(asset_class)
    db.commit()
    
    return {"message": "Asset class deleted successfully"}


# Approved Investment Endpoints
@router.get("/approved-investments", response_model=List[ApprovedInvestmentResponse])
def get_approved_investments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    skip: int = 0,
    limit: int = 100,
    is_active: Optional[bool] = None,
    asset_class_id: Optional[int] = None,
    provider: Optional[str] = None,
    product_type: Optional[str] = None
):
    """Get all approved investments for the firm"""
    query = db.query(ApprovedInvestment).filter(
        ApprovedInvestment.firm_id == current_user.firm_id
    )
    
    if is_active is not None:
        query = query.filter(ApprovedInvestment.is_active == is_active)
    
    if asset_class_id:
        query = query.filter(ApprovedInvestment.asset_class_id == asset_class_id)
    
    if provider:
        query = query.filter(ApprovedInvestment.provider.ilike(f"%{provider}%"))
    
    if product_type:
        query = query.filter(ApprovedInvestment.product_type == product_type)
    
    query = query.order_by(ApprovedInvestment.provider, ApprovedInvestment.product_name)
    
    return query.offset(skip).limit(limit).all()


@router.post("/approved-investments", response_model=ApprovedInvestmentResponse)
def create_approved_investment(
    investment: ApprovedInvestmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new approved investment"""
    # Verify asset class belongs to firm if specified
    if investment.asset_class_id:
        asset_class = db.query(AssetClass).filter(
            AssetClass.id == investment.asset_class_id,
            AssetClass.firm_id == current_user.firm_id
        ).first()
        
        if not asset_class:
            raise HTTPException(status_code=404, detail="Asset class not found")
    
    db_investment = ApprovedInvestment(
        firm_id=current_user.firm_id,
        **investment.dict()
    )
    db.add(db_investment)
    db.commit()
    db.refresh(db_investment)
    
    return db_investment


@router.put("/approved-investments/{investment_id}", response_model=ApprovedInvestmentResponse)
def update_approved_investment(
    investment_id: int,
    investment_update: ApprovedInvestmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an approved investment"""
    investment = db.query(ApprovedInvestment).filter(
        ApprovedInvestment.id == investment_id,
        ApprovedInvestment.firm_id == current_user.firm_id
    ).first()
    
    if not investment:
        raise HTTPException(status_code=404, detail="Investment not found")
    
    update_data = investment_update.dict(exclude_unset=True)
    
    # Verify new asset class if updating
    if 'asset_class_id' in update_data and update_data['asset_class_id']:
        asset_class = db.query(AssetClass).filter(
            AssetClass.id == update_data['asset_class_id'],
            AssetClass.firm_id == current_user.firm_id
        ).first()
        
        if not asset_class:
            raise HTTPException(status_code=404, detail="Asset class not found")
    
    for field, value in update_data.items():
        setattr(investment, field, value)
    
    db.commit()
    db.refresh(investment)
    
    return investment


@router.delete("/approved-investments/{investment_id}")
def delete_approved_investment(
    investment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete an approved investment"""
    investment = db.query(ApprovedInvestment).filter(
        ApprovedInvestment.id == investment_id,
        ApprovedInvestment.firm_id == current_user.firm_id
    ).first()
    
    if not investment:
        raise HTTPException(status_code=404, detail="Investment not found")
    
    db.delete(investment)
    db.commit()
    
    return {"message": "Investment deleted successfully"}


# Model Portfolio Endpoints
@router.get("/model-portfolios", response_model=List[ModelPortfolioResponse])
def get_model_portfolios(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    skip: int = 0,
    limit: int = 100,
    is_active: Optional[bool] = None,
    risk_profile_id: Optional[int] = None
):
    """Get all model portfolios for the firm"""
    query = db.query(ModelPortfolio).filter(
        ModelPortfolio.firm_id == current_user.firm_id
    )
    
    if is_active is not None:
        query = query.filter(ModelPortfolio.is_active == is_active)
    
    if risk_profile_id:
        query = query.filter(ModelPortfolio.risk_profile_id == risk_profile_id)
    
    query = query.order_by(ModelPortfolio.name)
    
    return query.offset(skip).limit(limit).all()


@router.post("/model-portfolios", response_model=ModelPortfolioResponse)
def create_model_portfolio(
    portfolio: ModelPortfolioCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new model portfolio"""
    # Verify risk profile belongs to firm if specified
    if portfolio.risk_profile_id:
        risk_profile = db.query(RiskProfile).filter(
            RiskProfile.id == portfolio.risk_profile_id,
            RiskProfile.firm_id == current_user.firm_id
        ).first()
        
        if not risk_profile:
            raise HTTPException(status_code=404, detail="Risk profile not found")
    
    # Validate asset allocation
    if portfolio.asset_allocation:
        total_allocation = sum(item.allocation for item in portfolio.asset_allocation)
        if abs(total_allocation - 100) > 0.01:
            raise HTTPException(
                status_code=400,
                detail=f"Asset allocations must sum to 100%, got {total_allocation}%"
            )
        
        # Verify all asset classes exist and belong to firm
        for item in portfolio.asset_allocation:
            asset_class = db.query(AssetClass).filter(
                AssetClass.id == item.asset_class_id,
                AssetClass.firm_id == current_user.firm_id
            ).first()
            
            if not asset_class:
                raise HTTPException(
                    status_code=404, 
                    detail=f"Asset class with id {item.asset_class_id} not found"
                )
    
    db_portfolio = ModelPortfolio(
        firm_id=current_user.firm_id,
        **portfolio.dict()
    )
    db.add(db_portfolio)
    db.commit()
    db.refresh(db_portfolio)
    
    return db_portfolio


@router.put("/model-portfolios/{portfolio_id}", response_model=ModelPortfolioResponse)
def update_model_portfolio(
    portfolio_id: int,
    portfolio_update: ModelPortfolioUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update a model portfolio"""
    portfolio = db.query(ModelPortfolio).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    update_data = portfolio_update.dict(exclude_unset=True)
    
    # Validate new risk profile if updating
    if 'risk_profile_id' in update_data and update_data['risk_profile_id']:
        risk_profile = db.query(RiskProfile).filter(
            RiskProfile.id == update_data['risk_profile_id'],
            RiskProfile.firm_id == current_user.firm_id
        ).first()
        
        if not risk_profile:
            raise HTTPException(status_code=404, detail="Risk profile not found")
    
    # Validate asset allocation if updating
    if 'asset_allocation' in update_data and update_data['asset_allocation']:
        total_allocation = sum(item.allocation for item in update_data['asset_allocation'])
        if abs(total_allocation - 100) > 0.01:
            raise HTTPException(
                status_code=400,
                detail=f"Asset allocations must sum to 100%, got {total_allocation}%"
            )
        
        # Verify all asset classes exist and belong to firm
        for item in update_data['asset_allocation']:
            asset_class = db.query(AssetClass).filter(
                AssetClass.id == item.asset_class_id,
                AssetClass.firm_id == current_user.firm_id
            ).first()
            
            if not asset_class:
                raise HTTPException(
                    status_code=404,
                    detail=f"Asset class with id {item.asset_class_id} not found"
                )
    
    for field, value in update_data.items():
        setattr(portfolio, field, value)
    
    db.commit()
    db.refresh(portfolio)
    
    return portfolio


@router.delete("/model-portfolios/{portfolio_id}")
def delete_model_portfolio(
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete a model portfolio"""
    portfolio = db.query(ModelPortfolio).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    # Check if this model portfolio is being used by any client portfolios
    from app.models.investments import ClientPortfolio
    in_use_count = db.query(ClientPortfolio).filter(
        ClientPortfolio.model_portfolio_id == portfolio_id
    ).count()
    
    if in_use_count > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot delete this model portfolio. It is currently being used by {in_use_count} client portfolio{'s' if in_use_count > 1 else ''}. Please remove it from all client portfolios before deleting."
        )
    
    # Check if this model portfolio is referenced in any recommendations
    from app.models.investments import ClientPortfolioRecommendation
    recommendation_count = db.query(ClientPortfolioRecommendation).filter(
        ClientPortfolioRecommendation.model_portfolio_id == portfolio_id
    ).count()
    
    if recommendation_count > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete this model portfolio. It has been used in {recommendation_count} client recommendation{'s' if recommendation_count > 1 else ''}."
        )
    
    db.delete(portfolio)
    db.commit()
    
    return {"message": "Portfolio deleted successfully"}


# CSV Import Endpoints
@router.post("/approved-investments/import/preview")
async def preview_investment_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Preview CSV import data without saving to database.
    Returns parsed data and validation errors.
    """
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV")
    
    try:
        # Read the CSV file
        contents = await file.read()
        text = contents.decode('utf-8')
        
        # Define the expected column headers based on the old FinPro export format
        fieldnames = [
            'Code', 'Name', 'Type', 'Tax Treatment', 'Currency', 
            'Asset Class code', 'Asset Class name', 'Sub-category', 
            'Website', 'Description', 'Fund size', 'Management fee', 
            'Other fees', 'Buy Spread', 'Sell Spread', 'Update date',
            'Maturity date', 'Interest rate', 'Credit rating'
        ]
        
        csv_reader = csv.DictReader(io.StringIO(text), fieldnames=fieldnames)
        
        # Get existing asset classes for mapping
        asset_classes = db.query(AssetClass).filter(
            AssetClass.firm_id == current_user.firm_id
        ).all()
        asset_class_map = {ac.code: ac for ac in asset_classes}
        
        # Process rows
        preview_data = []
        errors = []
        row_num = 0
        
        for row in csv_reader:
            row_num += 1
            try:
                # Map CSV columns to model fields
                investment_data = _map_csv_row_to_investment(row, asset_class_map)
                
                # Validate the data
                validation_errors = _validate_investment_data(investment_data, db, current_user)
                
                preview_item = {
                    "row_number": row_num,
                    "original_data": row,
                    "mapped_data": investment_data,
                    "validation_errors": validation_errors,
                    "is_valid": len(validation_errors) == 0
                }
                preview_data.append(preview_item)
                
            except Exception as e:
                errors.append({
                    "row_number": row_num,
                    "error": str(e),
                    "data": row
                })
        
        # Summary statistics
        valid_count = sum(1 for item in preview_data if item["is_valid"])
        invalid_count = len(preview_data) - valid_count
        
        return {
            "total_rows": len(preview_data),
            "valid_rows": valid_count,
            "invalid_rows": invalid_count,
            "parsing_errors": len(errors),
            "preview_data": preview_data[:100],  # Limit preview to 100 rows
            "errors": errors,
            "asset_classes_available": [{
                "id": ac.id,
                "code": ac.code,
                "name": ac.name
            } for ac in asset_classes]
        }
        
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Invalid file encoding. Please use UTF-8")
    except Exception as e:
        logger.error(f"Error processing CSV: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")


@router.post("/approved-investments/import")
async def import_approved_investments(
    file: UploadFile = File(...),
    skip_invalid: bool = Query(True, description="Skip invalid rows and import only valid ones"),
    update_existing: bool = Query(False, description="Update existing investments with same product code"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Import approved investments from CSV file.
    """
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV")
    
    try:
        # Read the CSV file
        contents = await file.read()
        text = contents.decode('utf-8')
        
        # Define the expected column headers based on the old FinPro export format
        fieldnames = [
            'Code', 'Name', 'Type', 'Tax Treatment', 'Currency', 
            'Asset Class code', 'Asset Class name', 'Sub-category', 
            'Website', 'Description', 'Fund size', 'Management fee', 
            'Other fees', 'Buy Spread', 'Sell Spread', 'Update date',
            'Maturity date', 'Interest rate', 'Credit rating'
        ]
        
        csv_reader = csv.DictReader(io.StringIO(text), fieldnames=fieldnames)
        
        # Get existing asset classes for mapping
        asset_classes = db.query(AssetClass).filter(
            AssetClass.firm_id == current_user.firm_id
        ).all()
        asset_class_map = {ac.code: ac for ac in asset_classes}
        
        # Process rows
        imported = []
        skipped = []
        updated = []
        errors = []
        row_num = 0
        
        for row in csv_reader:
            row_num += 1
            try:
                # Map CSV columns to model fields
                investment_data = _map_csv_row_to_investment(row, asset_class_map)
                
                # Validate the data
                validation_errors = _validate_investment_data(investment_data, db, current_user)
                
                if validation_errors and skip_invalid:
                    skipped.append({
                        "row_number": row_num,
                        "product_name": investment_data.get("product_name", "Unknown"),
                        "product_code": investment_data.get("product_code", "Unknown"),
                        "errors": validation_errors
                    })
                    continue
                elif validation_errors and not skip_invalid:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Row {row_num} validation failed: {', '.join(validation_errors)}"
                    )
                
                # Check if investment already exists
                existing = None
                if investment_data.get("product_code"):
                    existing = db.query(ApprovedInvestment).filter(
                        ApprovedInvestment.firm_id == current_user.firm_id,
                        ApprovedInvestment.product_code == investment_data["product_code"]
                    ).first()
                
                if existing and update_existing:
                    # Update existing investment
                    for key, value in investment_data.items():
                        if value is not None:
                            setattr(existing, key, value)
                    updated.append({
                        "row_number": row_num,
                        "product_name": existing.product_name,
                        "product_code": existing.product_code
                    })
                elif existing and not update_existing:
                    skipped.append({
                        "row_number": row_num,
                        "product_name": investment_data.get("product_name", "Unknown"),
                        "product_code": investment_data.get("product_code", "Unknown"),
                        "errors": ["Investment with this product code already exists"]
                    })
                else:
                    # Create new investment
                    new_investment = ApprovedInvestment(
                        firm_id=current_user.firm_id,
                        **investment_data
                    )
                    db.add(new_investment)
                    imported.append({
                        "row_number": row_num,
                        "product_name": new_investment.product_name,
                        "product_code": new_investment.product_code
                    })
                    
            except Exception as e:
                errors.append({
                    "row_number": row_num,
                    "error": str(e),
                    "data": row
                })
                if not skip_invalid:
                    db.rollback()
                    raise HTTPException(
                        status_code=500,
                        detail=f"Error processing row {row_num}: {str(e)}"
                    )
        
        # Commit changes
        db.commit()
        
        return {
            "success": True,
            "imported": len(imported),
            "updated": len(updated),
            "skipped": len(skipped),
            "errors": len(errors),
            "details": {
                "imported_investments": imported[:50],  # Limit details
                "updated_investments": updated[:50],
                "skipped_rows": skipped[:50],
                "error_rows": errors[:50]
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error importing CSV: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error importing file: {str(e)}")


def _map_csv_row_to_investment(row: Dict[str, str], asset_class_map: Dict[str, AssetClass]) -> Dict[str, Any]:
    """
    Map CSV row to ApprovedInvestment model fields.
    """
    # Clean and convert percentages
    def parse_percentage(value: str) -> Optional[float]:
        if not value or value == "NA" or value == "0.00%":
            return None
        try:
            # Remove % sign and convert to float
            return float(value.rstrip('%'))
        except:
            return None
    
    # Clean and convert currency amounts
    def parse_amount(value: str) -> Optional[float]:
        if not value or value == "NA" or value == "No data":
            return None
        try:
            # Remove currency symbols, commas, and 'm' for millions
            cleaned = value.replace('$', '').replace(',', '').replace('m', '000000')
            return float(cleaned)
        except:
            return None
    
    # Map product type from CSV to our system
    product_type_map = {
        "Listed": "direct_equity",
        "Wholesale": "managed_fund",
        "Retail": "managed_fund",
        "ETF": "etf",
        "Direct": "direct_equity"
    }
    
    # Get asset class ID from code
    asset_class_id = None
    asset_class_code = row.get("Asset Class code", "").strip()
    if asset_class_code and asset_class_code in asset_class_map:
        asset_class_id = asset_class_map[asset_class_code].id
    
    # Parse the data
    mapped_data = {
        "product_code": row.get("Code", "").strip() or None,
        "product_name": row.get("Name", "").strip(),
        "provider": _extract_provider_from_name(row.get("Name", "")),
        "product_type": product_type_map.get(row.get("Type", ""), "other"),
        "asset_class_id": asset_class_id,
        "management_fee": parse_percentage(row.get("Management fee", "")),
        "performance_fee": parse_percentage(row.get("Other fees", "")),
        "buy_spread": parse_percentage(row.get("Buy Spread", "")),
        "sell_spread": parse_percentage(row.get("Sell Spread", "")),
        "minimum_investment": parse_amount(row.get("Fund size", "")),
        "fact_sheet_url": row.get("Website", "").strip() or None,
        "notes": row.get("Description", "").strip() or None,
        "is_active": True,
        "is_approved": True,
        "approval_date": datetime.utcnow()
    }
    
    # Add currency info to notes if not NZD
    currency = row.get("Currency", "NZD").strip()
    if currency and currency != "NZD":
        currency_note = f"Currency: {currency}"
        if mapped_data["notes"]:
            mapped_data["notes"] = f"{currency_note}. {mapped_data['notes']}"
        else:
            mapped_data["notes"] = currency_note
    
    # Add tax treatment info to notes
    tax_treatment = row.get("Tax Treatment", "").strip()
    if tax_treatment:
        tax_note = f"Tax Treatment: {tax_treatment}"
        if mapped_data["notes"]:
            mapped_data["notes"] = f"{mapped_data['notes']} {tax_note}"
        else:
            mapped_data["notes"] = tax_note
    
    return mapped_data


def _extract_provider_from_name(name: str) -> str:
    """
    Extract provider name from product name.
    Common patterns: "Provider Fund Name" or "Fund Name (Provider)"
    """
    # Common provider prefixes
    providers = [
        "AMP Capital", "Aberdeen", "Aegis", "Devon", "Fisher Funds",
        "Harbour", "Milford", "Mint", "Nikko AM", "OneAnswer",
        "Pathfinder", "Pengana", "Platinum", "Magellan", "iShares",
        "Smartshares", "Vanguard", "BlackRock"
    ]
    
    for provider in providers:
        if name.startswith(provider):
            return provider
    
    # Check for provider in parentheses
    if "(" in name and ")" in name:
        start = name.rfind("(")
        end = name.rfind(")")
        if start < end:
            potential_provider = name[start+1:end].strip()
            if len(potential_provider) > 1 and len(potential_provider) < 50:
                return potential_provider
    
    # Default to first word if no pattern matches
    first_word = name.split()[0] if name else "Unknown"
    return first_word


def _validate_investment_data(data: Dict[str, Any], db: Session, user: User) -> List[str]:
    """
    Validate investment data and return list of validation errors.
    """
    errors = []
    
    # Required fields
    if not data.get("product_name"):
        errors.append("Product name is required")
    
    if not data.get("provider"):
        errors.append("Provider is required")
    
    if not data.get("product_type"):
        errors.append("Product type is required")
    
    # Validate numeric fields
    numeric_fields = [
        "management_fee", "performance_fee", "buy_spread", "sell_spread"
    ]
    for field in numeric_fields:
        value = data.get(field)
        if value is not None:
            if value < 0:
                errors.append(f"{field} cannot be negative")
            elif value > 100:
                errors.append(f"{field} cannot exceed 100%")
    
    # Validate asset class if provided
    if data.get("asset_class_id"):
        asset_class = db.query(AssetClass).filter(
            AssetClass.id == data["asset_class_id"],
            AssetClass.firm_id == user.firm_id
        ).first()
        if not asset_class:
            errors.append(f"Asset class not found or doesn't belong to your firm")
    
    return errors


@router.get("/approved-investments/export")
def export_approved_investments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    format: str = Query("csv", description="Export format (csv)"),
    is_active: Optional[bool] = None
):
    """
    Export approved investments to CSV format.
    """
    from fastapi.responses import StreamingResponse
    
    # Query investments
    query = db.query(ApprovedInvestment).filter(
        ApprovedInvestment.firm_id == current_user.firm_id
    )
    
    if is_active is not None:
        query = query.filter(ApprovedInvestment.is_active == is_active)
    
    investments = query.order_by(ApprovedInvestment.provider, ApprovedInvestment.product_name).all()
    
    # Create CSV
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write header
    headers = [
        "Code", "Name", "Provider", "Type", "Asset Class", "Currency",
        "Management Fee %", "Performance Fee %", "Buy Spread %", "Sell Spread %",
        "Minimum Investment", "Risk Rating", "Expected Return %",
        "Website", "Description", "Status", "Preferred", "Last Updated"
    ]
    writer.writerow(headers)
    
    # Write data
    for inv in investments:
        row = [
            inv.product_code or "",
            inv.product_name,
            inv.provider,
            inv.product_type,
            inv.asset_class.name if inv.asset_class else "",
            "NZD",  # Default currency
            f"{inv.management_fee:.2f}" if inv.management_fee else "",
            f"{inv.performance_fee:.2f}" if inv.performance_fee else "",
            f"{inv.buy_spread:.2f}" if inv.buy_spread else "",
            f"{inv.sell_spread:.2f}" if inv.sell_spread else "",
            f"{inv.minimum_investment:.2f}" if inv.minimum_investment else "",
            str(inv.risk_rating) if inv.risk_rating else "",
            f"{inv.expected_return:.2f}" if inv.expected_return else "",
            inv.fact_sheet_url or "",
            inv.notes or "",
            "Active" if inv.is_active else "Inactive",
            "Yes" if inv.is_preferred else "No",
            inv.updated_at.strftime("%Y-%m-%d") if inv.updated_at else ""
        ]
        writer.writerow(row)
    
    # Return as streaming response
    output.seek(0)
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=approved_investments_{datetime.now().strftime('%Y%m%d')}.csv"
        }
    )


@router.post("/asset-classes/seed-defaults")
def seed_default_asset_classes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Seed default asset classes for the firm.
    Only works if no asset classes exist yet.
    """
    # Check if user has permission
    if not current_user.can_edit_firm_settings:
        raise HTTPException(
            status_code=403,
            detail="You don't have permission to manage asset classes"
        )
    
    # Check if asset classes already exist
    existing_count = db.query(AssetClass).filter(
        AssetClass.firm_id == current_user.firm_id
    ).count()
    
    if existing_count > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Asset classes already exist for your firm ({existing_count} found). Cannot seed defaults."
        )
    
    # Default asset classes from old FinPro
    DEFAULT_ASSET_CLASSES = [
        {
            "code": "CASH",
            "name": "Cash and Cash Equivalents",
            "asset_type": AssetTypeEnum.CASH,
            "defensive_percentage": 100,
            "growth_percentage": 0,
            "expected_return": 3.0,
            "color_code": "#4CAF50"
        },
        {
            "code": "NFII",
            "name": "NZ Fixed Interest: Investment Grade",
            "asset_type": AssetTypeEnum.FIXED_INTEREST,
            "defensive_percentage": 100,
            "growth_percentage": 0,
            "expected_return": 4.5,
            "color_code": "#81C784"
        },
        {
            "code": "NFIN",
            "name": "NZ Fixed Interest: Non Investment Grade",
            "asset_type": AssetTypeEnum.FIXED_INTEREST,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 6.0,
            "color_code": "#66BB6A"
        },
        {
            "code": "IFII",
            "name": "International Fixed Interest: Investment Grade",
            "asset_type": AssetTypeEnum.FIXED_INTEREST,
            "defensive_percentage": 100,
            "growth_percentage": 0,
            "expected_return": 4.0,
            "color_code": "#A5D6A7"
        },
        {
            "code": "IFIN",
            "name": "International Fixed Interest: Non Investment Grade",
            "asset_type": AssetTypeEnum.FIXED_INTEREST,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 6.5,
            "color_code": "#C8E6C9"
        },
        {
            "code": "ANZP",
            "name": "Australasian Property",
            "asset_type": AssetTypeEnum.PROPERTY,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 7.0,
            "color_code": "#FF9800"
        },
        {
            "code": "IP",
            "name": "International Property",
            "asset_type": AssetTypeEnum.PROPERTY,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 7.5,
            "color_code": "#FFB74D"
        },
        {
            "code": "ANZE",
            "name": "Australasian Equities",
            "asset_type": AssetTypeEnum.EQUITY_NZ,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 8.5,
            "color_code": "#2196F3"
        },
        {
            "code": "IEDC",
            "name": "International Equities: Developed, Core",
            "asset_type": AssetTypeEnum.EQUITY_INTL,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 9.0,
            "color_code": "#1976D2"
        },
        {
            "code": "IEDN",
            "name": "International Equities: Developed, Non Core",
            "asset_type": AssetTypeEnum.EQUITY_INTL,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 9.5,
            "color_code": "#1565C0"
        },
        {
            "code": "IESC",
            "name": "International Equities: Small Companies",
            "asset_type": AssetTypeEnum.EQUITY_INTL,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 10.0,
            "color_code": "#0D47A1"
        },
        {
            "code": "IEE",
            "name": "International Equities: Emerging Markets",
            "asset_type": AssetTypeEnum.EQUITY_INTL,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 11.0,
            "color_code": "#673AB7"
        },
        {
            "code": "COM",
            "name": "Commodities",
            "asset_type": AssetTypeEnum.COMMODITY,
            "defensive_percentage": 0,
            "growth_percentage": 100,
            "expected_return": 6.0,
            "color_code": "#795548"
        },
        {
            "code": "DIVC",
            "name": "Diversified Conservative",
            "asset_type": AssetTypeEnum.OTHER,
            "defensive_percentage": 70,
            "growth_percentage": 30,
            "expected_return": 5.5,
            "color_code": "#607D8B"
        },
        {
            "code": "DIVB",
            "name": "Diversified Balanced",
            "asset_type": AssetTypeEnum.OTHER,
            "defensive_percentage": 50,
            "growth_percentage": 50,
            "expected_return": 7.0,
            "color_code": "#546E7A"
        },
        {
            "code": "DIVG",
            "name": "Diversified Growth",
            "asset_type": AssetTypeEnum.OTHER,
            "defensive_percentage": 30,
            "growth_percentage": 70,
            "expected_return": 8.5,
            "color_code": "#455A64"
        }
    ]
    
    # Create asset classes
    created_count = 0
    for idx, ac_data in enumerate(DEFAULT_ASSET_CLASSES):
        asset_class = AssetClass(
            firm_id=current_user.firm_id,
            name=ac_data["name"],
            code=ac_data["code"],
            asset_type=ac_data["asset_type"],
            is_defensive=ac_data["defensive_percentage"] > 50,
            defensive_percentage=ac_data["defensive_percentage"],
            growth_percentage=ac_data["growth_percentage"],
            expected_return=ac_data["expected_return"],
            expected_return_low=ac_data["expected_return"] * 0.7,  # 70% of expected
            expected_return_high=ac_data["expected_return"] * 1.3,  # 130% of expected
            minimum_allocation=0,
            maximum_allocation=100,
            is_pie_eligible=True,
            color_code=ac_data["color_code"],
            display_order=idx,
            is_active=True,
            is_default=True,
            created_at=datetime.utcnow()
        )
        db.add(asset_class)
        created_count += 1
    
    db.commit()
    
    return {
        "success": True,
        "message": f"Successfully created {created_count} default asset classes",
        "created_count": created_count
    }


@router.get("/model-portfolios/{portfolio_id}/allocation-details")
def get_portfolio_allocation_details(
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get detailed allocation information for a portfolio including asset class details"""
    portfolio = db.query(ModelPortfolio).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    # Build detailed allocation response
    allocation_details = []
    total_defensive = 0
    total_growth = 0
    
    if portfolio.asset_allocation:
        for item in portfolio.asset_allocation:
            asset_class = db.query(AssetClass).filter(
                AssetClass.id == item['asset_class_id']
            ).first()
            
            if asset_class:
                allocation_percentage = item['allocation']
                defensive_amount = (allocation_percentage * asset_class.defensive_percentage) / 100
                growth_amount = (allocation_percentage * asset_class.growth_percentage) / 100
                
                total_defensive += defensive_amount
                total_growth += growth_amount
                
                allocation_details.append({
                    "asset_class": {
                        "id": asset_class.id,
                        "name": asset_class.name,
                        "code": asset_class.code,
                        "asset_type": asset_class.asset_type,
                        "defensive_percentage": asset_class.defensive_percentage,
                        "growth_percentage": asset_class.growth_percentage
                    },
                    "allocation": allocation_percentage,
                    "defensive_allocation": defensive_amount,
                    "growth_allocation": growth_amount
                })
    
    return {
        "portfolio": {
            "id": portfolio.id,
            "name": portfolio.name,
            "code": portfolio.code,
            "risk_profile_id": portfolio.risk_profile_id
        },
        "allocations": allocation_details,
        "summary": {
            "total_defensive": total_defensive,
            "total_growth": total_growth,
            "total_allocation": sum(item['allocation'] for item in portfolio.asset_allocation) if portfolio.asset_allocation else 0
        }
    }


# Portfolio Investment Selection Endpoints
@router.get("/model-portfolios/{portfolio_id}/investment-selections", response_model=List[PortfolioInvestmentSelectionResponse])
def get_portfolio_investment_selections(
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all investment selections for a portfolio"""
    # Verify portfolio belongs to firm
    portfolio = db.query(ModelPortfolio).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    selections = db.query(PortfolioInvestmentSelection).filter(
        PortfolioInvestmentSelection.model_portfolio_id == portfolio_id
    ).all()
    
    return selections


@router.post("/model-portfolios/{portfolio_id}/investment-selections", response_model=PortfolioInvestmentSelectionResponse)
def add_portfolio_investment_selection(
    portfolio_id: int,
    selection: PortfolioInvestmentSelectionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Add an investment selection to a portfolio"""
    # Verify portfolio belongs to firm
    portfolio = db.query(ModelPortfolio).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    # Verify investment belongs to firm
    investment = db.query(ApprovedInvestment).filter(
        ApprovedInvestment.id == selection.approved_investment_id,
        ApprovedInvestment.firm_id == current_user.firm_id
    ).first()
    
    if not investment:
        raise HTTPException(status_code=404, detail="Approved investment not found")
    
    # Verify asset class matches
    if investment.asset_class_id != selection.asset_class_id:
        raise HTTPException(status_code=400, detail="Investment asset class does not match selection")
    
    # Check total allocation for this asset class doesn't exceed 100%
    existing_allocations = db.query(PortfolioInvestmentSelection).filter(
        PortfolioInvestmentSelection.model_portfolio_id == portfolio_id,
        PortfolioInvestmentSelection.asset_class_id == selection.asset_class_id
    ).all()
    
    total_allocation = sum(s.allocation_percentage for s in existing_allocations)
    if total_allocation + selection.allocation_percentage > 100:
        raise HTTPException(
            status_code=400,
            detail=f"Total allocation for asset class would exceed 100% (current: {total_allocation}%)"
        )
    
    db_selection = PortfolioInvestmentSelection(
        model_portfolio_id=portfolio_id,
        **selection.dict()
    )
    db.add(db_selection)
    db.commit()
    db.refresh(db_selection)
    
    return db_selection


@router.put("/model-portfolios/{portfolio_id}/investment-selections/{selection_id}", response_model=PortfolioInvestmentSelectionResponse)
def update_portfolio_investment_selection(
    portfolio_id: int,
    selection_id: int,
    selection_update: PortfolioInvestmentSelectionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an investment selection"""
    # Verify portfolio belongs to firm
    portfolio = db.query(ModelPortfolio).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    selection = db.query(PortfolioInvestmentSelection).filter(
        PortfolioInvestmentSelection.id == selection_id,
        PortfolioInvestmentSelection.model_portfolio_id == portfolio_id
    ).first()
    
    if not selection:
        raise HTTPException(status_code=404, detail="Selection not found")
    
    update_data = selection_update.dict(exclude_unset=True)
    
    # If updating allocation, check it doesn't exceed 100%
    if 'allocation_percentage' in update_data:
        existing_allocations = db.query(PortfolioInvestmentSelection).filter(
            PortfolioInvestmentSelection.model_portfolio_id == portfolio_id,
            PortfolioInvestmentSelection.asset_class_id == selection.asset_class_id,
            PortfolioInvestmentSelection.id != selection_id
        ).all()
        
        total_allocation = sum(s.allocation_percentage for s in existing_allocations)
        if total_allocation + update_data['allocation_percentage'] > 100:
            raise HTTPException(
                status_code=400,
                detail=f"Total allocation for asset class would exceed 100% (current: {total_allocation}%)"
            )
    
    for field, value in update_data.items():
        setattr(selection, field, value)
    
    db.commit()
    db.refresh(selection)
    
    return selection


@router.delete("/model-portfolios/{portfolio_id}/investment-selections/{selection_id}")
def delete_portfolio_investment_selection(
    portfolio_id: int,
    selection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete an investment selection"""
    # Verify portfolio belongs to firm
    portfolio = db.query(ModelPortfolio).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    selection = db.query(PortfolioInvestmentSelection).filter(
        PortfolioInvestmentSelection.id == selection_id,
        PortfolioInvestmentSelection.model_portfolio_id == portfolio_id
    ).first()
    
    if not selection:
        raise HTTPException(status_code=404, detail="Selection not found")
    
    db.delete(selection)
    db.commit()
    
    return {"message": "Selection deleted successfully"}


@router.get("/model-portfolios/{portfolio_id}/with-selections")
def get_portfolio_with_selections(
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a portfolio with all its investment selections"""
    from sqlalchemy.orm import joinedload
    
    portfolio = db.query(ModelPortfolio).options(
        joinedload(ModelPortfolio.investment_selections).joinedload(PortfolioInvestmentSelection.approved_investment),
        joinedload(ModelPortfolio.investment_selections).joinedload(PortfolioInvestmentSelection.asset_class)
    ).filter(
        ModelPortfolio.id == portfolio_id,
        ModelPortfolio.firm_id == current_user.firm_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    # Return portfolio data with selections
    return {
        "id": portfolio.id,
        "firm_id": portfolio.firm_id,
        "name": portfolio.name,
        "code": portfolio.code,
        "risk_profile_id": portfolio.risk_profile_id,
        "portfolio_type": portfolio.portfolio_type,
        "asset_allocation": portfolio.asset_allocation,
        "rebalance_frequency": portfolio.rebalance_frequency,
        "rebalance_threshold": portfolio.rebalance_threshold,
        "expected_return": portfolio.expected_return,
        "expected_volatility": portfolio.expected_volatility,
        "minimum_investment": portfolio.minimum_investment,
        "is_active": portfolio.is_active,
        "is_default": portfolio.is_default,
        "description": portfolio.description,
        "investment_philosophy": portfolio.investment_philosophy,
        "created_at": portfolio.created_at,
        "updated_at": portfolio.updated_at,
        "investment_selections": [
            {
                "id": sel.id,
                "model_portfolio_id": sel.model_portfolio_id,
                "approved_investment_id": sel.approved_investment_id,
                "asset_class_id": sel.asset_class_id,
                "allocation_percentage": sel.allocation_percentage,
                "override_expected_return": sel.override_expected_return,
                "notes": sel.notes,
                "approved_investment": {
                    "id": sel.approved_investment.id,
                    "product_name": sel.approved_investment.product_name,
                    "product_code": sel.approved_investment.product_code,
                    "provider": sel.approved_investment.provider,
                    "management_fee": sel.approved_investment.management_fee,
                } if sel.approved_investment else None,
                "asset_class": {
                    "id": sel.asset_class.id,
                    "name": sel.asset_class.name,
                    "code": sel.asset_class.code,
                    "color_code": sel.asset_class.color_code,
                } if sel.asset_class else None,
            }
            for sel in portfolio.investment_selections
        ]
    }