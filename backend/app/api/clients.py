"""
Multi-tenant firm-aware clients API
All endpoints include proper firm-level data isolation and access control
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.core.auth import get_current_user, get_current_active_user, AuthorizationError
from app.middleware.auth import get_firm_filtered_query
from app.models import Client, FamilyMember, User, AuditLog
from app.models.financial import KiwiSaverAccount, RiskProfile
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
    risk_profile: str = "Balanced"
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
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create client"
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


@router.get("/{client_id}", response_model=ClientResponse)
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
    
    # Verify client access
    # Access control handled by firm filtering above
    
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
        db.commit()
    
    # Get firm-specific risk profile
    risk_profile = db.query(RiskProfile).filter(
        RiskProfile.name == request.risk_profile,
        (RiskProfile.firm_id == current_user.firm_id) | (RiskProfile.firm_id.is_(None))
    ).first()
    
    if risk_profile is None:
        # Default to balanced risk profile
        risk_profile = db.query(RiskProfile).filter(
            RiskProfile.name == "Balanced"
        ).first()
    
    if risk_profile is None:
        raise HTTPException(status_code=500, detail="No risk profiles configured")
    
    # Calculate projection
    calculator = KiwiSaverCalculator()
    projection_result = calculator.generate_projection(
        kiwisaver_account=kiwisaver_account,
        family_member=family_member,
        risk_profile=risk_profile,
        employment_income=request.employment_income,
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