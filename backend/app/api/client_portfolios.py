"""
API endpoints for client portfolio management and investment planning
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional, Dict, Any
import logging
from datetime import datetime
from app.core.database import get_db
from app.core.auth import get_current_active_user
from app.middleware.auth import get_firm_filtered_query
from app.models.user import User
from app.models.client import Client
from app.models.investments import (
    ClientPortfolio,
    ClientInvestmentHolding,
    InvestmentPlanningSession,
    ClientPortfolioRecommendation,
    ApprovedInvestment,
    ModelPortfolio,
    PortfolioInvestmentSelection,
    PortfolioTypeEnum,
    PortfolioStatusEnum
)

logger = logging.getLogger(__name__)

router = APIRouter()


# Client Portfolio Endpoints
@router.get("/clients/{client_id}/portfolios")
def get_client_portfolios(
    client_id: int,
    portfolio_type: Optional[PortfolioTypeEnum] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all portfolios for a client"""
    query = get_firm_filtered_query(
        db.query(ClientPortfolio), ClientPortfolio, current_user
    ).filter(ClientPortfolio.client_id == client_id)
    
    if portfolio_type:
        query = query.filter(ClientPortfolio.portfolio_type == portfolio_type)
    
    portfolios = query.options(
        joinedload(ClientPortfolio.model_portfolio),
        joinedload(ClientPortfolio.investment_holdings).joinedload(ClientInvestmentHolding.approved_investment)
    ).all()
    
    return portfolios


