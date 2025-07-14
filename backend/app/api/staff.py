"""
Staff management API endpoints
Handles firm staff invitations, management, and permissions
"""
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta
import secrets
import uuid
import logging

logger = logging.getLogger(__name__)

from app.core.database import get_db
from app.core.auth import get_current_user, get_current_firm_admin, AuthorizationError
from app.middleware.auth import get_firm_filtered_query
from app.models import User, Firm, FirmInvitation, AuditLog
from app.models.firm import UserRoleEnum, FirmStatusEnum
from app.schemas.auth import (
    InvitationRequest, InvitationResponse, AcceptInvitationRequest,
    UserProfileResponse
)
from app.services.email_service import email_service
from app.services.fsp_validation_service import fsp_validation_service
from pydantic import BaseModel, EmailStr
from typing import Dict, Any

router = APIRouter()


class StaffMemberResponse(BaseModel):
    """Staff member response schema"""
    id: int
    email: str
    first_name: str
    last_name: str
    preferred_name: Optional[str] = None
    job_title: Optional[str] = None
    role: UserRoleEnum
    is_active: bool
    is_verified: bool
    last_login: Optional[datetime] = None
    created_at: datetime
    
    # Permissions
    permissions: Dict[str, bool]
    
    # Professional info
    fsp_number: Optional[str] = None
    afsl_representative_number: Optional[str] = None
    
    class Config:
        from_attributes = True


class UpdateStaffMemberRequest(BaseModel):
    """Update staff member request schema"""
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    preferred_name: Optional[str] = None
    job_title: Optional[str] = None
    role: Optional[UserRoleEnum] = None
    is_active: Optional[bool] = None
    
    # Permissions
    can_create_clients: Optional[bool] = None
    can_edit_firm_settings: Optional[bool] = None
    can_manage_staff: Optional[bool] = None
    can_view_all_clients: Optional[bool] = None
    can_run_reports: Optional[bool] = None
    can_access_assumptions: Optional[bool] = None
    
    # Professional info
    fsp_number: Optional[str] = None
    afsl_representative_number: Optional[str] = None


# INVITATION ENDPOINTS (must come before parameterized routes)

