"""
Document Sections API endpoints for modular template management.
"""
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.core.database import get_db
from app.core.auth import get_current_user, get_current_active_user
from app.models import User, Firm
from app.models.document import (
    DocumentSection, SectionCategory, TemplateSection,
    SectionVersion, DocumentTemplate
)
from app.services.document_section_service import document_section_service
from app.services.document_template_service import document_template_service

logger = logging.getLogger(__name__)

router = APIRouter()


# Request/Response Models

class SectionCategoryResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    icon: Optional[str]
    typical_position: Optional[int]
    is_active: bool
    is_system_category: bool
    section_count: Optional[int] = 0
    
    class Config:
        from_attributes = True


class SectionResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    category_id: Optional[int]
    category_name: Optional[str]
    content_preview: str
    variables_used: List[str]
    is_locked: bool
    is_active: bool
    version: int
    usage_count: int
    tags: List[str]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class CreateSectionRequest(BaseModel):
    name: str
    description: Optional[str]
    category_id: Optional[int]
    content: str
    tags: Optional[List[str]] = []


class UpdateSectionRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[int] = None
    content: Optional[str] = None
    tags: Optional[List[str]] = None
    is_locked: Optional[bool] = None
    is_active: Optional[bool] = None
    changes_summary: Optional[str] = None


class ExtractSectionsRequest(BaseModel):
    template_id: int
    auto_categorize: bool = True
    create_sections: bool = False


class TemplateSectionRequest(BaseModel):
    section_id: int
    order_index: int
    is_default: bool = True
    is_required: bool = False
    custom_title: Optional[str]
    custom_variables: Optional[Dict[str, Any]]
    condition_formula: Optional[str]
    condition_description: Optional[str]


# Section Categories

@router.get("/categories", response_model=List[SectionCategoryResponse])
async def list_section_categories(
    is_active: bool = True,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all section categories available to the firm."""
    query = db.query(SectionCategory).filter(
        SectionCategory.is_active == is_active
    ).filter(
        (SectionCategory.firm_id == current_user.firm_id) |
        (SectionCategory.is_system_category == True)
    ).order_by(SectionCategory.typical_position, SectionCategory.name)
    
    categories = query.all()
    
    # Add section count
    response = []
    for category in categories:
        cat_dict = SectionCategoryResponse.from_orm(category)
        cat_dict.section_count = db.query(DocumentSection).filter(
            DocumentSection.category_id == category.id,
            DocumentSection.is_active == True
        ).count()
        response.append(cat_dict)
    
    return response


@router.post("/categories", response_model=SectionCategoryResponse)
async def create_section_category(
    name: str = Form(...),
    description: Optional[str] = Form(None),
    icon: Optional[str] = Form(None),
    typical_position: Optional[int] = Form(None),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Create a new section category."""
    if not current_user.can_edit_firm_settings:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to create categories"
        )
    
    category = SectionCategory(
        name=name,
        description=description,
        icon=icon,
        typical_position=typical_position,
        firm_id=current_user.firm_id,
        is_active=True
    )
    
    db.add(category)
    db.commit()
    db.refresh(category)
    
    return SectionCategoryResponse.from_orm(category)


# Document Sections

@router.get("/sections", response_model=List[SectionResponse])
async def list_sections(
    category_id: Optional[int] = None,
    search: Optional[str] = None,
    tags: Optional[str] = None,  # Comma-separated
    template_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List document sections with filters."""
    tag_list = tags.split(',') if tags else None
    
    sections = document_section_service.search_sections(
        db=db,
        firm=current_user.firm,
        query=search,
        category_id=category_id,
        tags=tag_list,
        template_type=template_type
    )
    
    # Apply pagination
    sections = sections[skip:skip + limit]
    
    # Build response
    response = []
    for section in sections:
        section_dict = {
            'id': section.id,
            'name': section.name,
            'description': section.description,
            'category_id': section.category_id,
            'category_name': section.category.name if section.category else None,
            'content_preview': section.content[:200] + '...' if len(section.content) > 200 else section.content,
            'variables_used': section.variables_used or [],
            'is_locked': section.is_locked,
            'is_active': section.is_active,
            'version': section.version,
            'usage_count': section.usage_count,
            'tags': section.tags or [],
            'created_at': section.created_at,
            'updated_at': section.updated_at
        }
        response.append(section_dict)
    
    return response


@router.get("/sections/{section_id}")
async def get_section(
    section_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get a specific section with full content."""
    section = db.query(DocumentSection).filter(
        DocumentSection.id == section_id,
        (
            (DocumentSection.firm_id == current_user.firm_id) |
            (DocumentSection.firm_id.is_(None))  # System sections
        )
    ).first()
    
    if not section:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Section not found"
        )
    
    return {
        'id': section.id,
        'name': section.name,
        'description': section.description,
        'category_id': section.category_id,
        'category': section.category,
        'content': section.content,
        'format_metadata': section.format_metadata,
        'variables_used': section.variables_used,
        'is_required': section.is_required,
        'is_locked': section.is_locked,
        'is_active': section.is_active,
        'version': section.version,
        'tags': section.tags,
        'created_at': section.created_at,
        'updated_at': section.updated_at,
        'created_by': section.creator,
        'updated_by': section.updater
    }


