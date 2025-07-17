from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from app.core.database import get_db
from app.core.auth import get_current_active_user
from app.middleware.auth import get_firm_filtered_query
from app.models import Client, IncomeStream, ExpenseCategory, ExpenseGroup, ExpenseTemplate, LumpSum, RetirementProjection, User, RecurringExpense, ExpenseTypeEnum
from app.models.financial import Mortgage
from app.schemas import (
    IncomeStreamCreate, IncomeStreamUpdate, IncomeStreamResponse,
    ExpenseCategoryCreate, ExpenseCategoryUpdate, ExpenseCategoryResponse,
    LumpSumCreate, LumpSumUpdate, LumpSumResponse,
    RecurringExpenseCreate, RecurringExpenseUpdate, RecurringExpenseResponse,
    RetirementProjectionCreate, RetirementProjectionUpdate, RetirementProjectionResponse,
    RetirementSummary
)
from app.schemas.financial import MortgageCreate, MortgageUpdate, MortgageResponse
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
def create_income_stream(
    client_id: int, 
    income: IncomeStreamCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    try:
        # Get client with firm filtering
        query = db.query(Client).filter(Client.id == client_id)
        query = get_firm_filtered_query(query, Client, current_user)
        client = query.first()
        
        if client is None:
            raise HTTPException(status_code=404, detail="Client not found")
        
        db_income = IncomeStream(client_id=client_id, **income.dict())
        db.add(db_income)
        db.commit()
        db.refresh(db_income)
        return db_income
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create income stream: {str(e)}")


@router.get("/{client_id}/income", response_model=List[IncomeStreamResponse])
def get_income_streams(
    client_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    try:
        # Get client with firm filtering
        query = db.query(Client).filter(Client.id == client_id)
        query = get_firm_filtered_query(query, Client, current_user)
        client = query.first()
        
        if client is None:
            raise HTTPException(status_code=404, detail="Client not found")
        
        # Get income streams with family member data
        from sqlalchemy.orm import joinedload
        income_streams = db.query(IncomeStream).options(joinedload(IncomeStream.family_member)).filter(IncomeStream.client_id == client_id).all()
        return income_streams
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get income streams: {str(e)}")


@router.put("/{client_id}/income/{income_id}", response_model=IncomeStreamResponse)
def update_income_stream(
    client_id: int, 
    income_id: int, 
    income_update: IncomeStreamUpdate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    # Verify client belongs to user's firm
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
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
def delete_income_stream(
    client_id: int, 
    income_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    # Verify client belongs to user's firm
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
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


# EXPENSE GROUPS AND TEMPLATES ENDPOINTS

@router.get("/expense-groups")
def get_expense_groups(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get expense groups for the current firm"""
    # Get firm-specific expense groups
    expense_groups = db.query(ExpenseGroup).filter(
        ExpenseGroup.firm_id == current_user.firm_id,
        ExpenseGroup.is_active == True
    ).order_by(ExpenseGroup.display_order).all()
    
    return expense_groups


@router.get("/expense-groups/{group_id}/templates")
def get_expense_templates(
    group_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get expense templates for a specific group"""
    # Verify the group belongs to the current firm
    expense_group = db.query(ExpenseGroup).filter(
        ExpenseGroup.id == group_id,
        ExpenseGroup.firm_id == current_user.firm_id,
        ExpenseGroup.is_active == True
    ).first()
    
    if not expense_group:
        raise HTTPException(status_code=404, detail="Expense group not found")
    
    # Get templates for this group
    templates = db.query(ExpenseTemplate).filter(
        ExpenseTemplate.expense_group_id == group_id,
        ExpenseTemplate.firm_id == current_user.firm_id,
        ExpenseTemplate.is_active == True
    ).order_by(ExpenseTemplate.display_order).all()
    
    return templates


@router.get("/{client_id}/expenses-grouped")
def get_expenses_grouped(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get client expenses grouped by category"""
    from sqlalchemy.orm import joinedload
    
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Get all expense groups for the firm
    expense_groups = db.query(ExpenseGroup).filter(
        ExpenseGroup.firm_id == current_user.firm_id,
        ExpenseGroup.is_active == True
    ).order_by(ExpenseGroup.display_order).all()
    
    # Get client expenses with group info
    client_expenses = db.query(ExpenseCategory).options(
        joinedload(ExpenseCategory.expense_group),
        joinedload(ExpenseCategory.template)
    ).filter(ExpenseCategory.client_id == client_id).all()
    
    # Group expenses by category
    grouped_expenses = {}
    for group in expense_groups:
        group_expenses = [e for e in client_expenses if e.expense_group_id == group.id]
        
        # Calculate group total
        group_total = 0
        for expense in group_expenses:
            multipliers = {
                'WEEKLY': 52,
                'FORTNIGHTLY': 26,
                'MONTHLY': 12,
                'QUARTERLY': 4,
                'ANNUALLY': 1
            }
            annual_amount = expense.current_amount * multipliers.get(expense.frequency.value if hasattr(expense.frequency, 'value') else expense.frequency, 1)
            group_total += annual_amount
        
        grouped_expenses[group.id] = {
            'group': {
                'id': group.id,
                'name': group.name,
                'description': group.description,
                'icon': group.icon,
                'display_order': group.display_order
            },
            'expenses': group_expenses,
            'total_annual': group_total,
            'templates': db.query(ExpenseTemplate).filter(
                ExpenseTemplate.expense_group_id == group.id,
                ExpenseTemplate.firm_id == current_user.firm_id,
                ExpenseTemplate.is_active == True
            ).order_by(ExpenseTemplate.display_order).all()
        }
    
    return grouped_expenses


@router.post("/{client_id}/expenses-from-template")
def create_expense_from_template(
    client_id: int,
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create an expense from a template"""
    # Verify client access
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Get the template
    template = db.query(ExpenseTemplate).filter(
        ExpenseTemplate.id == template_id,
        ExpenseTemplate.firm_id == current_user.firm_id,
        ExpenseTemplate.is_active == True
    ).first()
    
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    # Map expense group to expense type
    expense_type_mapping = {
        'Accommodation Spending': ExpenseTypeEnum.ACCOMMODATION,
        'Living Spending': ExpenseTypeEnum.LIVING,
        'Education Costs': ExpenseTypeEnum.EDUCATION,
        'Financial Spending': ExpenseTypeEnum.FINANCIAL,
        'Discretionary Spending': ExpenseTypeEnum.DISCRETIONARY
    }
    
    # Get the expense group to determine type
    expense_group = db.query(ExpenseGroup).filter(
        ExpenseGroup.id == template.expense_group_id
    ).first()
    
    expense_type = expense_type_mapping.get(expense_group.name, ExpenseTypeEnum.OTHER)
    
    # Convert frequency to uppercase for the enum
    frequency_str = template.suggested_frequency.upper() if template.suggested_frequency else 'MONTHLY'
    
    # Create expense from template
    db_expense = ExpenseCategory(
        client_id=client_id,
        expense_group_id=template.expense_group_id,
        template_id=template.id,
        description=template.name,
        expense_type=expense_type,
        frequency=frequency_str,
        current_amount=template.suggested_amount,
        future_amount=None,
        retired_amount=None,
        inflation_adjusted='yes'
    )
    
    db.add(db_expense)
    db.commit()
    db.refresh(db_expense)
    
    return db_expense


@router.get("/{client_id}/surplus-deficit")
def get_surplus_deficit_summary(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Calculate surplus/deficit for original vs advised scenarios"""
    # Verify client access
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Get all income streams and expenses
    income_streams = db.query(IncomeStream).filter(IncomeStream.client_id == client_id).all()
    expenses = db.query(ExpenseCategory).filter(ExpenseCategory.client_id == client_id).all()
    
    def get_annual_amount(amount, frequency):
        multipliers = {
            'weekly': 52,
            'fortnightly': 26,
            'monthly': 12,
            'quarterly': 4,
            'annually': 1
        }
        return amount * multipliers.get(frequency, 1)
    
    # Calculate original scenario (current amounts)
    original_income = sum(get_annual_amount(income.current_amount, income.frequency) for income in income_streams)
    original_expenses = sum(get_annual_amount(expense.current_amount, expense.frequency) for expense in expenses)
    original_surplus = original_income - original_expenses
    
    # Calculate advised scenario (future amounts if available, otherwise current)
    advised_income = sum(
        get_annual_amount(income.future_amount or income.current_amount, income.frequency) 
        for income in income_streams
    )
    advised_expenses = sum(
        get_annual_amount(expense.future_amount or expense.current_amount, expense.frequency) 
        for expense in expenses
    )
    advised_surplus = advised_income - advised_expenses
    
    return {
        'original': {
            'income': original_income,
            'expenses': original_expenses,
            'surplus_deficit': original_surplus,
            'is_surplus': original_surplus >= 0
        },
        'advised': {
            'income': advised_income,
            'expenses': advised_expenses,
            'surplus_deficit': advised_surplus,
            'is_surplus': advised_surplus >= 0
        },
        'improvement': advised_surplus - original_surplus
    }


# MORTGAGE ENDPOINTS

@router.get("/{client_id}/mortgages", response_model=List[MortgageResponse])
def get_mortgages(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all mortgages for a client"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    mortgages = db.query(Mortgage).filter(
        Mortgage.client_id == client_id,
        Mortgage.is_active == True
    ).all()
    
    # Calculate additional fields for each mortgage
    for mortgage in mortgages:
        # Current equity and LTV
        if mortgage.current_value > 0:
            mortgage.current_equity = mortgage.current_value - mortgage.current_balance
            mortgage.current_ltv = (mortgage.current_balance / mortgage.current_value) * 100
        
        # Advised equity and LTV
        if mortgage.advised_value and mortgage.advised_balance:
            mortgage.advised_equity = mortgage.advised_value - mortgage.advised_balance
            mortgage.advised_ltv = (mortgage.advised_balance / mortgage.advised_value) * 100
    
    return mortgages


@router.post("/{client_id}/mortgages", response_model=MortgageResponse)
def create_mortgage(
    client_id: int,
    mortgage: MortgageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new mortgage for a client"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Create mortgage
    db_mortgage = Mortgage(
        client_id=client_id,
        **mortgage.dict(),
        is_active=True
    )
    db.add(db_mortgage)
    db.commit()
    db.refresh(db_mortgage)
    
    # Calculate additional fields
    if db_mortgage.current_value > 0:
        db_mortgage.current_equity = db_mortgage.current_value - db_mortgage.current_balance
        db_mortgage.current_ltv = (db_mortgage.current_balance / db_mortgage.current_value) * 100
    
    return db_mortgage


@router.get("/{client_id}/mortgages/{mortgage_id}", response_model=MortgageResponse)
def get_mortgage(
    client_id: int,
    mortgage_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a specific mortgage"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    mortgage = db.query(Mortgage).filter(
        Mortgage.id == mortgage_id,
        Mortgage.client_id == client_id,
        Mortgage.is_active == True
    ).first()
    
    if not mortgage:
        raise HTTPException(status_code=404, detail="Mortgage not found")
    
    # Calculate additional fields
    if mortgage.current_value > 0:
        mortgage.current_equity = mortgage.current_value - mortgage.current_balance
        mortgage.current_ltv = (mortgage.current_balance / mortgage.current_value) * 100
    
    if mortgage.advised_value and mortgage.advised_balance:
        mortgage.advised_equity = mortgage.advised_value - mortgage.advised_balance
        mortgage.advised_ltv = (mortgage.advised_balance / mortgage.advised_value) * 100
    
    return mortgage


@router.put("/{client_id}/mortgages/{mortgage_id}", response_model=MortgageResponse)
def update_mortgage(
    client_id: int,
    mortgage_id: int,
    mortgage_update: MortgageUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update a mortgage"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    mortgage = db.query(Mortgage).filter(
        Mortgage.id == mortgage_id,
        Mortgage.client_id == client_id,
        Mortgage.is_active == True
    ).first()
    
    if not mortgage:
        raise HTTPException(status_code=404, detail="Mortgage not found")
    
    # Update the mortgage
    update_data = mortgage_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(mortgage, field, value)
    
    db.commit()
    db.refresh(mortgage)
    
    # Calculate additional fields
    if mortgage.current_value > 0:
        mortgage.current_equity = mortgage.current_value - mortgage.current_balance
        mortgage.current_ltv = (mortgage.current_balance / mortgage.current_value) * 100
    
    if mortgage.advised_value and mortgage.advised_balance:
        mortgage.advised_equity = mortgage.advised_value - mortgage.advised_balance
        mortgage.advised_ltv = (mortgage.advised_balance / mortgage.advised_value) * 100
    
    return mortgage


@router.delete("/{client_id}/mortgages/{mortgage_id}")
def delete_mortgage(
    client_id: int,
    mortgage_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete (soft) a mortgage"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    mortgage = db.query(Mortgage).filter(
        Mortgage.id == mortgage_id,
        Mortgage.client_id == client_id,
        Mortgage.is_active == True
    ).first()
    
    if not mortgage:
        raise HTTPException(status_code=404, detail="Mortgage not found")
    
    mortgage.is_active = False
    db.commit()
    
    return {"message": "Mortgage deleted successfully"}


@router.post("/{client_id}/mortgages/{mortgage_id}/calculate")
def calculate_mortgage_scenarios(
    client_id: int,
    mortgage_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Calculate mortgage repayment scenarios"""
    # Verify client access with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    mortgage = db.query(Mortgage).filter(
        Mortgage.id == mortgage_id,
        Mortgage.client_id == client_id,
        Mortgage.is_active == True
    ).first()
    
    if not mortgage:
        raise HTTPException(status_code=404, detail="Mortgage not found")
    
    from app.services.mortgage_calculator import MortgageCalculator
    
    calculator = MortgageCalculator()
    
    # Calculate current scenario
    current_result = calculator.calculate_mortgage(
        principal=mortgage.current_balance,
        interest_rate=mortgage.current_interest_rate,
        years=mortgage.current_years_remaining or mortgage.current_loan_term_years,
        payment_frequency=mortgage.current_payment_frequency,
        extra_payment=0,
        offset_balance=mortgage.current_offset_balance
    )
    
    # Calculate advised scenario if available
    advised_result = None
    if mortgage.advised_balance and mortgage.advised_interest_rate:
        advised_result = calculator.calculate_mortgage(
            principal=mortgage.advised_balance,
            interest_rate=mortgage.advised_interest_rate,
            years=mortgage.advised_years_remaining or mortgage.advised_loan_term_years or mortgage.current_loan_term_years,
            payment_frequency=mortgage.advised_payment_frequency or mortgage.current_payment_frequency,
            extra_payment=mortgage.advised_extra_payments or 0,
            offset_balance=mortgage.advised_offset_balance or 0
        )
    
    # Calculate comparison metrics
    comparison = None
    if current_result and advised_result:
        comparison = {
            "years_saved": current_result["years_to_payoff"] - advised_result["years_to_payoff"],
            "interest_saved": current_result["total_interest"] - advised_result["total_interest"],
            "total_saved": current_result["total_paid"] - advised_result["total_paid"]
        }
    
    # Store calculation results
    mortgage.calculation_metadata = {
        "current_scenario": current_result,
        "advised_scenario": advised_result,
        "comparison": comparison,
        "calculated_at": datetime.now().isoformat()
    }
    
    if comparison:
        mortgage.years_saved = comparison["years_saved"]
        mortgage.interest_saved = comparison["interest_saved"]
    
    db.commit()
    
    return {
        "current_scenario": current_result,
        "advised_scenario": advised_result,
        "comparison": comparison
    }