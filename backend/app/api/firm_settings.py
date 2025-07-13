"""
Firm settings API endpoints
Handles firm configuration, preferences, and business settings
"""
from fastapi import APIRouter, Depends, HTTPException, status, Request, UploadFile, File
from sqlalchemy.orm import Session
from typing import Optional, Dict, Any, List
from datetime import datetime
import os
import uuid
import shutil
from pathlib import Path

from app.core.database import get_db
from app.core.auth import get_current_user, get_current_firm_admin, get_current_active_user, AuthorizationError
from app.models import User, Firm, FirmSettings, AuditLog, Address
from app.models.firm import FirmStatusEnum
from pydantic import BaseModel, EmailStr, validator
from enum import Enum

router = APIRouter()


class FirmUpdateRequest(BaseModel):
    """Firm basic information update request"""
    name: Optional[str] = None
    trading_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    abn: Optional[str] = None
    afsl_number: Optional[str] = None
    fsp_number: Optional[str] = None
    description: Optional[str] = None
    logo_url: Optional[str] = None


class FirmAddressRequest(BaseModel):
    """Firm address update request"""
    street_address: str
    suburb: Optional[str] = None
    city: str
    state: str
    postal_code: str
    country: str = "New Zealand"


class FirmFeaturesRequest(BaseModel):
    """Firm features configuration request"""
    kiwisaver_enabled: bool = True
    retirement_planning_enabled: bool = True
    investment_tracking_enabled: bool = False
    client_portal_enabled: bool = False
    insurance_planning_enabled: bool = False
    estate_planning_enabled: bool = False


class FirmLimitsRequest(BaseModel):
    """Firm limits configuration request"""
    max_clients: Optional[int] = None
    max_advisers: Optional[int] = None
    max_storage_mb: Optional[int] = None


class FirmSettingsRequest(BaseModel):
    """Firm settings configuration request"""
    default_currency: str = "NZD"
    default_timezone: str = "Pacific/Auckland"
    date_format: str = "DD/MM/YYYY"
    number_format: str = "1,234.56"
    
    # Business settings
    business_hours_start: str = "09:00"
    business_hours_end: str = "17:00"
    business_days: List[str] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
    
    # KiwiSaver defaults
    default_kiwisaver_contribution_rate: float = 3.0
    default_employer_contribution_rate: float = 3.0
    default_kiwisaver_fees: float = 0.95
    
    # Planning assumptions
    default_inflation_rate: float = 2.5
    default_discount_rate: float = 6.0
    conservative_return_rate: float = 4.0
    balanced_return_rate: float = 6.0
    growth_return_rate: float = 8.0
    
    # Client management
    client_review_frequency_months: int = 12
    document_retention_years: int = 7
    
    # Communication preferences
    email_notifications_enabled: bool = True
    sms_notifications_enabled: bool = False
    client_portal_notifications: bool = True
    
    # Compliance settings
    fact_find_required: bool = True
    risk_profile_required: bool = True
    soa_required: bool = True
    annual_review_required: bool = True


class FirmResponse(BaseModel):
    """Complete firm information response"""
    id: int
    name: str
    trading_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    abn: Optional[str] = None
    afsl_number: Optional[str] = None
    fsp_number: Optional[str] = None
    description: Optional[str] = None
    logo_url: Optional[str] = None
    status: str
    subscription_plan: str
    created_at: datetime
    
    # Address
    address: Optional[Dict[str, Any]] = None
    
    # Features
    features: Dict[str, bool]
    
    # Limits
    limits: Dict[str, Optional[int]]
    
    # Settings
    settings: Dict[str, Any]
    
    class Config:
        from_attributes = True


# FIRM INFORMATION ENDPOINTS