@router.post("/clients/{client_id}/portfolios")
def create_client_portfolio(
    client_id: int,
    portfolio_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new client portfolio"""
    try:
        logger.info(f"Creating portfolio for client {client_id} with data: {portfolio_data}")
        
        # Verify client exists and belongs to firm
        client = get_firm_filtered_query(
            db.query(Client), Client, current_user
        ).filter(Client.id == client_id).first()
        
        if not client:
            logger.error(f"Client {client_id} not found for firm {current_user.firm_id}")
            raise HTTPException(status_code=404, detail="Client not found")
        
        # Log enum values being used
        logger.info(f"Portfolio type: {portfolio_data.get('portfolio_type')}")
        logger.info(f"Status: {portfolio_data.get('status')}")
        
        portfolio = ClientPortfolio(
            firm_id=current_user.firm_id,
            client_id=client_id,
            **portfolio_data
        )
        
        db.add(portfolio)
        db.commit()
        db.refresh(portfolio)
        
        logger.info(f"Successfully created portfolio {portfolio.id}")
        return portfolio
        
    except Exception as e:
        logger.error(f"Error creating portfolio: {str(e)}")
        logger.error(f"Portfolio data: {portfolio_data}")
        logger.error(f"Error type: {type(e).__name__}")
        db.rollback()
        raise


@router.get("/clients/{client_id}/portfolios/{portfolio_id}")
def get_client_portfolio(
    client_id: int,
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a specific client portfolio with holdings"""
    portfolio = get_firm_filtered_query(
        db.query(ClientPortfolio), ClientPortfolio, current_user
    ).filter(
        ClientPortfolio.id == portfolio_id,
        ClientPortfolio.client_id == client_id
    ).options(
        joinedload(ClientPortfolio.model_portfolio),
        joinedload(ClientPortfolio.investment_holdings).joinedload(ClientInvestmentHolding.approved_investment)
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    return portfolio


@router.put("/clients/{client_id}/portfolios/{portfolio_id}")
def update_client_portfolio(
    client_id: int,
    portfolio_id: int,
    portfolio_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update a client portfolio"""
    portfolio = get_firm_filtered_query(
        db.query(ClientPortfolio), ClientPortfolio, current_user
    ).filter(
        ClientPortfolio.id == portfolio_id,
        ClientPortfolio.client_id == client_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    for key, value in portfolio_data.items():
        if hasattr(portfolio, key):
            setattr(portfolio, key, value)
    
    db.commit()
    db.refresh(portfolio)
    
    return portfolio


@router.delete("/clients/{client_id}/portfolios/{portfolio_id}")
def delete_client_portfolio(
    client_id: int,
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete a client portfolio"""
    portfolio = get_firm_filtered_query(
        db.query(ClientPortfolio), ClientPortfolio, current_user
    ).filter(
        ClientPortfolio.id == portfolio_id,
        ClientPortfolio.client_id == client_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    db.delete(portfolio)
    db.commit()
    
    return {"message": "Portfolio deleted successfully"}


# Investment Holdings Endpoints
@router.get("/clients/{client_id}/portfolios/{portfolio_id}/holdings")
def get_portfolio_holdings(
    client_id: int,
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all investment holdings for a portfolio"""
    # Verify portfolio exists and belongs to client/firm
    portfolio = get_firm_filtered_query(
        db.query(ClientPortfolio), ClientPortfolio, current_user
    ).filter(
        ClientPortfolio.id == portfolio_id,
        ClientPortfolio.client_id == client_id
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    holdings = db.query(ClientInvestmentHolding).filter(
        ClientInvestmentHolding.client_portfolio_id == portfolio_id,
        ClientInvestmentHolding.firm_id == current_user.firm_id
    ).options(
        joinedload(ClientInvestmentHolding.approved_investment)
    ).all()
    
    return holdings


@router.post("/clients/{client_id}/portfolios/{portfolio_id}/holdings")
def add_portfolio_holding(
    client_id: int,
    portfolio_id: int,
    holding_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Add an investment holding to a portfolio"""
    try:
        logger.info(f"Adding holding to portfolio {portfolio_id} with data: {holding_data}")
        
        # Verify portfolio exists and belongs to client/firm
        portfolio = get_firm_filtered_query(
            db.query(ClientPortfolio), ClientPortfolio, current_user
        ).filter(
            ClientPortfolio.id == portfolio_id,
            ClientPortfolio.client_id == client_id
        ).first()
        
        if not portfolio:
            logger.error(f"Portfolio {portfolio_id} not found for client {client_id}")
            raise HTTPException(status_code=404, detail="Portfolio not found")
        
        # Verify approved investment exists
        investment_id = holding_data.get("approved_investment_id")
        logger.info(f"Looking for investment {investment_id}")
        
        investment = get_firm_filtered_query(
            db.query(ApprovedInvestment), ApprovedInvestment, current_user
        ).filter(
            ApprovedInvestment.id == investment_id
        ).first()
        
        if not investment:
            logger.error(f"Investment {investment_id} not found for firm {current_user.firm_id}")
            raise HTTPException(status_code=404, detail="Investment not found")
        
        logger.info(f"Creating holding with data: {holding_data}")
        holding = ClientInvestmentHolding(
            firm_id=current_user.firm_id,
            client_portfolio_id=portfolio_id,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
            **holding_data
        )
        
        db.add(holding)
        
        # Update portfolio total value
        current_holdings_value = db.query(
            func.sum(ClientInvestmentHolding.current_value)
        ).filter(
            ClientInvestmentHolding.client_portfolio_id == portfolio_id,
            ClientInvestmentHolding.firm_id == current_user.firm_id
        ).scalar() or 0
        
        portfolio.total_value = current_holdings_value + holding.current_value
        
        db.commit()
        db.refresh(holding)
        
        logger.info(f"Successfully created holding {holding.id}")
        return holding
        
    except Exception as e:
        logger.error(f"Error adding holding: {str(e)}")
        logger.error(f"Holding data: {holding_data}")
        logger.error(f"Error type: {type(e).__name__}")
        db.rollback()
        raise


@router.put("/clients/{client_id}/portfolios/{portfolio_id}/holdings/{holding_id}")
def update_portfolio_holding(
    client_id: int,
    portfolio_id: int,
    holding_id: int,
    holding_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an investment holding"""
    holding = db.query(ClientInvestmentHolding).filter(
        ClientInvestmentHolding.id == holding_id,
        ClientInvestmentHolding.client_portfolio_id == portfolio_id,
        ClientInvestmentHolding.firm_id == current_user.firm_id
    ).first()
    
    if not holding:
        raise HTTPException(status_code=404, detail="Holding not found")
    
    for key, value in holding_data.items():
        if hasattr(holding, key):
            setattr(holding, key, value)
    
    # Recalculate portfolio total
    portfolio = db.query(ClientPortfolio).filter(
        ClientPortfolio.id == portfolio_id
    ).first()
    
    if portfolio:
        total_value = db.query(
            func.sum(ClientInvestmentHolding.current_value)
        ).filter(
            ClientInvestmentHolding.client_portfolio_id == portfolio_id,
            ClientInvestmentHolding.firm_id == current_user.firm_id
        ).scalar() or 0
        
        portfolio.total_value = total_value
    
    db.commit()
    db.refresh(holding)
    
    return holding


@router.delete("/clients/{client_id}/portfolios/{portfolio_id}/holdings/{holding_id}")
def delete_portfolio_holding(
    client_id: int,
    portfolio_id: int,
    holding_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete an investment holding"""
    holding = db.query(ClientInvestmentHolding).filter(
        ClientInvestmentHolding.id == holding_id,
        ClientInvestmentHolding.client_portfolio_id == portfolio_id,
        ClientInvestmentHolding.firm_id == current_user.firm_id
    ).first()
    
    if not holding:
        raise HTTPException(status_code=404, detail="Holding not found")
    
    db.delete(holding)
    
    # Recalculate portfolio total
    portfolio = db.query(ClientPortfolio).filter(
        ClientPortfolio.id == portfolio_id
    ).first()
    
    if portfolio:
        total_value = db.query(
            func.sum(ClientInvestmentHolding.current_value)
        ).filter(
            ClientInvestmentHolding.client_portfolio_id == portfolio_id,
            ClientInvestmentHolding.firm_id == current_user.firm_id
        ).scalar() or 0
        
        portfolio.total_value = total_value
    
    db.commit()
    
    return {"message": "Holding deleted successfully"}


# Investment Planning Session Endpoints
@router.get("/clients/{client_id}/planning-sessions")
def get_planning_sessions(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all investment planning sessions for a client"""
    sessions = get_firm_filtered_query(
        db.query(InvestmentPlanningSession), InvestmentPlanningSession, current_user
    ).filter(
        InvestmentPlanningSession.client_id == client_id
    ).options(
        joinedload(InvestmentPlanningSession.current_portfolio),
        joinedload(InvestmentPlanningSession.advised_portfolio)
    ).all()
    
    return sessions


@router.post("/clients/{client_id}/planning-sessions")
def create_planning_session(
    client_id: int,
    session_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new investment planning session"""
    # Verify client exists
    client = get_firm_filtered_query(
        db.query(Client), Client, current_user
    ).filter(Client.id == client_id).first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    session = InvestmentPlanningSession(
        firm_id=current_user.firm_id,
        client_id=client_id,
        adviser_id=current_user.id,
        session_date=datetime.utcnow(),
        **session_data
    )
    
    db.add(session)
    db.commit()
    db.refresh(session)
    
    return session


@router.get("/clients/{client_id}/planning-sessions/{session_id}")
def get_planning_session(
    client_id: int,
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a specific planning session with full details"""
    session = get_firm_filtered_query(
        db.query(InvestmentPlanningSession), InvestmentPlanningSession, current_user
    ).filter(
        InvestmentPlanningSession.id == session_id,
        InvestmentPlanningSession.client_id == client_id
    ).options(
        joinedload(InvestmentPlanningSession.current_portfolio).joinedload(ClientPortfolio.investment_holdings),
        joinedload(InvestmentPlanningSession.advised_portfolio).joinedload(ClientPortfolio.investment_holdings)
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Planning session not found")
    
    return session


# Portfolio Calculations
@router.get("/clients/{client_id}/portfolios/{portfolio_id}/calculations")
def get_portfolio_calculations(
    client_id: int,
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get calculated values for a portfolio (cash available, allocations, etc.)"""
    portfolio = get_firm_filtered_query(
        db.query(ClientPortfolio), ClientPortfolio, current_user
    ).filter(
        ClientPortfolio.id == portfolio_id,
        ClientPortfolio.client_id == client_id
    ).options(
        joinedload(ClientPortfolio.investment_holdings).joinedload(ClientInvestmentHolding.approved_investment)
    ).first()
    
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    
    # Calculate totals
    total_holdings_value = sum(
        holding.current_value for holding in portfolio.investment_holdings
        if not holding.hold_outside_advised
    )
    
    total_held_outside = sum(
        holding.current_value for holding in portfolio.investment_holdings
        if holding.hold_outside_advised
    )
    
    cash_available = (
        portfolio.total_value + 
        portfolio.cash_in - 
        portfolio.cash_out - 
        portfolio.fees - 
        total_held_outside
    )
    
    return {
        "portfolio_id": portfolio_id,
        "total_portfolio_value": portfolio.total_value,
        "total_holdings_value": total_holdings_value,
        "total_held_outside": total_held_outside,
        "cash_in": portfolio.cash_in,
        "cash_out": portfolio.cash_out,
        "fees": portfolio.fees,
        "cash_available": cash_available,
        "holdings_count": len(portfolio.investment_holdings)
    }


# Model Portfolio Import
@router.post("/clients/{client_id}/portfolios/{portfolio_id}/import-model")
def import_model_portfolio(
    client_id: int,
    portfolio_id: int,
    import_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Import allocations from a model portfolio into client's advised portfolio"""
    try:
        # Extract data from request body
        model_portfolio_id = import_data.get("model_portfolio_id")
        replace_existing = import_data.get("replace_existing", False)
        
        logger.info(f"Importing model portfolio {model_portfolio_id} to portfolio {portfolio_id}")
        
        if not model_portfolio_id:
            raise HTTPException(status_code=400, detail="model_portfolio_id is required")
    
        # Verify portfolio exists
        portfolio = get_firm_filtered_query(
            db.query(ClientPortfolio), ClientPortfolio, current_user
        ).filter(
            ClientPortfolio.id == portfolio_id,
            ClientPortfolio.client_id == client_id
        ).first()
        
        if not portfolio:
            raise HTTPException(status_code=404, detail="Portfolio not found")
    
        # Verify model portfolio exists
        model_portfolio = get_firm_filtered_query(
            db.query(ModelPortfolio), ModelPortfolio, current_user
        ).filter(ModelPortfolio.id == model_portfolio_id).first()
        
        if not model_portfolio:
            raise HTTPException(status_code=404, detail="Model portfolio not found")
        
        # Get model portfolio selections
        model_selections = db.query(PortfolioInvestmentSelection).filter(
            PortfolioInvestmentSelection.model_portfolio_id == model_portfolio_id
        ).options(
            joinedload(PortfolioInvestmentSelection.approved_investment)
        ).all()
        
        if replace_existing:
            # Remove existing holdings
            db.query(ClientInvestmentHolding).filter(
                ClientInvestmentHolding.client_portfolio_id == portfolio_id,
                ClientInvestmentHolding.firm_id == current_user.firm_id
            ).delete()
        
        # For advised portfolios, use available_cash which should be set from current portfolio
        # This represents the cash flowing from current to advised portfolio
        cash_available = portfolio.available_cash or 0
        
        # If no available cash is set, log a warning
        if cash_available <= 0:
            logger.warning(f"No available cash set for advised portfolio {portfolio_id}. Cash should be set from current portfolio.")
        
        # Import model allocations
        for selection in model_selections:
            # Calculate dollar value based on percentage
            asset_class_allocation = next(
                (alloc["allocation"] for alloc in model_portfolio.asset_allocation 
                 if alloc["asset_class_id"] == selection.asset_class_id), 0
            )
            
            if asset_class_allocation > 0:
                portfolio_percentage = (selection.allocation_percentage / 100) * asset_class_allocation
                dollar_value = (portfolio_percentage / 100) * cash_available
                
                holding = ClientInvestmentHolding(
                    firm_id=current_user.firm_id,
                    client_portfolio_id=portfolio_id,
                    approved_investment_id=selection.approved_investment_id,
                    current_value=dollar_value,
                    target_value=dollar_value,
                    notes=f"Imported from {model_portfolio.name}",
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
                
                db.add(holding)
        
        # Update portfolio reference to model
        portfolio.model_portfolio_id = model_portfolio_id
        
        db.commit()
        
        logger.info(f"Successfully imported model portfolio {model_portfolio.name}")
        return {"message": f"Model portfolio {model_portfolio.name} imported successfully"}
        
    except Exception as e:
        logger.error(f"Error importing model portfolio: {str(e)}")
        logger.error(f"Import data: {import_data}")
        logger.error(f"Error type: {type(e).__name__}")
        db.rollback()
        raise


# Preview Model Portfolio Allocation
@router.post("/clients/{client_id}/portfolios/{portfolio_id}/preview-model-allocation")
def preview_model_allocation(
    client_id: int,
    portfolio_id: int,
    preview_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Preview what the allocation would look like before importing a model portfolio"""
    try:
        model_portfolio_id = preview_data.get("model_portfolio_id")
        
        if not model_portfolio_id:
            raise HTTPException(status_code=400, detail="model_portfolio_id is required")
        
        # Verify portfolio exists
        portfolio = get_firm_filtered_query(
            db.query(ClientPortfolio), ClientPortfolio, current_user
        ).filter(
            ClientPortfolio.id == portfolio_id,
            ClientPortfolio.client_id == client_id
        ).first()
        
        if not portfolio:
            raise HTTPException(status_code=404, detail="Portfolio not found")
        
        # Verify model portfolio exists
        model_portfolio = get_firm_filtered_query(
            db.query(ModelPortfolio), ModelPortfolio, current_user
        ).filter(ModelPortfolio.id == model_portfolio_id).first()
        
        if not model_portfolio:
            raise HTTPException(status_code=404, detail="Model portfolio not found")
        
        # Get model portfolio selections
        model_selections = db.query(PortfolioInvestmentSelection).filter(
            PortfolioInvestmentSelection.model_portfolio_id == model_portfolio_id
        ).options(
            joinedload(PortfolioInvestmentSelection.approved_investment),
            joinedload(PortfolioInvestmentSelection.asset_class)
        ).all()
        
        # For advised portfolios, use available_cash which should be set from current portfolio
        # This represents the cash flowing from current to advised portfolio
        cash_available = portfolio.available_cash or 0
        
        # If no available cash is set, log a warning
        if cash_available <= 0:
            logger.warning(f"No available cash set for advised portfolio {portfolio_id} in preview. Cash should be set from current portfolio.")
        
        # Calculate proposed allocations
        proposed_allocations = []
        total_allocated = 0
        
        for selection in model_selections:
            # Find asset class allocation
            asset_class_allocation = next(
                (alloc["allocation"] for alloc in model_portfolio.asset_allocation 
                 if alloc["asset_class_id"] == selection.asset_class_id), 0
            )
            
            if asset_class_allocation > 0:
                portfolio_percentage = (selection.allocation_percentage / 100) * asset_class_allocation
                dollar_value = (portfolio_percentage / 100) * cash_available
                total_allocated += dollar_value
                
                proposed_allocations.append({
                    "investment_id": selection.approved_investment_id,
                    "investment_name": selection.approved_investment.product_name,
                    "asset_class_name": selection.asset_class.name,
                    "asset_class_allocation": asset_class_allocation,
                    "within_asset_class_percentage": selection.allocation_percentage,
                    "portfolio_percentage": round(portfolio_percentage, 2),
                    "dollar_value": round(dollar_value, 2)
                })
        
        return {
            "model_portfolio_name": model_portfolio.name,
            "cash_available": round(cash_available, 2),
            "total_to_allocate": round(total_allocated, 2),
            "remaining_cash": round(cash_available - total_allocated, 2),
            "proposed_allocations": proposed_allocations
        }
        
    except Exception as e:
        logger.error(f"Error previewing model allocation: {str(e)}")
        logger.error(f"Preview data: {preview_data}")
        logger.error(f"Error type: {type(e).__name__}")
        db.rollback()
        raise