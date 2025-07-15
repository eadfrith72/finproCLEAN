from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.core.auth import get_current_active_user
from app.middleware.auth import get_firm_filtered_query
from app.models import Client, IncomeStream, ExpenseCategory, LumpSum, RetirementProjection, User, RecurringExpense
from app.schemas import (
    IncomeStreamCreate, IncomeStreamUpdate, IncomeStreamResponse,
    ExpenseCategoryCreate, ExpenseCategoryUpdate, ExpenseCategoryResponse,
    LumpSumCreate, LumpSumUpdate, LumpSumResponse,
    RecurringExpenseCreate, RecurringExpenseUpdate, RecurringExpenseResponse,
    RetirementProjectionCreate, RetirementProjectionUpdate, RetirementProjectionResponse,
    RetirementSummary
)
from app.services.retirement_calculator import RetirementCalculator, RiskAdjustedProjections

router = APIRouter()


@router.get("/{client_id}/summary", response_model=RetirementSummary)
def get_retirement_summary(client_id: int, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    return RetirementSummary(
        income_streams=client.income_streams,
        expense_categories=client.expense_categories,
        lump_sums=db.query(LumpSum).filter(LumpSum.client_id == client_id).all(),
        projections=client.retirement_projections
    )


# Income Streams
@router.post("/{client_id}/income", response_model=IncomeStreamResponse)
def create_income_stream(client_id: int, income: IncomeStreamCreate, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    db_income = IncomeStream(client_id=client_id, **income.dict())
    db.add(db_income)
    db.commit()
    db.refresh(db_income)
    return db_income


@router.get("/{client_id}/income", response_model=List[IncomeStreamResponse])
def get_income_streams(client_id: int, db: Session = Depends(get_db)):
    return db.query(IncomeStream).filter(IncomeStream.client_id == client_id).all()


@router.put("/{client_id}/income/{income_id}", response_model=IncomeStreamResponse)
def update_income_stream(
    client_id: int, 
    income_id: int, 
    income_update: IncomeStreamUpdate, 
    db: Session = Depends(get_db)
):
    income = db.query(IncomeStream).filter(
        IncomeStream.id == income_id, 
        IncomeStream.client_id == client_id
    ).first()
    if income is None:
        raise HTTPException(status_code=404, detail="Income stream not found")
    
    update_data = income_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(income, field, value)
    
    db.commit()
    db.refresh(income)
    return income


@router.delete("/{client_id}/income/{income_id}")
def delete_income_stream(client_id: int, income_id: int, db: Session = Depends(get_db)):
    income = db.query(IncomeStream).filter(
        IncomeStream.id == income_id, 
        IncomeStream.client_id == client_id
    ).first()
    if income is None:
        raise HTTPException(status_code=404, detail="Income stream not found")
    
    db.delete(income)
    db.commit()
    return {"message": "Income stream deleted successfully"}


# Expense Categories
@router.post("/{client_id}/expenses", response_model=ExpenseCategoryResponse)
def create_expense_category(client_id: int, expense: ExpenseCategoryCreate, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    db_expense = ExpenseCategory(client_id=client_id, **expense.dict())
    db.add(db_expense)
    db.commit()
    db.refresh(db_expense)
    return db_expense


@router.get("/{client_id}/expenses", response_model=List[ExpenseCategoryResponse])
def get_expense_categories(client_id: int, db: Session = Depends(get_db)):
    return db.query(ExpenseCategory).filter(ExpenseCategory.client_id == client_id).all()


@router.put("/{client_id}/expenses/{expense_id}", response_model=ExpenseCategoryResponse)
def update_expense_category(
    client_id: int, 
    expense_id: int, 
    expense_update: ExpenseCategoryUpdate, 
    db: Session = Depends(get_db)
):
    expense = db.query(ExpenseCategory).filter(
        ExpenseCategory.id == expense_id, 
        ExpenseCategory.client_id == client_id
    ).first()
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense category not found")
    
    update_data = expense_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(expense, field, value)
    
    db.commit()
    db.refresh(expense)
    return expense


@router.delete("/{client_id}/expenses/{expense_id}")
def delete_expense_category(client_id: int, expense_id: int, db: Session = Depends(get_db)):
    expense = db.query(ExpenseCategory).filter(
        ExpenseCategory.id == expense_id, 
        ExpenseCategory.client_id == client_id
    ).first()
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense category not found")
    
    db.delete(expense)
    db.commit()
    return {"message": "Expense category deleted successfully"}


# Lump Sums
@router.post("/{client_id}/lump-sums", response_model=LumpSumResponse)
def create_lump_sum(client_id: int, lump_sum: LumpSumCreate, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    db_lump_sum = LumpSum(client_id=client_id, **lump_sum.dict())
    db.add(db_lump_sum)
    db.commit()
    db.refresh(db_lump_sum)
    return db_lump_sum


@router.get("/{client_id}/lump-sums", response_model=List[LumpSumResponse])
def get_lump_sums(client_id: int, db: Session = Depends(get_db)):
    return db.query(LumpSum).filter(LumpSum.client_id == client_id).all()


# Retirement Projections
@router.post("/{client_id}/projections", response_model=RetirementProjectionResponse)
def create_retirement_projection(
    client_id: int, 
    projection: RetirementProjectionCreate, 
    db: Session = Depends(get_db)
):
    client = db.query(Client).filter(Client.id == client_id).first()
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    db_projection = RetirementProjection(client_id=client_id, **projection.dict())
    db.add(db_projection)
    db.commit()
    db.refresh(db_projection)
    return db_projection


@router.get("/{client_id}/projections", response_model=List[RetirementProjectionResponse])
def get_retirement_projections(client_id: int, db: Session = Depends(get_db)):
    return db.query(RetirementProjection).filter(RetirementProjection.client_id == client_id).all()


@router.post("/{client_id}/calculate")
def calculate_retirement_projection(
    client_id: int, 
    years_to_project: int = 30,
    inflation_rate: float = 2.5,
    db: Session = Depends(get_db)
):
    """Calculate comprehensive retirement projection with risk adjustments"""
    calculator = RetirementCalculator(db)
    result = calculator.calculate_retirement_projection(
        client_id, 
        years_to_project=years_to_project,
        inflation_rate=inflation_rate
    )
    return result


@router.get("/{client_id}/risk-adjusted-projection")
def get_risk_adjusted_projection(
    client_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get retirement projection report with risk profile details"""
    try:
        # Verify client access with firm filtering
        query = db.query(Client).filter(Client.id == client_id)
        query = get_firm_filtered_query(query, Client, current_user)
        client = query.first()
        
        if not client:
            raise HTTPException(status_code=404, detail="Client not found")
        
        projections = RiskAdjustedProjections(db)
        result = projections.generate_projection_report(client_id)
        return result
    except Exception as e:
        import traceback
        print(f"Error in get_risk_adjusted_projection: {str(e)}")
        print(f"Error type: {type(e).__name__}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/{client_id}/calculate-with-parameters")
def calculate_with_parameters(
    client_id: int,
    parameters: dict,
    db: Session = Depends(get_db)
):
    """Calculate retirement projections with custom parameters"""
    try:
        # Simplified client access without firm filtering for debugging
        client = db.query(Client).filter(Client.id == client_id).first()
        
        if not client:
            raise HTTPException(status_code=404, detail="Client not found")
        
        projections = RiskAdjustedProjections(db)
        result = projections.generate_projection_report_with_parameters(client_id, parameters)
        return result
    except Exception as e:
        import traceback
        print(f"Error in calculate_with_parameters: {str(e)}")
        print(f"Error type: {type(e).__name__}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{client_id}/compare-risk-scenarios")
def compare_risk_scenarios(
    client_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Compare retirement outcomes across different risk profiles"""
    try:
        # Verify client access with firm filtering
        query = db.query(Client).filter(Client.id == client_id)
        query = get_firm_filtered_query(query, Client, current_user)
        client = query.first()
        
        if not client:
            raise HTTPException(status_code=404, detail="Client not found")
        
        projections = RiskAdjustedProjections(db)
        result = projections.compare_risk_scenarios(client_id)
        return result
    except Exception as e:
        import traceback
        print(f"Error in compare_risk_scenarios: {str(e)}")
        print(f"Error type: {type(e).__name__}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


# RECURRING EXPENSES ENDPOINTS

@router.get("/{client_id}/recurring-expenses", response_model=List[RecurringExpenseResponse])
def get_recurring_expenses(
    client_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all recurring expenses for a client"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    recurring_expenses = db.query(RecurringExpense).filter(
        RecurringExpense.client_id == client_id
    ).all()
    
    return recurring_expenses


@router.post("/{client_id}/recurring-expenses", response_model=RecurringExpenseResponse)
def create_recurring_expense(
    client_id: int, 
    recurring_expense: RecurringExpenseCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new recurring expense for a client"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Create recurring expense
    db_recurring_expense = RecurringExpense(
        client_id=client_id,
        **recurring_expense.dict()
    )
    db.add(db_recurring_expense)
    db.commit()
    db.refresh(db_recurring_expense)
    
    return db_recurring_expense


@router.get("/{client_id}/recurring-expenses/{recurring_expense_id}", response_model=RecurringExpenseResponse)
def get_recurring_expense(
    client_id: int, 
    recurring_expense_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a specific recurring expense"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    recurring_expense = db.query(RecurringExpense).filter(
        RecurringExpense.id == recurring_expense_id,
        RecurringExpense.client_id == client_id
    ).first()
    
    if not recurring_expense:
        raise HTTPException(status_code=404, detail="Recurring expense not found")
    
    return recurring_expense


@router.put("/{client_id}/recurring-expenses/{recurring_expense_id}", response_model=RecurringExpenseResponse)
def update_recurring_expense(
    client_id: int, 
    recurring_expense_id: int, 
    recurring_expense_update: RecurringExpenseUpdate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update a recurring expense"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    recurring_expense = db.query(RecurringExpense).filter(
        RecurringExpense.id == recurring_expense_id,
        RecurringExpense.client_id == client_id
    ).first()
    
    if not recurring_expense:
        raise HTTPException(status_code=404, detail="Recurring expense not found")
    
    # Update the recurring expense
    update_data = recurring_expense_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(recurring_expense, field, value)
    
    db.commit()
    db.refresh(recurring_expense)
    
    return recurring_expense


@router.delete("/{client_id}/recurring-expenses/{recurring_expense_id}")
def delete_recurring_expense(
    client_id: int, 
    recurring_expense_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete a recurring expense"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    recurring_expense = db.query(RecurringExpense).filter(
        RecurringExpense.id == recurring_expense_id,
        RecurringExpense.client_id == client_id
    ).first()
    
    if not recurring_expense:
        raise HTTPException(status_code=404, detail="Recurring expense not found")
    
    db.delete(recurring_expense)
    db.commit()
    
    return {"message": "Recurring expense deleted successfully"}