@router.get("/", response_model=FirmResponse)
def get_firm_details(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get complete firm information and settings - available to all firm members"""
    
    try:
        firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()
        if not firm:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Firm not found"
            )
        
        # Get firm address
        address = db.query(Address).filter(
            Address.firm_id == firm.id,
            Address.address_type == "business"
        ).first()
        
        # Get firm settings
        settings = db.query(FirmSettings).filter(FirmSettings.firm_id == firm.id).first()
        
        return FirmResponse(
            id=firm.id,
            name=firm.name,
            trading_name=firm.trading_name,
            email=firm.email,
            phone=firm.phone,
            website=firm.website,
            abn=firm.abn,
            afsl_number=firm.afsl_number,
            fsp_number=firm.fsp_number,
            description=firm.description,
            logo_url=settings.logo_url if settings else None,
            status=firm.status.value,
            subscription_plan=firm.subscription_plan,
            created_at=firm.created_at,
            address={
                "street_address": address.street_address,
                "suburb": address.suburb,
                "city": address.city,
                "state": address.city,  # Use city as state for now
                "postal_code": address.postcode,
                "country": address.country
            } if address else None,
            features={
                "kiwisaver_enabled": firm.kiwisaver_enabled,
                "retirement_planning_enabled": firm.retirement_planning_enabled,
                "investment_tracking_enabled": firm.investment_tracking_enabled,
                "client_portal_enabled": firm.client_portal_enabled,
                "insurance_planning_enabled": False,  # TODO: Add column to database
                "estate_planning_enabled": False,  # TODO: Add column to database
            },
            limits={
                "max_clients": firm.max_clients,
                "max_advisers": firm.max_advisers,
                "max_storage_mb": 1000  # TODO: Add column to database
            },
            settings={
                "default_currency": settings.default_currency if settings else "NZD",
                "default_timezone": settings.default_timezone if settings else "Pacific/Auckland",
                "date_format": settings.date_format if settings else "DD/MM/YYYY",
                "number_format": settings.number_format if settings else "1,234.56",
                "business_hours_start": settings.business_hours_start if settings else "09:00",
                "business_hours_end": settings.business_hours_end if settings else "17:00",
                "business_days": settings.business_days if settings else ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                "default_kiwisaver_contribution_rate": (settings.default_kiwisaver_contribution_rate / 100.0) if settings else 3.0,
                "default_employer_contribution_rate": (settings.default_employer_contribution_rate / 100.0) if settings else 3.0,
                "default_kiwisaver_fees": (settings.default_kiwisaver_fees / 100.0) if settings else 0.95,
                "default_inflation_rate": (settings.default_inflation_rate / 100.0) if settings else 2.5,
                "default_discount_rate": (settings.default_discount_rate / 100.0) if settings else 6.0,
                "conservative_return_rate": (settings.conservative_return_rate / 100.0) if settings else 4.0,
                "balanced_return_rate": (settings.balanced_return_rate / 100.0) if settings else 6.0,
                "growth_return_rate": (settings.growth_return_rate / 100.0) if settings else 8.0,
                "client_review_frequency_months": settings.client_review_frequency_months if settings else 12,
                "document_retention_years": settings.document_retention_years if settings else 7,
                "email_notifications_enabled": settings.email_notifications_enabled if settings else True,
                "sms_notifications_enabled": settings.sms_notifications_enabled if settings else False,
                "client_portal_notifications": settings.client_portal_notifications if settings else True,
                "fact_find_required": settings.fact_find_required if settings else True,
                "risk_profile_required": settings.risk_profile_required if settings else True,
                "soa_required": settings.soa_required if settings else True,
                "annual_review_required": settings.annual_review_required if settings else True,
            }
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error fetching firm details: {str(e)}"
        )


@router.put("/basic", response_model=FirmResponse)
def update_firm_basic_info(
    request: Request,
    firm_update: FirmUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update firm basic information"""
    
    firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()
    if not firm:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Firm not found"
        )
    
    # Update fields
    update_data = firm_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        if hasattr(firm, field):
            setattr(firm, field, value)
    
    db.commit()
    db.refresh(firm)
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="firm",
        resource_id=firm.id,
        description="Updated firm basic information",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    # Return updated firm details
    return get_firm_details(db, current_user)


@router.put("/address")
def update_firm_address(
    request: Request,
    address_update: FirmAddressRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update firm address"""
    
    # Get or create firm address
    address = db.query(Address).filter(
        Address.firm_id == current_user.firm_id,
        Address.address_type == "business"
    ).first()
    
    if address:
        # Update existing address
        update_data = address_update.dict()
        # Map postal_code to postcode
        if 'postal_code' in update_data:
            update_data['postcode'] = update_data.pop('postal_code')
        for field, value in update_data.items():
            if hasattr(address, field):
                setattr(address, field, value)
    else:
        # Create new address
        address_data = address_update.dict()
        # Map postal_code to postcode
        if 'postal_code' in address_data:
            address_data['postcode'] = address_data.pop('postal_code')
        address = Address(
            firm_id=current_user.firm_id,
            address_type="business",
            **address_data
        )
        db.add(address)
    
    db.commit()
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="firm_address",
        resource_id=current_user.firm_id,
        description="Updated firm address",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {"message": "Address updated successfully"}


@router.put("/features")
def update_firm_features(
    request: Request,
    features_update: FirmFeaturesRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update firm features configuration"""
    
    firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()
    if not firm:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Firm not found"
        )
    
    # Update features
    update_data = features_update.dict()
    for field, value in update_data.items():
        if hasattr(firm, field):
            setattr(firm, field, value)
    
    db.commit()
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="firm_features",
        resource_id=firm.id,
        description="Updated firm features configuration",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {"message": "Features updated successfully"}