@router.post("/invitations", response_model=InvitationResponse)
def send_staff_invitation(
    request: Request,
    invitation_data: InvitationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Send invitation to join the firm"""
    
    # Check if email already exists in the firm
    existing_user = db.query(User).filter(
        User.email == invitation_data.email,
        User.firm_id == current_user.firm_id
    ).first()
    
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email already exists in your firm"
        )
    
    # Check if there's already a pending invitation
    existing_invitation = db.query(FirmInvitation).filter(
        FirmInvitation.email == invitation_data.email,
        FirmInvitation.firm_id == current_user.firm_id,
        FirmInvitation.accepted_at.is_(None),
        FirmInvitation.declined_at.is_(None),
        FirmInvitation.expires_at > datetime.utcnow()
    ).first()
    
    if existing_invitation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invitation already sent to this email"
        )
    
    # Validate FSP number for advisers
    if invitation_data.role == UserRoleEnum.ADVISER:
        if not invitation_data.fsp_number:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="FSP number is required for Adviser role"
            )
        
        # Validate FSP number against NZ FSP registry
        fsp_validation = fsp_validation_service.validate_fsp_number_sync(
            invitation_data.fsp_number, 
            db,
            use_cache=True,
            online_validation=False  # Use cached/format validation for sync requests
        )
        
        if not fsp_validation.is_valid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid FSP number: {fsp_validation.error_message}"
            )
        
        # Log if we only did format validation
        if fsp_validation.error_message and "format check only" in fsp_validation.error_message:
            print(f"FSP {invitation_data.fsp_number} passed format validation - online validation pending")
    
    try:
        # Create invitation
        invitation = FirmInvitation(
            firm_id=current_user.firm_id,
            email=invitation_data.email,
            first_name=invitation_data.first_name,
            last_name=invitation_data.last_name,
            role=invitation_data.role,
            token=secrets.token_urlsafe(32),
            expires_at=datetime.utcnow() + timedelta(days=7),
            invited_by_user_id=current_user.id,
            message=invitation_data.message,
            fsp_number=invitation_data.fsp_number,
            afsl_representative_number=invitation_data.afsl_representative_number,
            can_create_clients=invitation_data.can_create_clients,
            can_edit_firm_settings=invitation_data.can_edit_firm_settings,
            can_manage_staff=invitation_data.can_manage_staff,
            can_view_reports=invitation_data.can_view_reports
        )
        
        db.add(invitation)
        db.commit()
        db.refresh(invitation)
        
        # Log the invitation
        audit_log = AuditLog.log_action(
            user=current_user,
            action="invite",
            resource_type="staff_member",
            resource_id=invitation.id,
            description=f"Invited {invitation.email} as {invitation.role.value}",
            severity="info",
            category="admin"
        )
        audit_log.ip_address = request.client.host if request.client else None
        audit_log.user_agent = request.headers.get("user-agent", "")
        db.add(audit_log)
        db.commit()
        
        # Get firm for email
        firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()
        
        # Send invitation email
        try:
            email_service.send_invitation_email(invitation, firm)
        except Exception as e:
            # Log error but don't fail the invitation
            print(f"Failed to send invitation email: {e}")
        
        return InvitationResponse(
            id=invitation.id,
            email=invitation.email,
            first_name=invitation.first_name,
            last_name=invitation.last_name,
            role=invitation.role,
            token=invitation.token,
            expires_at=invitation.expires_at,
            is_pending=invitation.is_pending,
            invited_by={
                "id": current_user.id,
                "name": f"{current_user.first_name} {current_user.last_name}",
                "email": current_user.email
            }
        )
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to send invitation"
        )


@router.get("/invitations", response_model=List[InvitationResponse])
def list_invitations(
    skip: int = 0,
    limit: int = 100,
    pending_only: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """List firm invitations"""
    
    query = db.query(FirmInvitation).filter(
        FirmInvitation.firm_id == current_user.firm_id
    )
    
    if pending_only:
        query = query.filter(
            FirmInvitation.accepted_at.is_(None),
            FirmInvitation.declined_at.is_(None),
            FirmInvitation.expires_at > datetime.utcnow()
        )
    
    query = query.order_by(FirmInvitation.created_at.desc())
    invitations = query.offset(skip).limit(limit).all()
    
    response_data = []
    for invitation in invitations:
        invited_by_user = db.query(User).filter(User.id == invitation.invited_by_user_id).first()
        
        response_data.append(InvitationResponse(
            id=invitation.id,
            email=invitation.email,
            first_name=invitation.first_name,
            last_name=invitation.last_name,
            role=invitation.role,
            token=invitation.token,
            expires_at=invitation.expires_at,
            is_pending=invitation.is_pending,
            invited_by={
                "id": invited_by_user.id,
                "name": f"{invited_by_user.first_name} {invited_by_user.last_name}",
                "email": invited_by_user.email
            } if invited_by_user else None
        ))
    
    return response_data


@router.delete("/invitations/{invitation_id}")
def cancel_invitation(
    invitation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Cancel a pending invitation"""
    
    invitation = db.query(FirmInvitation).filter(
        FirmInvitation.id == invitation_id,
        FirmInvitation.firm_id == current_user.firm_id,
        FirmInvitation.accepted_at.is_(None),
        FirmInvitation.declined_at.is_(None),
        FirmInvitation.expires_at > datetime.utcnow()
    ).first()
    
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found"
        )
    
    # Cancel invitation
    invitation.is_pending = False
    invitation.cancelled_at = datetime.utcnow()
    db.commit()
    
    # Log the cancellation
    audit_log = AuditLog.log_action(
        user=current_user,
        action="cancel_invitation",
        resource_type="staff_invitation",
        resource_id=invitation.id,
        description=f"Cancelled invitation for {invitation.email}",
        severity="info",
        category="admin"
    )
    db.add(audit_log)
    db.commit()
    
    return {"message": "Invitation cancelled successfully"}


