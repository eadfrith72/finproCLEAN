"""
Document management API endpoints.
"""
import json
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models import User, Firm, Client
from app.models.document import (
    DocumentTemplate, Document, DocumentVersion, DocumentVariable,
    TemplateCategory, DocumentTemplateType, DocumentStatus, DocumentFormat
)
from app.services.document_template_service import document_template_service
from app.services.document_generation_service import document_generation_service
from app.services.variable_resolver_service import variable_resolver_service

logger = logging.getLogger(__name__)

router = APIRouter()


# Request/Response Models

class TemplateCategoryResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    icon: Optional[str]
    display_order: int
    is_active: bool
    template_count: Optional[int] = 0
    
    class Config:
        from_attributes = True


class DocumentTemplateResponse(BaseModel):
    id: int
    firm_id: int
    category_id: Optional[int]
    name: str
    description: Optional[str]
    template_type: str
    format: str
    is_active: bool
    is_firm_default: bool
    is_system_template: bool
    version: int
    created_at: datetime
    updated_at: datetime
    created_by: int
    category: Optional[TemplateCategoryResponse]
    
    class Config:
        from_attributes = True


class CreateTemplateRequest(BaseModel):
    name: str
    description: Optional[str]
    template_type: DocumentTemplateType
    category_id: Optional[int]
    variables_schema: Optional[Dict[str, Any]]
    required_sections: Optional[List[str]]
    compliance_rules: Optional[Dict[str, Any]]


class UpdateTemplateRequest(BaseModel):
    name: Optional[str]
    description: Optional[str]
    category_id: Optional[int]
    variables_schema: Optional[Dict[str, Any]]
    required_sections: Optional[List[str]]
    compliance_rules: Optional[Dict[str, Any]]
    is_active: Optional[bool]


class DocumentResponse(BaseModel):
    id: int
    firm_id: int
    client_id: int
    template_id: Optional[int]
    title: str
    description: Optional[str]
    document_type: str
    status: str
    format: str
    file_size: Optional[int]
    adviser_id: int
    current_version: int
    is_latest: bool
    created_at: datetime
    updated_at: datetime
    
    # Related objects
    client_name: Optional[str]
    adviser_name: Optional[str]
    template_name: Optional[str]
    
    class Config:
        from_attributes = True
        
    @classmethod
    def from_document(cls, document: Document) -> "DocumentResponse":
        return cls(
            id=document.id,
            firm_id=document.firm_id,
            client_id=document.client_id,
            template_id=document.template_id,
            title=document.title,
            description=document.description,
            document_type=document.document_type,
            status=document.status,
            format=document.format,
            file_size=document.file_size,
            adviser_id=document.adviser_id,
            current_version=document.current_version,
            is_latest=document.is_latest,
            created_at=document.created_at,
            updated_at=document.updated_at,
            client_name=document.client.full_name if document.client else None,
            adviser_name=document.adviser.full_name if document.adviser else None,
            template_name=document.template.name if document.template else None
        )


class GenerateDocumentRequest(BaseModel):
    template_id: int
    client_id: int
    title: Optional[str]
    description: Optional[str]
    custom_data: Optional[Dict[str, Any]]


class UpdateDocumentRequest(BaseModel):
    custom_content: Dict[str, Any]
    changes_summary: str
    comment: Optional[str]


class DocumentVersionResponse(BaseModel):
    id: int
    document_id: int
    version_number: int
    file_size: Optional[int]
    changes_summary: Optional[str]
    comment: Optional[str]
    created_at: datetime
    created_by: int
    creator_name: Optional[str]
    
    class Config:
        from_attributes = True


class DocumentVariableResponse(BaseModel):
    id: int
    category: str
    path: str
    display_name: str
    description: Optional[str]
    data_type: str
    format_template: Optional[str]
    default_value: Optional[str]
    example_value: Optional[str]
    is_array: bool
    is_computed: bool
    tags: Optional[List[str]]
    
    class Config:
        from_attributes = True


# Template Category Endpoints

