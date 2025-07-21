"""
KiwiSaver Statement of Advice API endpoints.
"""
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile, Form
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.core.database import get_db
from app.core.auth import get_current_user, get_current_active_user
from app.models import User, Firm, Client
from app.models.document import (
    DocumentTemplate, Document, DocumentTemplateType, DocumentStatus
)
from app.services.kiwisaver_soa_service import KiwiSaverSOAService
from app.services.document_generation_service import document_generation_service
from app.services.document_template_service import document_template_service

logger = logging.getLogger(__name__)

router = APIRouter()

# Initialize services
kiwisaver_soa_service = KiwiSaverSOAService()


class KiwiSaverSOAGenerateRequest(BaseModel):
    """Request model for generating KiwiSaver SOA"""
    client_id: int
    family_member_id: Optional[int] = None
    template_id: int
    title: Optional[str] = None
    custom_data: Optional[Dict[str, Any]] = None


class KiwiSaverSOAPreviewRequest(BaseModel):
    """Request model for previewing KiwiSaver SOA"""
    template_id: int
    sample_data: Optional[bool] = True


@router.get("/variables")
async def get_kiwisaver_soa_variables(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> List[Dict[str, Any]]:
    """
    Get all available variables for KiwiSaver SOA templates.
    
    Returns categorized list of variables with descriptions and examples.
    """
    try:
        return kiwisaver_soa_service.get_kiwisaver_soa_variables(db, current_user.firm_id)
    except Exception as e:
        logger.error(f"Error getting KiwiSaver SOA variables: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve variables"
        )


@router.post("/preview")
async def preview_kiwisaver_soa(
    request: KiwiSaverSOAPreviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Dict[str, Any]:
    """
    Preview KiwiSaver SOA with sample data.
    
    Useful for testing templates before using with real client data.
    """
    try:
        # Get template
        template = document_template_service.get_template(
            db, request.template_id, current_user.firm
        )
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        # Generate sample data
        if request.sample_data:
            sample_data = {
                "client": {
                    "full_name": "John Smith",
                    "first_name": "John",
                    "last_name": "Smith",
                    "date_of_birth": "15 March 1985",
                    "age": 38,
                    "email": "john.smith@example.com",
                    "phone": "021 123 4567",
                    "address": "123 Main Street, Auckland 1010"
                },
                "kiwisaver": {
                    "provider": "ANZ",
                    "scheme_name": "ANZ Growth Fund",
                    "current_balance": "$45,000",
                    "contribution_rate": "3%",
                    "employer_rate": "3%",
                    "voluntary_amount": "$100",
                    "risk_profile": "Balanced",
                    "years_to_retirement": "27"
                },
                "projection": {
                    "retirement_age": "65",
                    "balance_low": "$450,000",
                    "balance_target": "$750,000",
                    "balance_high": "$950,000",
                    "total_contributions": "$285,000",
                    "total_returns": "$465,000",
                    "total_tax_credits": "$14,310"
                },
                "retirement": {
                    "life_expectancy": "90",
                    "years_in_retirement": "25",
                    "weekly_spending": "$850",
                    "monthly_spending": "$3,683",
                    "annual_spending": "$44,200",
                    "fund_depletion_age": "90",
                    "spending_rate": "4.5%"
                },
                "document": {
                    "date": datetime.now().strftime("%-d %B %Y"),
                    "adviser_name": current_user.full_name,
                    "adviser_title": "Financial Adviser",
                    "firm_name": current_user.firm.name,
                    "reference": f"KS-SOA-{datetime.now().year}-PREVIEW"
                }
            }
        else:
            sample_data = {}
        
        return {
            "template_id": template.id,
            "template_name": template.name,
            "sample_data": sample_data,
            "preview_available": True
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error previewing KiwiSaver SOA: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate preview"
        )


@router.post("/generate")
async def generate_kiwisaver_soa(
    request: KiwiSaverSOAGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Dict[str, Any]:
    """
    Generate KiwiSaver Statement of Advice document.
    
    Creates a new document from template with actual client data.
    """
    try:
        # Verify client access
        client = db.query(Client).filter(
            Client.id == request.client_id,
            Client.firm_id == current_user.firm_id
        ).first()
        
        if not client:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Client not found"
            )
        
        # Gather KiwiSaver data
        kiwisaver_data = kiwisaver_soa_service.gather_kiwisaver_soa_data(
            db,
            request.client_id,
            request.family_member_id,
            current_user.id
        )
        
        # Merge with any custom data
        if request.custom_data:
            kiwisaver_data.update(request.custom_data)
        
        # Generate document
        document = document_generation_service.generate_document(
            db,
            template_id=request.template_id,
            client_id=request.client_id,
            firm=current_user.firm,
            user=current_user,
            title=request.title or f"KiwiSaver Statement of Advice - {kiwisaver_data['client']['full_name']}",
            description=f"Generated on {kiwisaver_data['document']['date']}",
            custom_data=kiwisaver_data
        )
        
        return {
            "document_id": document.id,
            "title": document.title,
            "status": document.status,
            "created_at": document.created_at.isoformat(),
            "download_url": f"/api/documents/{document.id}/download"
        }
        
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating KiwiSaver SOA: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate document"
        )


@router.get("/calculations/{client_id}")
def get_kiwisaver_calculations(
    client_id: int,
    family_member_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Dict[str, Any]:
    """
    Get all KiwiSaver calculations for a client.
    
    Returns comprehensive data including projections and post-retirement analysis.
    """
    print(f"[KIWISAVER-SOA] get_kiwisaver_calculations called - client_id: {client_id}, family_member_id: {family_member_id}")
    logger.info(f"get_kiwisaver_calculations called - client_id: {client_id}, family_member_id: {family_member_id}")
    try:
        # Verify client access
        client = db.query(Client).filter(
            Client.id == client_id,
            Client.firm_id == current_user.firm_id
        ).first()
        
        if not client:
            logger.error(f"Client {client_id} not found for firm {current_user.firm_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Client not found"
            )
        
        print(f"[KIWISAVER-SOA] Found client, gathering data...")
        logger.info(f"Gathering KiwiSaver data for client {client_id}, family member {family_member_id}")
        
        # Get all KiwiSaver data
        data = kiwisaver_soa_service.gather_kiwisaver_soa_data(
            db,
            client_id,
            family_member_id,
            current_user.id
        )
        
        print(f"[KIWISAVER-SOA] Successfully gathered data with keys: {list(data.keys())}")
        logger.info(f"Successfully gathered KiwiSaver data with keys: {list(data.keys())}")
        
        return {
            "client_id": client_id,
            "calculations": data,
            "generated_at": datetime.now().isoformat()
        }
        
    except ValueError as e:
        logger.error(f"ValueError in get_kiwisaver_calculations: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"[KIWISAVER-SOA ERROR] {type(e).__name__}: {str(e)}")
        logger.error(f"Error getting KiwiSaver calculations: {type(e).__name__}: {str(e)}")
        import traceback
        print(f"[KIWISAVER-SOA TRACEBACK] {traceback.format_exc()}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve calculations: {str(e)}"
        )


@router.get("/test")
async def test_kiwisaver_soa_endpoint() -> Dict[str, Any]:
    """Test endpoint to verify routing is working"""
    return {
        "status": "ok",
        "message": "KiwiSaver SOA endpoint is working",
        "timestamp": datetime.now().isoformat()
    }


@router.get("/calculations-test/{client_id}")
def get_kiwisaver_calculations_test(
    client_id: int,
    family_member_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Dict[str, Any]:
    """Test version of calculations endpoint"""
    return {
        "test": True,
        "client_id": client_id,
        "family_member_id": family_member_id,
        "user_id": current_user.id,
        "firm_id": current_user.firm_id,
        "message": "Test endpoint working"
    }


@router.get("/templates")
async def get_kiwisaver_soa_templates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> List[Dict[str, Any]]:
    """
    Get all KiwiSaver SOA templates available to the firm.
    
    Returns both firm-specific and system templates.
    """
    try:
        templates = db.query(DocumentTemplate).filter(
            DocumentTemplate.template_type == DocumentTemplateType.KIWISAVER_SOA.value,
            DocumentTemplate.is_active == True
        ).filter(
            (DocumentTemplate.firm_id == current_user.firm_id) |
            (DocumentTemplate.is_system_template == True)
        ).all()
        
        return [
            {
                "id": template.id,
                "name": template.name,
                "description": template.description,
                "is_system_template": template.is_system_template,
                "is_firm_default": template.is_firm_default,
                "created_at": template.created_at.isoformat(),
                "updated_at": template.updated_at.isoformat()
            }
            for template in templates
        ]
        
    except Exception as e:
        logger.error(f"Error getting KiwiSaver SOA templates: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve templates"
        )