@router.post("/invitations/{invitation_id}/resend")
def resend_invitation(
    invitation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Resend a pending invitation"""
    
    invitation = db.query(FirmInvitation).filter(
        FirmInvitation.id == invitation_id,
        FirmInvitation.firm_id == current_user.firm_id,
        FirmInvitation.accepted_at.is_(None),
        FirmInvitation.declined_at.is_(None),
        FirmInvitation.expires_at > datetime.utcnow()
    ).first()
    
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found"
        )
    
    # Extend expiry and generate new token
    invitation.token = secrets.token_urlsafe(32)
    invitation.expires_at = datetime.utcnow() + timedelta(days=7)
    db.commit()
    
    # Get firm for email
    firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()
    
    # Send invitation email
    try:
        email_service.send_invitation_email(invitation, firm)
    except Exception as e:
        # Log error but don't fail
        print(f"Failed to resend invitation email: {e}")
    
    # Log the resend
    audit_log = AuditLog.log_action(
        user=current_user,
        action="resend_invitation",
        resource_type="staff_invitation",
        resource_id=invitation.id,
        description=f"Resent invitation to {invitation.email}",
        severity="info",
        category="admin"
    )
    db.add(audit_log)
    db.commit()
    
    return {"message": "Invitation resent successfully"}


# STAFF MANAGEMENT ENDPOINTS

@router.get("/", response_model=List[StaffMemberResponse])
def list_staff_members(
    skip: int = 0,
    limit: int = 100,
    include_inactive: bool = False,
    role_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all staff members in the firm"""
    
    # Build query with firm filtering
    query = db.query(User).filter(User.firm_id == current_user.firm_id)
    
    # Filter active/inactive
    if not include_inactive:
        query = query.filter(User.is_active == True)
    
    # Filter by role if specified
    if role_filter:
        try:
            role_enum = UserRoleEnum(role_filter)
            query = query.filter(User.role == role_enum)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid role: {role_filter}"
            )
    
    # Order by role hierarchy and name
    query = query.order_by(User.role, User.last_name, User.first_name)
    
    staff_members = query.offset(skip).limit(limit).all()
    
    # Convert to response format
    response_data = []
    for member in staff_members:
        response_data.append(StaffMemberResponse(
            id=member.id,
            email=member.email,
            first_name=member.first_name,
            last_name=member.last_name,
            preferred_name=member.preferred_name,
            job_title=member.job_title,
            role=member.role,
            is_active=member.is_active,
            is_verified=member.is_verified,
            last_login=member.last_login,
            created_at=member.created_at,
            permissions={
                "can_create_clients": member.can_create_clients,
                "can_edit_firm_settings": member.can_edit_firm_settings,
                "can_manage_staff": member.can_manage_staff,
                "can_view_all_clients": member.can_view_all_clients,
                "can_run_reports": member.can_run_reports,
                "can_access_assumptions": member.can_access_assumptions,
            },
            fsp_number=member.fsp_number,
            afsl_representative_number=member.afsl_representative_number
        ))
    
    return response_data