@router.get("/templates/categories", response_model=List[TemplateCategoryResponse])
async def list_template_categories(
    is_active: bool = True,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all template categories."""
    categories = document_template_service.list_categories(db, is_active)
    
    # Add template count for each category
    response = []
    for category in categories:
        cat_dict = TemplateCategoryResponse.from_orm(category)
        cat_dict.template_count = len(category.templates)
        response.append(cat_dict)
    
    return response


# Template Management Endpoints

@router.get("/templates", response_model=List[DocumentTemplateResponse])
async def list_templates(
    category_id: Optional[int] = None,
    template_type: Optional[DocumentTemplateType] = None,
    is_active: bool = True,
    include_system: bool = True,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List document templates available to the firm."""
    templates = document_template_service.list_templates(
        db,
        current_user.firm,
        category_id=category_id,
        template_type=template_type,
        is_active=is_active,
        include_system=include_system
    )
    
    return [DocumentTemplateResponse.from_orm(t) for t in templates]


@router.get("/templates/{template_id}", response_model=DocumentTemplateResponse)
async def get_template(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific template."""
    template = document_template_service.get_template(db, template_id, current_user.firm)
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template not found"
        )
    
    return DocumentTemplateResponse.from_orm(template)


@router.post("/templates", response_model=DocumentTemplateResponse)
async def create_template(
    name: str = Form(...),
    description: Optional[str] = Form(None),
    template_type: DocumentTemplateType = Form(...),
    category_id: Optional[int] = Form(None),
    variables_schema: Optional[str] = Form(None),  # JSON string
    required_sections: Optional[str] = Form(None),  # JSON string
    compliance_rules: Optional[str] = Form(None),  # JSON string
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new document template."""
    # Check permissions
    if not current_user.can_edit_firm_settings:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to create templates"
        )
    
    # Parse JSON fields
    parsed_variables_schema = json.loads(variables_schema) if variables_schema else None
    parsed_required_sections = json.loads(required_sections) if required_sections else None
    parsed_compliance_rules = json.loads(compliance_rules) if compliance_rules else None
    
    # Read file content if provided
    file_content = None
    file_name = None
    if file:
        file_content = await file.read()
        file_name = file.filename
    
    template = document_template_service.create_template(
        db=db,
        firm=current_user.firm,
        user=current_user,
        name=name,
        description=description,
        template_type=template_type,
        category_id=category_id,
        file_content=file_content,
        file_name=file_name,
        variables_schema=parsed_variables_schema,
        required_sections=parsed_required_sections,
        compliance_rules=parsed_compliance_rules
    )
    
    return DocumentTemplateResponse.from_orm(template)


@router.put("/templates/{template_id}", response_model=DocumentTemplateResponse)
async def update_template(
    template_id: int,
    name: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    category_id: Optional[int] = Form(None),
    variables_schema: Optional[str] = Form(None),  # JSON string
    required_sections: Optional[str] = Form(None),  # JSON string
    compliance_rules: Optional[str] = Form(None),  # JSON string
    is_active: Optional[bool] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update an existing template."""
    # Check permissions
    if not current_user.can_edit_firm_settings:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to update templates"
        )
    
    # Parse JSON fields
    parsed_variables_schema = json.loads(variables_schema) if variables_schema else None
    parsed_required_sections = json.loads(required_sections) if required_sections else None
    parsed_compliance_rules = json.loads(compliance_rules) if compliance_rules else None
    
    # Read file content if provided
    file_content = None
    file_name = None
    if file:
        file_content = await file.read()
        file_name = file.filename
    
    template = document_template_service.update_template(
        db=db,
        template_id=template_id,
        firm=current_user.firm,
        user=current_user,
        name=name,
        description=description,
        category_id=category_id,
        file_content=file_content,
        file_name=file_name,
        variables_schema=parsed_variables_schema,
        required_sections=parsed_required_sections,
        compliance_rules=parsed_compliance_rules,
        is_active=is_active
    )
    
    return DocumentTemplateResponse.from_orm(template)


@router.delete("/templates/{template_id}")
async def delete_template(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a template (soft delete)."""
    # Check permissions
    if not current_user.can_edit_firm_settings:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to delete templates"
        )
    
    success = document_template_service.delete_template(
        db, template_id, current_user.firm, current_user
    )
    
    return {"success": success}


@router.get("/templates/{template_id}/download")
async def download_template(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download template file."""
    content, filename = document_template_service.get_template_content(
        db, template_id, current_user.firm
    )
    
    return StreamingResponse(
        io.BytesIO(content),
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )


@router.get("/templates/{template_id}/versions", response_model=List[DocumentTemplateResponse])
async def get_template_versions(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all versions of a template."""
    versions = document_template_service.get_template_versions(
        db, template_id, current_user.firm
    )
    
    return [DocumentTemplateResponse.from_orm(v) for v in versions]


# Document Generation and Management Endpoints

@router.post("/documents/generate", response_model=DocumentResponse)
async def generate_document(
    request: GenerateDocumentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Generate a new document from a template."""
    document = document_generation_service.generate_document(
        db=db,
        template_id=request.template_id,
        client_id=request.client_id,
        firm=current_user.firm,
        user=current_user,
        title=request.title,
        description=request.description,
        custom_data=request.custom_data
    )
    
    return DocumentResponse.from_document(document)


@router.get("/documents", response_model=List[DocumentResponse])
async def list_documents(
    client_id: Optional[int] = None,
    document_type: Optional[str] = None,
    status: Optional[DocumentStatus] = None,
    adviser_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List documents with optional filters."""
    query = db.query(Document).filter(Document.firm_id == current_user.firm.id)
    
    # Apply filters
    if client_id:
        query = query.filter(Document.client_id == client_id)
    if document_type:
        query = query.filter(Document.document_type == document_type)
    if status:
        query = query.filter(Document.status == status.value)
    if adviser_id:
        query = query.filter(Document.adviser_id == adviser_id)
    
    # Check permissions
    if not current_user.can_view_all_clients:
        # Filter to only documents they created or are assigned to
        query = query.filter(
            (Document.adviser_id == current_user.id) |
            (Document.client_id.in_(
                db.query(Client.id).filter(
                    Client.primary_adviser_id == current_user.id
                )
            ))
        )
    
    # Order by most recent first
    query = query.order_by(Document.updated_at.desc())
    
    documents = query.offset(skip).limit(limit).all()
    
    return [DocumentResponse.from_document(doc) for doc in documents]


@router.get("/documents/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific document."""
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.firm_id == current_user.firm.id
    ).first()
    
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found"
        )
    
    # Check permissions
    if not current_user.can_view_all_clients:
        if (document.adviser_id != current_user.id and 
            document.client.primary_adviser_id != current_user.id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have permission to view this document"
            )
    
    return DocumentResponse.from_document(document)


@router.put("/documents/{document_id}", response_model=DocumentResponse)
async def update_document(
    document_id: int,
    request: UpdateDocumentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update document content and create new version."""
    document = document_generation_service.update_document_content(
        db=db,
        document_id=document_id,
        firm=current_user.firm,
        user=current_user,
        custom_content=request.custom_content,
        changes_summary=request.changes_summary,
        comment=request.comment
    )
    
    return DocumentResponse.from_document(document)


@router.patch("/documents/{document_id}/status")
async def update_document_status(
    document_id: int,
    status: DocumentStatus,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update document status."""
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.firm_id == current_user.firm.id
    ).first()
    
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found"
        )
    
    # Update status
    document.status = status.value
    
    # Update workflow fields based on status
    if status == DocumentStatus.UNDER_REVIEW:
        document.reviewed_by = current_user.id
        document.reviewed_at = datetime.utcnow()
    elif status == DocumentStatus.APPROVED:
        document.approved_by = current_user.id
        document.approved_at = datetime.utcnow()
    elif status == DocumentStatus.SENT_TO_CLIENT:
        document.sent_at = datetime.utcnow()
    elif status == DocumentStatus.SIGNED:
        document.signed_at = datetime.utcnow()
    
    db.commit()
    
    return {"success": True, "status": status.value}


@router.get("/documents/{document_id}/download")
async def download_document(
    document_id: int,
    version: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download document file."""
    content, filename = document_generation_service.get_document_content(
        db, document_id, current_user.firm, version
    )
    
    return StreamingResponse(
        io.BytesIO(content),
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )


@router.get("/documents/{document_id}/url")
async def get_document_url(
    document_id: int,
    version: Optional[int] = None,
    expiration: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get presigned URL for document download."""
    url = document_generation_service.get_document_url(
        db, document_id, current_user.firm, version, expiration
    )
    
    return {"url": url, "expires_in": expiration or settings.DOCUMENT_URL_EXPIRY_HOURS * 3600}


@router.get("/documents/{document_id}/versions", response_model=List[DocumentVersionResponse])
async def get_document_versions(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all versions of a document."""
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.firm_id == current_user.firm.id
    ).first()
    
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found"
        )
    
    versions = document.versions
    
    # Add creator names
    response = []
    for version in versions:
        v_dict = DocumentVersionResponse.from_orm(version)
        v_dict.creator_name = version.creator.full_name if version.creator else None
        response.append(v_dict)
    
    return response


# Variable Management Endpoints

@router.get("/variables", response_model=List[DocumentVariableResponse])
async def list_variables(
    category: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List available document variables."""
    variables = variable_resolver_service.list_variables(
        db,
        firm_id=current_user.firm.id,
        category=category,
        search=search
    )
    
    return [DocumentVariableResponse.from_orm(v) for v in variables]


@router.post("/variables/initialize")
async def initialize_standard_variables(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Initialize standard document variables."""
    # Check permissions
    if not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only super admins can initialize variables"
        )
    
    variable_resolver_service.create_standard_variables(db)
    
    return {"success": True, "message": "Standard variables initialized"}


# Additional import needed at the top
import io