@router.put("/settings")
def update_firm_settings(
    request: Request,
    settings_update: FirmSettingsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update firm settings and preferences"""
    
    # Get or create firm settings
    settings = db.query(FirmSettings).filter(FirmSettings.firm_id == current_user.firm_id).first()
    
    if settings:
        # Update existing settings
        update_data = settings_update.dict()
        # Convert percentages to basis points for certain fields
        percentage_fields = [
            'default_kiwisaver_contribution_rate', 'default_employer_contribution_rate',
            'default_kiwisaver_fees', 'default_inflation_rate', 'default_discount_rate',
            'conservative_return_rate', 'balanced_return_rate', 'growth_return_rate'
        ]
        for field in percentage_fields:
            if field in update_data and update_data[field] is not None:
                update_data[field] = int(update_data[field] * 100)
        
        for field, value in update_data.items():
            if hasattr(settings, field):
                setattr(settings, field, value)
    else:
        # Create new settings
        settings_data = settings_update.dict()
        # Convert percentages to basis points for certain fields
        percentage_fields = [
            'default_kiwisaver_contribution_rate', 'default_employer_contribution_rate',
            'default_kiwisaver_fees', 'default_inflation_rate', 'default_discount_rate',
            'conservative_return_rate', 'balanced_return_rate', 'growth_return_rate'
        ]
        for field in percentage_fields:
            if field in settings_data and settings_data[field] is not None:
                settings_data[field] = int(settings_data[field] * 100)
        
        settings = FirmSettings(
            firm_id=current_user.firm_id,
            **settings_data
        )
        db.add(settings)
    
    db.commit()
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="firm_settings",
        resource_id=current_user.firm_id,
        description="Updated firm settings and preferences",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {"message": "Settings updated successfully"}


# SUBSCRIPTION AND LIMITS

@router.get("/subscription")
def get_firm_subscription(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get firm subscription details and usage"""
    
    firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()
    if not firm:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Firm not found"
        )
    
    # Calculate current usage
    from app.models import Client
    current_clients = db.query(Client).filter(
        Client.firm_id == current_user.firm_id,
        Client.is_active == True
    ).count()
    
    current_advisers = db.query(User).filter(
        User.firm_id == current_user.firm_id,
        User.is_active == True,
        User.role.in_(['adviser', 'firm_admin'])
    ).count()
    
    return {
        "subscription_plan": firm.subscription_plan,
        "status": firm.status.value,
        "created_at": firm.created_at,
        "trial_expires_at": None,  # TODO: Add column to database
        "limits": {
            "max_clients": firm.max_clients,
            "max_advisers": firm.max_advisers,
            "max_storage_mb": 1000  # TODO: Add column to database
        },
        "usage": {
            "current_clients": current_clients,
            "current_advisers": current_advisers,
            "storage_used_mb": 0  # TODO: Calculate actual storage usage
        },
        "features": {
            "kiwisaver_enabled": firm.kiwisaver_enabled,
            "retirement_planning_enabled": firm.retirement_planning_enabled,
            "investment_tracking_enabled": firm.investment_tracking_enabled,
            "client_portal_enabled": firm.client_portal_enabled,
            "insurance_planning_enabled": False,  # TODO: Add column to database
            "estate_planning_enabled": False,  # TODO: Add column to database
        }
    }


# COMPLIANCE AND AUDIT