@router.post("/sections", response_model=SectionResponse)
async def create_section(
    request: CreateSectionRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Create a new document section."""
    # Extract variables from content
    variables_used = document_section_service._extract_variables(request.content)
    
    section = DocumentSection(
        name=request.name,
        description=request.description,
        category_id=request.category_id,
        content=request.content,
        variables_used=variables_used,
        firm_id=current_user.firm_id,
        is_active=True,
        tags=request.tags,
        created_by=current_user.id,
        updated_by=current_user.id
    )
    
    db.add(section)
    db.commit()
    db.refresh(section)
    
    return SectionResponse(
        id=section.id,
        name=section.name,
        description=section.description,
        category_id=section.category_id,
        category_name=section.category.name if section.category else None,
        content_preview=section.content[:200] + '...' if len(section.content) > 200 else section.content,
        variables_used=section.variables_used,
        is_locked=section.is_locked,
        is_active=section.is_active,
        version=section.version,
        usage_count=section.usage_count,
        tags=section.tags,
        created_at=section.created_at,
        updated_at=section.updated_at
    )


@router.put("/sections/{section_id}", response_model=SectionResponse)
async def update_section(
    section_id: int,
    request: UpdateSectionRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Update a document section."""
    section = document_section_service.update_section(
        db=db,
        section_id=section_id,
        updates=request.dict(exclude_unset=True),
        user=current_user
    )
    
    return SectionResponse(
        id=section.id,
        name=section.name,
        description=section.description,
        category_id=section.category_id,
        category_name=section.category.name if section.category else None,
        content_preview=section.content[:200] + '...' if len(section.content) > 200 else section.content,
        variables_used=section.variables_used,
        is_locked=section.is_locked,
        is_active=section.is_active,
        version=section.version,
        usage_count=section.usage_count,
        tags=section.tags,
        created_at=section.created_at,
        updated_at=section.updated_at
    )


@router.delete("/sections/{section_id}")
async def delete_section(
    section_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Soft delete a section."""
    section = db.query(DocumentSection).filter(
        DocumentSection.id == section_id,
        DocumentSection.firm_id == current_user.firm_id
    ).first()
    
    if not section:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Section not found"
        )
    
    if section.is_locked and not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Section is locked"
        )
    
    # Check if section is in use
    template_count = db.query(TemplateSection).filter(
        TemplateSection.section_id == section_id
    ).count()
    
    if template_count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Section is used in {template_count} templates. Remove from templates first."
        )
    
    section.is_active = False
    db.commit()
    
    return {"success": True}


# Section Extraction

@router.post("/extract")
async def extract_sections(
    template_id: int = Form(...),
    auto_categorize: bool = Form(True),
    create_sections: bool = Form(False),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Extract sections from an uploaded template."""
    # Get template
    template = document_template_service.get_template(
        db, template_id, current_user.firm
    )
    
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template not found"
        )
    
    # Download template content
    content, filename = document_template_service.get_template_content(
        db, template_id, current_user.firm
    )
    
    # Extract sections based on format
    if template.format == 'docx':
        sections_data = document_section_service.extract_sections_from_docx(
            content, current_user.firm_id
        )
    elif template.format == 'html':
        sections_data = document_section_service.extract_sections_from_html(
            content.decode('utf-8'), current_user.firm_id
        )
    elif template.format == 'pdf':
        sections_data = document_section_service.extract_sections_from_pdf(
            content, current_user.firm_id
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format for section extraction: {template.format}"
        )
    
    # Create sections if requested
    if create_sections:
        sections = document_section_service.create_sections_from_template(
            db=db,
            template=template,
            sections_data=sections_data,
            firm=current_user.firm,
            user=current_user
        )
        
        return {
            "sections_created": len(sections),
            "template_updated": True,
            "sections": [
                {
                    "id": s.id,
                    "name": s.name,
                    "category": s.category.name if s.category else None
                }
                for s in sections
            ]
        }
    else:
        # Just return extracted data for preview
        return {
            "sections_found": len(sections_data),
            "sections": sections_data
        }


# Template Section Management

@router.get("/templates/{template_id}/sections")
async def get_template_sections(
    template_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get sections for a template."""
    template = document_template_service.get_template(
        db, template_id, current_user.firm
    )
    
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template not found"
        )
    
    return document_section_service.get_sections_for_template(
        db, template_id, current_user.firm
    )


@router.post("/templates/{template_id}/sections")
async def add_section_to_template(
    template_id: int,
    request: TemplateSectionRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Add a section to a template."""
    template = document_template_service.get_template(
        db, template_id, current_user.firm
    )
    
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template not found"
        )
    
    # Check if section exists
    section = db.query(DocumentSection).filter(
        DocumentSection.id == request.section_id,
        (
            (DocumentSection.firm_id == current_user.firm_id) |
            (DocumentSection.firm_id.is_(None))
        )
    ).first()
    
    if not section:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Section not found"
        )
    
    # Check if already linked
    existing = db.query(TemplateSection).filter(
        TemplateSection.template_id == template_id,
        TemplateSection.section_id == request.section_id
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Section already linked to template"
        )
    
    # Create link
    template_section = TemplateSection(
        template_id=template_id,
        section_id=request.section_id,
        order_index=request.order_index,
        is_default=request.is_default,
        is_required=request.is_required,
        custom_title=request.custom_title,
        custom_variables=request.custom_variables,
        condition_formula=request.condition_formula,
        condition_description=request.condition_description
    )
    
    db.add(template_section)
    
    # Mark template as modular
    template.is_modular = True
    
    # Update section usage count
    section.usage_count += 1
    
    db.commit()
    
    return {"success": True}


