"""
Multi-tenant firm-aware clients API
All endpoints include proper firm-level data isolation and access control
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from app.core.database import get_db
from app.core.auth import get_current_user, get_current_active_user, AuthorizationError
from app.middleware.auth import get_firm_filtered_query
from app.models import Client, FamilyMember, User, AuditLog
from app.models.financial import KiwiSaverAccount, RiskProfile, LumpSum
from app.schemas import (
    ClientCreate, ClientUpdate, ClientResponse, ClientSummary,
    FamilyMemberCreate, FamilyMemberUpdate, FamilyMemberResponse
)
from pydantic import BaseModel
from app.services.kiwisaver_calculator import KiwiSaverCalculator

router = APIRouter()


class KiwiSaverCalculationRequest(BaseModel):
    employment_income: float = 0
    marginal_tax_rate: float = 30.0
    voluntary_savings: float = 0
    current_balance: float = 0
    provider_name: str = ""
    risk_profile: str = ""  # No default - will use firm's first risk profile if empty
    contribution_rate: float = 3.0
    employer_contribution_rate: float = 3.0
    maturity_age: int = 65
    already_in_kiwisaver: bool = False


# CLIENT ENDPOINTS

@router.post("/", response_model=ClientResponse)
def create_client(
    client: ClientCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new client with firm association"""
    
    # Check if user has permission to create clients
    if not current_user.can_create_clients and not current_user.is_super_admin:
        raise AuthorizationError("Permission denied: cannot create clients")
    
    try:
        # Extract client data and add firm association
        client_data = client.dict(exclude={'family_members', 'addresses'})
        client_data['firm_id'] = current_user.firm_id
        client_data['created_by_user_id'] = current_user.id
        
        # Set primary adviser if not specified
        if not client_data.get('primary_adviser_id'):
            client_data['primary_adviser_id'] = current_user.id
        
        db_client = Client(**client_data)
        db.add(db_client)
        db.flush()  # Get client ID
        
        # Create family members
        for family_member in client.family_members:
            db_family_member = FamilyMember(
                client_id=db_client.id,
                **family_member.dict()
            )
            db.add(db_family_member)
        
        db.commit()
        db.refresh(db_client)
        
        # Log the creation
        audit_log = AuditLog.log_action(
            user=current_user,
            action="create",
            resource_type="client",
            resource_id=db_client.id,
            description=f"Created client: {db_client.full_name}",
            severity="info",
            category="data"
        )
        db.add(audit_log)
        db.commit()
        
        return db_client
        
    except Exception as e:
        db.rollback()
        # Log the actual error for debugging
        import traceback
        error_detail = f"Failed to create client: {str(e)}\n{traceback.format_exc()}"
        print(error_detail)
        # For now, show the actual error in development
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )


@router.get("/", response_model=List[ClientSummary])
def list_clients(
    skip: int = 0, 
    limit: int = 100, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """List clients with firm-level filtering"""
    
    # Base query with firm filtering
    query = db.query(Client).filter(Client.is_active == True)
    query = get_firm_filtered_query(query, Client, current_user)
    
    # If user can't view all clients, filter to their assigned clients only
    if not current_user.can_view_all_clients and not current_user.is_super_admin:
        query = query.filter(
            (Client.primary_adviser_id == current_user.id) | 
            (Client.created_by_user_id == current_user.id)
        )
    
    clients = query.offset(skip).limit(limit).all()
    return clients


@router.get("/{client_id}", response_model=ClientSummary)
def get_client(
    client_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a specific client with access control"""
    
    # Query with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    
    client = query.first()
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Check if user has access to this specific client
    # For now, allow access if client belongs to user's firm (already filtered)
    # TODO: Implement more granular client access control
    
    return client


@router.put("/{client_id}", response_model=ClientResponse)
def update_client(
    client_id: int, 
    client_update: ClientUpdate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update a client with access control"""
    
    # Get client with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Check access
    # Access control handled by firm filtering above
    
    # Update client
    update_data = client_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(client, field, value)
    
    db.commit()
    db.refresh(client)
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="client",
        resource_id=client.id,
        description=f"Updated client: {client.full_name}",
        severity="info",
        category="data"
    )
    db.add(audit_log)
    db.commit()
    
    return client


@router.delete("/{client_id}")
def delete_client(
    client_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Soft delete a client"""
    
    # Get client with firm filtering
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Check access
    # Access control handled by firm filtering above
    
    # Soft delete
    client.is_active = False
    db.commit()
    
    # Log the deletion
    audit_log = AuditLog.log_action(
        user=current_user,
        action="delete",
        resource_type="client",
        resource_id=client.id,
        description=f"Deleted client: {client.full_name}",
        severity="warning",
        category="data"
    )
    db.add(audit_log)
    db.commit()
    
    return {"message": "Client deactivated successfully"}


# FAMILY MEMBER ENDPOINTS

@router.get("/{client_id}/family-members", response_model=List[FamilyMemberResponse])
def get_family_members(
    client_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get family members for a client"""
    
    # Verify client access
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Access control handled by firm filtering above
    
    return db.query(FamilyMember).filter(FamilyMember.client_id == client_id).all()


@router.post("/{client_id}/family-members", response_model=FamilyMemberResponse)
def add_family_member(
    client_id: int, 
    family_member: FamilyMemberCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Add a family member to a client"""
    
    # Verify client access
    query = db.query(Client).filter(Client.id == client_id)
    query = get_firm_filtered_query(query, Client, current_user)
    client = query.first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Access control handled by firm filtering above
    
    db_family_member = FamilyMember(client_id=client_id, **family_member.dict())
    db.add(db_family_member)
    db.commit()
    db.refresh(db_family_member)
    
    # Log the addition
    audit_log = AuditLog.log_action(
        user=current_user,
        action="create",
        resource_type="family_member",
        resource_id=db_family_member.id,
        description=f"Added family member: {db_family_member.full_name} to client {client.full_name}",
        severity="info",
        category="data"
    )
    db.add(audit_log)
    db.commit()
    
    return db_family_member


@router.put("/{client_id}/family-members/{member_id}", response_model=FamilyMemberResponse)
def update_family_member(
    client_id: int, 
    member_id: int, 
    member_update: FamilyMemberUpdate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update a family member"""
    
    # Verify client access
    # Access control handled by firm filtering above
    
    # Get family member with client relationship check
    family_member = db.query(FamilyMember).join(Client).filter(
        FamilyMember.id == member_id, 
        FamilyMember.client_id == client_id,
        Client.firm_id == current_user.firm_id
    ).first()
    
    if family_member is None:
        raise HTTPException(status_code=404, detail="Family member not found")
    
    update_data = member_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(family_member, field, value)
    
    db.commit()
    db.refresh(family_member)
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="family_member",
        resource_id=family_member.id,
        description=f"Updated family member: {family_member.full_name}",
        severity="info",
        category="data"
    )
    db.add(audit_log)
    db.commit()
    
    return family_member


@router.delete("/{client_id}/family-members/{member_id}")
def delete_family_member(
    client_id: int, 
    member_id: int, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete a family member"""
    
    # Verify client access
    # Access control handled by firm filtering above
    
    # Get family member with client relationship check
    family_member = db.query(FamilyMember).join(Client).filter(
        FamilyMember.id == member_id, 
        FamilyMember.client_id == client_id,
        Client.firm_id == current_user.firm_id
    ).first()
    
    if family_member is None:
        raise HTTPException(status_code=404, detail="Family member not found")
    
    db.delete(family_member)
    db.commit()
    
    # Log the deletion
    audit_log = AuditLog.log_action(
        user=current_user,
        action="delete",
        resource_type="family_member",
        resource_id=member_id,
        description=f"Deleted family member: {family_member.full_name}",
        severity="warning",
        category="data"
    )
    db.add(audit_log)
    db.commit()
    
    return {"message": "Family member deleted successfully"}


# KIWISAVER CALCULATION ENDPOINT

@router.post("/{client_id}/kiwisaver/{member_id}/calculate")
def calculate_kiwisaver_projection(
    client_id: int,
    member_id: int,
    request: KiwiSaverCalculationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Calculate KiwiSaver projection for a family member with firm context"""
    
    try:
        print(f"Calculate KiwiSaver: client_id={client_id}, member_id={member_id}")
        print(f"Request data: {request.dict()}")
        
        # Get family member with firm filtering
        family_member = db.query(FamilyMember).join(Client).filter(
            FamilyMember.id == member_id,
            FamilyMember.client_id == client_id,
            Client.firm_id == current_user.firm_id
        ).first()
        
        if family_member is None:
            raise HTTPException(status_code=404, detail="Family member not found")
    
        # Get or create KiwiSaver account
        kiwisaver_account = db.query(KiwiSaverAccount).filter(
            KiwiSaverAccount.family_member_id == member_id,
            KiwiSaverAccount.client_id == client_id
        ).first()
        
        if kiwisaver_account is None:
            # Create default KiwiSaver account if none exists
            kiwisaver_account = KiwiSaverAccount(
                client_id=client_id,
                family_member_id=member_id,
                current_balance=request.current_balance,
                contribution_rate=request.contribution_rate,
                employer_contribution_rate=request.employer_contribution_rate,
                voluntary_contributions=request.voluntary_savings,
                maturity_age=request.maturity_age,
                provider_name=request.provider_name
            )
            db.add(kiwisaver_account)
            db.commit()
            db.refresh(kiwisaver_account)
        else:
            # Update existing account with request data
            kiwisaver_account.current_balance = request.current_balance
            kiwisaver_account.contribution_rate = request.contribution_rate
            kiwisaver_account.employer_contribution_rate = request.employer_contribution_rate
            kiwisaver_account.voluntary_contributions = request.voluntary_savings
            kiwisaver_account.maturity_age = request.maturity_age
            kiwisaver_account.provider_name = request.provider_name
            # Only update employment_income if it differs from annual_income
            if request.employment_income != family_member.annual_income:
                kiwisaver_account.employment_income = request.employment_income
            else:
                kiwisaver_account.employment_income = None
            # Note: risk_profile is stored as enum in KiwiSaverAccount, but we use RiskProfile table for calculations
            db.commit()
    
        # Get firm-specific risk profile by name or ID
        risk_profile = None
        
        # First try to find by name (case-insensitive)
        if request.risk_profile:
            risk_profile = db.query(RiskProfile).filter(
                func.lower(RiskProfile.name) == request.risk_profile.lower(),
                (RiskProfile.firm_id == current_user.firm_id) | (RiskProfile.firm_id.is_(None))
            ).first()
        
        # If not found, get the first available risk profile for the firm
        if risk_profile is None:
            risk_profile = db.query(RiskProfile).filter(
                (RiskProfile.firm_id == current_user.firm_id) | (RiskProfile.firm_id.is_(None))
            ).order_by(RiskProfile.id).first()
        
        if risk_profile is None:
            raise HTTPException(status_code=500, detail="No risk profiles configured for this firm")
        
        # Calculate projection
        # Use employment_income from account if set, otherwise use family member's annual_income
        effective_employment_income = (
            kiwisaver_account.employment_income 
            if kiwisaver_account.employment_income is not None 
            else family_member.annual_income or 0
        )
        
        calculator = KiwiSaverCalculator(db)
        projection_result = calculator.generate_projection(
            kiwisaver_account=kiwisaver_account,
            family_member=family_member,
            risk_profile=risk_profile,
            employment_income=effective_employment_income,
            marginal_tax_rate=request.marginal_tax_rate,
            voluntary_savings=request.voluntary_savings,
            use_current_balance=request.already_in_kiwisaver
        )
        
        # Generate chart data
        chart_data = calculator.generate_chart_data(projection_result['projections'])
    
        # Calculate today's value of final amounts
        years_to_maturity = projection_result['years_to_maturity']
        final_target_today = calculator.calculate_today_value(
            projection_result['final_target'], years_to_maturity
        )
        final_low_today = calculator.calculate_today_value(
            projection_result['final_low'], years_to_maturity
        )
        
        # Log the calculation
        audit_log = AuditLog.log_action(
            user=current_user,
            action="calculate",
            resource_type="kiwisaver_projection",
            resource_id=member_id,
            description=f"Calculated KiwiSaver projection for {family_member.full_name}",
            severity="info",
            category="calculation"
        )
        db.add(audit_log)
        db.commit()
        
        return {
            "member_info": {
                "name": f"{family_member.first_name} {family_member.last_name}",
                "age": projection_result['current_age'],
                "maturity_age": projection_result['maturity_age'],
                "years_to_maturity": years_to_maturity
            },
            "account_info": {
                "provider": kiwisaver_account.provider_name,
                "current_balance": kiwisaver_account.current_balance,
                "contribution_rate": kiwisaver_account.contribution_rate,
                "employer_contribution_rate": kiwisaver_account.employer_contribution_rate,
                "voluntary_contributions": request.voluntary_savings,
                "risk_profile": risk_profile.name if risk_profile else "Balanced"
            },
            "projections": {
                "final_target": projection_result['final_target'],
                "final_low": projection_result['final_low'],
                "final_target_today": final_target_today,
                "final_low_today": final_low_today,
                "total_member_contributions": projection_result['total_member_contributions'],
                "total_employer_contributions": projection_result['total_employer_contributions'],
                "total_tax_credits": projection_result['total_tax_credits']
            },
            "chart_data": chart_data,
            "detailed_projections": projection_result['projections']
        }
        
    except Exception as e:
        print(f"Error in calculate_kiwisaver_projection: {str(e)}")
        print(f"Error type: {type(e).__name__}")
        import traceback
        print(f"Traceback: {traceback.format_exc()}")
        raise


# KIWISAVER ACCOUNT ENDPOINTS

class KiwiSaverAccountCreate(BaseModel):
    client_id: Optional[int] = None  # Will be set from URL
    family_member_id: int
    provider_name: str = ""
    scheme_name: str = ""
    current_balance: float = 0.0
    contribution_rate: float = 3.0
    employer_contribution_rate: float = 3.0
    voluntary_contributions: float = 0.0
    employment_income: Optional[float] = None
    risk_profile: str = "balanced"
    maturity_age: int = 65
    already_in_kiwisaver: bool = True


class KiwiSaverAccountUpdate(BaseModel):
    provider_name: Optional[str] = None
    scheme_name: Optional[str] = None
    current_balance: Optional[float] = None
    contribution_rate: Optional[float] = None
    employer_contribution_rate: Optional[float] = None
    voluntary_contributions: Optional[float] = None
    employment_income: Optional[float] = None
    risk_profile: Optional[str] = None
    maturity_age: Optional[int] = None
    already_in_kiwisaver: Optional[bool] = None


class KiwiSaverAccountResponse(BaseModel):
    id: int
    client_id: int
    family_member_id: int
    provider_name: str
    scheme_name: str
    current_balance: float
    contribution_rate: float
    employer_contribution_rate: float
    voluntary_contributions: float
    employment_income: Optional[float] = None
    risk_profile: str
    maturity_age: int
    already_in_kiwisaver: bool
    family_member: Optional[dict] = None

    class Config:
        from_attributes = True


@router.get("/{client_id}/kiwisaver-accounts/", response_model=List[KiwiSaverAccountResponse])
def get_kiwisaver_accounts(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all KiwiSaver accounts for a client"""
    query = db.query(Client).filter(Client.id == client_id)
    client = get_firm_filtered_query(query, Client, current_user).first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    accounts = db.query(KiwiSaverAccount).filter(
        KiwiSaverAccount.client_id == client_id
    ).all()
    
    result = []
    for account in accounts:
        account_dict = {
            "id": account.id,
            "client_id": account.client_id,
            "family_member_id": account.family_member_id,
            "provider_name": account.provider_name or "",
            "scheme_name": account.scheme_name or "",
            "current_balance": account.current_balance,
            "contribution_rate": account.contribution_rate,
            "employer_contribution_rate": account.employer_contribution_rate,
            "voluntary_contributions": account.voluntary_contributions or 0.0,
            "employment_income": account.employment_income,
            "risk_profile": account.risk_profile.value if account.risk_profile else "balanced",
            "maturity_age": account.maturity_age,
            "already_in_kiwisaver": account.already_in_kiwisaver,
            "family_member": {
                "id": account.family_member.id,
                "first_name": account.family_member.first_name,
                "last_name": account.family_member.last_name
            } if account.family_member else None
        }
        result.append(account_dict)
    
    return result


@router.get("/{client_id}/kiwisaver-accounts/{account_id}/", response_model=KiwiSaverAccountResponse)
def get_kiwisaver_account(
    client_id: int,
    account_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a specific KiwiSaver account"""
    query = db.query(Client).filter(Client.id == client_id)
    client = get_firm_filtered_query(query, Client, current_user).first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    account = db.query(KiwiSaverAccount).filter(
        KiwiSaverAccount.id == account_id,
        KiwiSaverAccount.client_id == client_id
    ).first()
    
    if account is None:
        raise HTTPException(status_code=404, detail="KiwiSaver account not found")
    
    return {
        "id": account.id,
        "client_id": account.client_id,
        "family_member_id": account.family_member_id,
        "provider_name": account.provider_name or "",
        "scheme_name": account.scheme_name or "",
        "current_balance": account.current_balance,
        "contribution_rate": account.contribution_rate,
        "employer_contribution_rate": account.employer_contribution_rate,
        "voluntary_contributions": account.voluntary_contributions or 0.0,
        "employment_income": account.employment_income,
        "risk_profile": account.risk_profile.value if account.risk_profile else "balanced",
        "maturity_age": account.maturity_age,
        "already_in_kiwisaver": account.already_in_kiwisaver,
        "family_member": {
            "id": account.family_member.id,
            "first_name": account.family_member.first_name,
            "last_name": account.family_member.last_name
        } if account.family_member else None
    }


@router.get("/{client_id}/family-members/{member_id}/kiwisaver-account/", response_model=Optional[KiwiSaverAccountResponse])
def get_family_member_kiwisaver_account(
    client_id: int,
    member_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get KiwiSaver account for a specific family member"""
    query = db.query(Client).filter(Client.id == client_id)
    client = get_firm_filtered_query(query, Client, current_user).first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    account = db.query(KiwiSaverAccount).filter(
        KiwiSaverAccount.family_member_id == member_id,
        KiwiSaverAccount.client_id == client_id
    ).first()
    
    if account is None:
        return None
    
    return {
        "id": account.id,
        "client_id": account.client_id,
        "family_member_id": account.family_member_id,
        "provider_name": account.provider_name or "",
        "scheme_name": account.scheme_name or "",
        "current_balance": account.current_balance,
        "contribution_rate": account.contribution_rate,
        "employer_contribution_rate": account.employer_contribution_rate,
        "voluntary_contributions": account.voluntary_contributions or 0.0,
        "employment_income": account.employment_income,
        "risk_profile": account.risk_profile.value if account.risk_profile else "balanced",
        "maturity_age": account.maturity_age,
        "already_in_kiwisaver": account.already_in_kiwisaver,
        "family_member": {
            "id": account.family_member.id,
            "first_name": account.family_member.first_name,
            "last_name": account.family_member.last_name
        } if account.family_member else None
    }


@router.post("/{client_id}/kiwisaver-accounts/", response_model=KiwiSaverAccountResponse)
def create_kiwisaver_account(
    client_id: int,
    account: KiwiSaverAccountCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new KiwiSaver account"""
    query = db.query(Client).filter(Client.id == client_id)
    client = get_firm_filtered_query(query, Client, current_user).first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Verify family member exists and belongs to this client
    family_member = db.query(FamilyMember).filter(
        FamilyMember.id == account.family_member_id,
        FamilyMember.client_id == client_id
    ).first()
    
    if family_member is None:
        raise HTTPException(status_code=404, detail="Family member not found")
    
    # Check if account already exists for this family member
    existing_account = db.query(KiwiSaverAccount).filter(
        KiwiSaverAccount.family_member_id == account.family_member_id,
        KiwiSaverAccount.client_id == client_id
    ).first()
    
    if existing_account:
        raise HTTPException(status_code=400, detail="KiwiSaver account already exists for this family member")
    
    # Convert risk_profile string to enum
    try:
        from app.models.financial import RiskProfileEnum
        risk_profile_enum = RiskProfileEnum(account.risk_profile.lower())
    except ValueError:
        risk_profile_enum = RiskProfileEnum.BALANCED
    
    # Only set employment_income if it differs from family member's annual_income
    employment_income_to_save = None
    if account.employment_income is not None and account.employment_income != family_member.annual_income:
        employment_income_to_save = account.employment_income
    
    new_account = KiwiSaverAccount(
        client_id=client_id,
        family_member_id=account.family_member_id,
        provider_name=account.provider_name,
        scheme_name=account.scheme_name,
        current_balance=account.current_balance,
        contribution_rate=account.contribution_rate,
        employer_contribution_rate=account.employer_contribution_rate,
        voluntary_contributions=account.voluntary_contributions,
        employment_income=employment_income_to_save,
        risk_profile=risk_profile_enum,
        maturity_age=account.maturity_age,
        already_in_kiwisaver=account.already_in_kiwisaver
    )
    
    db.add(new_account)
    db.commit()
    db.refresh(new_account)
    
    return {
        "id": new_account.id,
        "client_id": new_account.client_id,
        "family_member_id": new_account.family_member_id,
        "provider_name": new_account.provider_name or "",
        "scheme_name": new_account.scheme_name or "",
        "current_balance": new_account.current_balance,
        "contribution_rate": new_account.contribution_rate,
        "employer_contribution_rate": new_account.employer_contribution_rate,
        "voluntary_contributions": new_account.voluntary_contributions or 0.0,
        "employment_income": new_account.employment_income,
        "risk_profile": new_account.risk_profile.value,
        "maturity_age": new_account.maturity_age,
        "already_in_kiwisaver": new_account.already_in_kiwisaver,
        "family_member": {
            "id": new_account.family_member.id,
            "first_name": new_account.family_member.first_name,
            "last_name": new_account.family_member.last_name
        }
    }


@router.put("/{client_id}/kiwisaver-accounts/{account_id}/", response_model=KiwiSaverAccountResponse)
def update_kiwisaver_account(
    client_id: int,
    account_id: int,
    account_update: KiwiSaverAccountUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update a KiwiSaver account"""
    query = db.query(Client).filter(Client.id == client_id)
    client = get_firm_filtered_query(query, Client, current_user).first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    account = db.query(KiwiSaverAccount).filter(
        KiwiSaverAccount.id == account_id,
        KiwiSaverAccount.client_id == client_id
    ).first()
    
    if account is None:
        raise HTTPException(status_code=404, detail="KiwiSaver account not found")
    
    # Update fields that are provided
    update_data = account_update.dict(exclude_unset=True)
    
    if "risk_profile" in update_data:
        try:
            from app.models.financial import RiskProfileEnum
            update_data["risk_profile"] = RiskProfileEnum(update_data["risk_profile"].lower())
        except ValueError:
            update_data["risk_profile"] = RiskProfileEnum.BALANCED
    
    # Handle employment_income specially
    if "employment_income" in update_data:
        # Get the family member to check annual_income
        family_member = db.query(FamilyMember).filter(
            FamilyMember.id == account.family_member_id
        ).first()
        
        if family_member:
            # Only save employment_income if it differs from annual_income
            if update_data["employment_income"] == family_member.annual_income:
                update_data["employment_income"] = None
    
    for field, value in update_data.items():
        setattr(account, field, value)
    
    db.commit()
    db.refresh(account)
    
    return {
        "id": account.id,
        "client_id": account.client_id,
        "family_member_id": account.family_member_id,
        "provider_name": account.provider_name or "",
        "scheme_name": account.scheme_name or "",
        "current_balance": account.current_balance,
        "contribution_rate": account.contribution_rate,
        "employer_contribution_rate": account.employer_contribution_rate,
        "voluntary_contributions": account.voluntary_contributions or 0.0,
        "employment_income": account.employment_income,
        "risk_profile": account.risk_profile.value,
        "maturity_age": account.maturity_age,
        "already_in_kiwisaver": account.already_in_kiwisaver,
        "family_member": {
            "id": account.family_member.id,
            "first_name": account.family_member.first_name,
            "last_name": account.family_member.last_name
        } if account.family_member else None
    }


@router.delete("/{client_id}/kiwisaver-accounts/{account_id}/")
def delete_kiwisaver_account(
    client_id: int,
    account_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete a KiwiSaver account"""
    query = db.query(Client).filter(Client.id == client_id)
    client = get_firm_filtered_query(query, Client, current_user).first()
    
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    
    account = db.query(KiwiSaverAccount).filter(
        KiwiSaverAccount.id == account_id,
        KiwiSaverAccount.client_id == client_id
    ).first()
    
    if account is None:
        raise HTTPException(status_code=404, detail="KiwiSaver account not found")
    
    db.delete(account)
    db.commit()
    
    return {"message": "KiwiSaver account deleted successfully"}