@router.get("/{staff_id}", response_model=StaffMemberResponse)
def get_staff_member(
    staff_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get details of a specific staff member"""
    
    # Get staff member with firm filtering
    staff_member = db.query(User).filter(
        User.id == staff_id,
        User.firm_id == current_user.firm_id
    ).first()
    
    if not staff_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staff member not found"
        )
    
    return StaffMemberResponse(
        id=staff_member.id,
        email=staff_member.email,
        first_name=staff_member.first_name,
        last_name=staff_member.last_name,
        preferred_name=staff_member.preferred_name,
        job_title=staff_member.job_title,
        role=staff_member.role,
        is_active=staff_member.is_active,
        is_verified=staff_member.is_verified,
        last_login=staff_member.last_login,
        created_at=staff_member.created_at,
        permissions={
            "can_create_clients": staff_member.can_create_clients,
            "can_edit_firm_settings": staff_member.can_edit_firm_settings,
            "can_manage_staff": staff_member.can_manage_staff,
            "can_view_all_clients": staff_member.can_view_all_clients,
            "can_run_reports": staff_member.can_run_reports,
            "can_access_assumptions": staff_member.can_access_assumptions,
        },
        fsp_number=staff_member.fsp_number,
        afsl_representative_number=staff_member.afsl_representative_number
    )


@router.put("/{staff_id}", response_model=StaffMemberResponse)
def update_staff_member(
    staff_id: int,
    update_data: UpdateStaffMemberRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update staff member details and permissions"""
    
    # Get staff member with firm filtering
    staff_member = db.query(User).filter(
        User.id == staff_id,
        User.firm_id == current_user.firm_id
    ).first()
    
    if not staff_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staff member not found"
        )
    
    # Prevent self-role-change or deactivation
    if staff_member.id == current_user.id:
        if update_data.role and update_data.role != staff_member.role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot change your own role"
            )
        if update_data.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot deactivate your own account"
            )
    
    # Validate FSP number if being updated for an adviser
    if (update_data.fsp_number is not None or 
        (update_data.role == UserRoleEnum.ADVISER and staff_member.role != UserRoleEnum.ADVISER)):
        
        new_fsp = update_data.fsp_number or staff_member.fsp_number
        new_role = update_data.role or staff_member.role
        
        if new_role == UserRoleEnum.ADVISER:
            if not new_fsp:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="FSP number is required for Adviser role"
                )
            
            # Validate FSP number
            fsp_validation = fsp_validation_service.validate_fsp_number_sync(
                new_fsp, 
                db,
                use_cache=True,
                online_validation=False
            )
            
            if not fsp_validation.is_valid:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Invalid FSP number: {fsp_validation.error_message}"
                )
    
    # Update fields
    update_dict = update_data.dict(exclude_unset=True)
    for field, value in update_dict.items():
        if hasattr(staff_member, field):
            setattr(staff_member, field, value)
    
    db.commit()
    db.refresh(staff_member)
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="staff_member",
        resource_id=staff_member.id,
        description=f"Updated staff member: {staff_member.email}",
        severity="info",
        category="admin"
    )
    db.add(audit_log)
    db.commit()
    
    return StaffMemberResponse(
        id=staff_member.id,
        email=staff_member.email,
        first_name=staff_member.first_name,
        last_name=staff_member.last_name,
        preferred_name=staff_member.preferred_name,
        job_title=staff_member.job_title,
        role=staff_member.role,
        is_active=staff_member.is_active,
        is_verified=staff_member.is_verified,
        last_login=staff_member.last_login,
        created_at=staff_member.created_at,
        permissions={
            "can_create_clients": staff_member.can_create_clients,
            "can_edit_firm_settings": staff_member.can_edit_firm_settings,
            "can_manage_staff": staff_member.can_manage_staff,
            "can_view_all_clients": staff_member.can_view_all_clients,
            "can_run_reports": staff_member.can_run_reports,
            "can_access_assumptions": staff_member.can_access_assumptions,
        },
        fsp_number=staff_member.fsp_number,
        afsl_representative_number=staff_member.afsl_representative_number
    )


@router.delete("/{staff_id}")
def deactivate_staff_member(
    staff_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Deactivate a staff member (soft delete)"""
    
    # Get staff member with firm filtering
    staff_member = db.query(User).filter(
        User.id == staff_id,
        User.firm_id == current_user.firm_id
    ).first()
    
    if not staff_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staff member not found"
        )
    
    # Prevent self-deactivation
    if staff_member.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot deactivate your own account"
        )
    
    # Deactivate (soft delete)
    staff_member.is_active = False
    db.commit()
    
    # Log the deactivation
    audit_log = AuditLog.log_action(
        user=current_user,
        action="deactivate",
        resource_type="staff_member",
        resource_id=staff_member.id,
        description=f"Deactivated staff member: {staff_member.email}",
        severity="warning",
        category="admin"
    )
    db.add(audit_log)
    db.commit()
    
    return {"message": "Staff member deactivated successfully"}


@router.post("/validate-fsp")
async def validate_fsp_number(
    fsp_number: str,
    online_check: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """
    Validate an FSP number against the NZ FSPR.
    This endpoint performs full online validation.
    """
    if not fsp_number:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="FSP number is required"
        )
    
    try:
        # Perform validation (including online check if requested)
        validation_result = await fsp_validation_service.validate_fsp_number(
            fsp_number=fsp_number,
            db=db,
            use_cache=True,
            online_validation=online_check
        )
        
        return {
            "fsp_number": validation_result.fsp_number,
            "is_valid": validation_result.is_valid,
            "status": validation_result.status.value if validation_result.status else None,
            "provider_name": validation_result.provider_name,
            "registration_date": validation_result.registration_date,
            "last_checked": validation_result.last_checked,
            "error_message": validation_result.error_message
        }
        
    except Exception as e:
        logger.error(f"Error validating FSP {fsp_number}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="FSP validation service temporarily unavailable"
        )