@router.put("/templates/{template_id}/sections/{section_id}")
async def update_template_section(
    template_id: int,
    section_id: int,
    request: TemplateSectionRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Update section configuration for a template."""
    template_section = db.query(TemplateSection).filter(
        TemplateSection.template_id == template_id,
        TemplateSection.section_id == section_id
    ).first()
    
    if not template_section:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template section link not found"
        )
    
    # Update fields
    template_section.order_index = request.order_index
    template_section.is_default = request.is_default
    template_section.is_required = request.is_required
    template_section.custom_title = request.custom_title
    template_section.custom_variables = request.custom_variables
    template_section.condition_formula = request.condition_formula
    template_section.condition_description = request.condition_description
    
    db.commit()
    
    return {"success": True}


@router.delete("/templates/{template_id}/sections/{section_id}")
async def remove_section_from_template(
    template_id: int,
    section_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Remove a section from a template."""
    template_section = db.query(TemplateSection).filter(
        TemplateSection.template_id == template_id,
        TemplateSection.section_id == section_id
    ).first()
    
    if not template_section:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template section link not found"
        )
    
    if template_section.is_required:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot remove required section"
        )
    
    # Update section usage count
    section = template_section.section
    section.usage_count = max(0, section.usage_count - 1)
    
    db.delete(template_section)
    db.commit()
    
    return {"success": True}


# Section Versions

@router.get("/sections/{section_id}/versions")
async def get_section_versions(
    section_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get version history for a section."""
    section = db.query(DocumentSection).filter(
        DocumentSection.id == section_id,
        DocumentSection.firm_id == current_user.firm_id
    ).first()
    
    if not section:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Section not found"
        )
    
    versions = db.query(SectionVersion).filter(
        SectionVersion.section_id == section_id
    ).order_by(SectionVersion.version_number.desc()).all()
    
    return [
        {
            "version_number": v.version_number,
            "changes_summary": v.changes_summary,
            "change_type": v.change_type,
            "created_at": v.created_at,
            "created_by": v.creator.full_name if v.creator else None
        }
        for v in versions
    ]