@router.get("/audit-logs")
def get_firm_audit_logs(
    skip: int = 0,
    limit: int = 50,
    category: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Get firm audit logs for compliance"""
    
    query = db.query(AuditLog).filter(AuditLog.firm_id == current_user.firm_id)
    
    if category:
        query = query.filter(AuditLog.category == category)
    
    if severity:
        query = query.filter(AuditLog.severity == severity)
    
    query = query.order_by(AuditLog.created_at.desc())
    logs = query.offset(skip).limit(limit).all()
    
    return [
        {
            "id": log.id,
            "created_at": log.created_at,
            "user_id": log.user_id,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "description": log.description,
            "ip_address": log.ip_address,
            "user_agent": log.user_agent,
            "severity": log.severity,
            "category": log.category
        }
        for log in logs
    ]


# FIRM STATISTICS

@router.get("/statistics")
def get_firm_statistics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get firm statistics and metrics"""
    
    from app.models import Client, FamilyMember
    from sqlalchemy import func, extract
    from datetime import datetime, timedelta
    
    # Basic counts
    total_clients = db.query(Client).filter(
        Client.firm_id == current_user.firm_id,
        Client.is_active == True
    ).count()
    
    total_family_members = db.query(FamilyMember).join(Client).filter(
        Client.firm_id == current_user.firm_id,
        Client.is_active == True
    ).count()
    
    total_staff = db.query(User).filter(
        User.firm_id == current_user.firm_id,
        User.is_active == True
    ).count()
    
    # Recent activity (last 30 days)
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    
    new_clients_this_month = db.query(Client).filter(
        Client.firm_id == current_user.firm_id,
        Client.created_at >= thirty_days_ago
    ).count()
    
    # Client growth by month (last 12 months)
    monthly_growth = []
    for i in range(12):
        month_start = datetime.utcnow().replace(day=1) - timedelta(days=30*i)
        month_end = month_start.replace(day=28) + timedelta(days=4)
        month_end = month_end - timedelta(days=month_end.day)
        
        clients_count = db.query(Client).filter(
            Client.firm_id == current_user.firm_id,
            Client.created_at <= month_end
        ).count()
        
        monthly_growth.append({
            "month": month_start.strftime("%Y-%m"),
            "clients": clients_count
        })
    
    return {
        "totals": {
            "clients": total_clients,
            "family_members": total_family_members,
            "staff": total_staff
        },
        "recent_activity": {
            "new_clients_this_month": new_clients_this_month
        },
        "growth": monthly_growth[::-1]  # Reverse to show oldest first
    }


@router.post("/upload-logo")
def upload_firm_logo(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_firm_admin),
    db: Session = Depends(get_db)
):
    """
    Upload a logo for the firm
    - Only firm admins can upload logos
    - Max file size: 5MB
    - Allowed formats: PNG, JPG, JPEG, SVG
    """
    # Validate file type
    allowed_types = ["image/png", "image/jpeg", "image/jpg", "image/svg+xml"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Only PNG, JPG, JPEG, and SVG are allowed."
        )
    
    # Validate file size (5MB max)
    file_size = 0
    contents = file.file.read()
    file_size = len(contents)
    file.file.seek(0)  # Reset file pointer
    
    if file_size > 5 * 1024 * 1024:  # 5MB
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size exceeds 5MB limit."
        )
    
    # Create upload directory if it doesn't exist
    upload_dir = Path("uploads/logos")
    upload_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate unique filename
    file_extension = os.path.splitext(file.filename)[1]
    unique_filename = f"firm_{current_user.firm_id}_{uuid.uuid4()}{file_extension}"
    file_path = upload_dir / unique_filename
    
    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Could not save file: {str(e)}"
        )
    finally:
        file.file.close()
    
    # Update firm settings with logo URL
    firm_settings = db.query(FirmSettings).filter(
        FirmSettings.firm_id == current_user.firm_id
    ).first()
    
    if not firm_settings:
        # Create firm settings if they don't exist
        firm_settings = FirmSettings(firm_id=current_user.firm_id)
        db.add(firm_settings)
    
    # Store relative path that can be served by the API
    firm_settings.logo_url = f"/api/firm/logo/{unique_filename}"
    
    # Create audit log
    audit_log = AuditLog(
        user_id=current_user.id,
        firm_id=current_user.firm_id,
        action="upload",
        resource_type="firm_logo",
        resource_id=current_user.firm_id,
        description=f"Uploaded logo: {file.filename}",
        changes=str({"filename": unique_filename, "original_filename": file.filename})
    )
    db.add(audit_log)
    
    db.commit()
    
    return {
        "message": "Logo uploaded successfully",
        "logo_url": firm_settings.logo_url
    }


@router.get("/logo/{filename}")
def get_firm_logo(
    filename: str,
    db: Session = Depends(get_db)
):
    """
    Serve firm logo files
    - Public endpoint (logos are meant to be displayed publicly)
    """
    from fastapi.responses import FileResponse
    
    file_path = Path("uploads/logos") / filename
    
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Logo not found"
        )
    
    # Determine content type based on file extension
    extension = os.path.splitext(filename)[1].lower()
    content_types = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".svg": "image/svg+xml"
    }
    
    content_type = content_types.get(extension, "application/octet-stream")
    
    return FileResponse(
        path=file_path,
        media_type=content_type,
        filename=filename
    )