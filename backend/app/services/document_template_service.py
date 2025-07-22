"""
Document template service for managing document templates.
"""
import logging
from typing import List, Optional, Dict, Any, BinaryIO, Tuple
from datetime import datetime
import json

from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from fastapi import HTTPException, status

from app.models.document import (
    DocumentTemplate, TemplateCategory, DocumentVariable,
    DocumentTemplateType, DocumentFormat, DocumentSection, TemplateSection
)
from app.models.user import User
from app.models.firm import Firm
from app.services.document_storage_service import document_storage_service
from app.services.document_section_service import DocumentSectionService
from app.core.config import settings

logger = logging.getLogger(__name__)


class DocumentTemplateService:
    """Service for managing document templates."""
    
    def __init__(self):
        self.storage_service = document_storage_service
        self.section_service = DocumentSectionService()
        self.allowed_extensions = settings.ALLOWED_DOCUMENT_EXTENSIONS
        self.max_file_size = settings.MAX_DOCUMENT_SIZE_MB * 1024 * 1024
    
    def validate_template_file(self, filename: str, file_size: int) -> None:
        """
        Validate template file before upload.
        
        Args:
            filename: Name of the file
            file_size: Size of the file in bytes
            
        Raises:
            HTTPException if validation fails
        """
        # Check file extension
        file_ext = filename.lower().split('.')[-1] if '.' in filename else ''
        if f".{file_ext}" not in self.allowed_extensions:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File type not allowed. Allowed types: {', '.join(self.allowed_extensions)}"
            )
        
        # Check file size
        if file_size > self.max_file_size:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File too large. Maximum size: {settings.MAX_DOCUMENT_SIZE_MB}MB"
            )
    
    def create_template(
        self,
        db: Session,
        firm: Firm,
        user: User,
        name: str,
        description: str,
        template_type: DocumentTemplateType,
        category_id: Optional[int] = None,
        file_content: Optional[bytes] = None,
        file_name: Optional[str] = None,
        variables_schema: Optional[Dict[str, Any]] = None,
        required_sections: Optional[List[str]] = None,
        compliance_rules: Optional[Dict[str, Any]] = None
    ) -> DocumentTemplate:
        """
        Create a new document template.
        
        Args:
            db: Database session
            firm: Firm creating the template
            user: User creating the template
            name: Template name
            description: Template description
            template_type: Type of template
            category_id: Optional category ID
            file_content: Template file content
            file_name: Original filename
            variables_schema: JSON schema of available variables
            required_sections: List of required sections
            compliance_rules: Compliance checking rules
            
        Returns:
            Created DocumentTemplate
        """
        try:
            print(f"🔧 DEBUG: Creating template '{name}' for firm {firm.id}")
            print(f"🔧 DEBUG: File provided: {bool(file_content)}, filename: {file_name}")
            logger.info(f"Creating template '{name}' for firm {firm.id}")
            logger.info(f"File provided: {bool(file_content)}, filename: {file_name}")
            
            # Validate file if provided
            if file_content and file_name:
                print(f"🔧 DEBUG: Validating file: {file_name}, size: {len(file_content)} bytes")
                logger.info(f"Validating file: {file_name}, size: {len(file_content)} bytes")
                self.validate_template_file(file_name, len(file_content))
            
            # Create template record
            template = DocumentTemplate(
                firm_id=firm.id,
                name=name,
                description=description,
                template_type=template_type.value,
                category_id=category_id,
                variables_schema=variables_schema or {},
                required_sections=required_sections or [],
                compliance_rules=compliance_rules or {},
                created_by=user.id,
                updated_by=user.id,
                is_active=True,
                version=1
            )
            
            # Determine format from filename
            if file_name:
                file_ext = file_name.lower().split('.')[-1]
                logger.info(f"File extension: {file_ext}")
                format_map = {
                    'docx': DocumentFormat.DOCX,
                    'pdf': DocumentFormat.PDF,
                    'html': DocumentFormat.HTML
                }
                template.format = format_map.get(file_ext, DocumentFormat.DOCX).value
                logger.info(f"Detected format: {template.format}")
            
            # Upload file to S3 if provided
            if file_content and file_name:
                s3_key, file_hash, file_size = self.storage_service.upload_document(
                    file_content=file_content,
                    filename=file_name,
                    firm_id=firm.id,
                    file_type=settings.TEMPLATE_STORAGE_PATH,
                    metadata={
                        'template_name': name,
                        'template_type': template_type.value,
                        'created_by': str(user.id)
                    }
                )
                template.file_path = s3_key
            
            db.add(template)
            db.flush()  # Get the template ID
            
            # Automatically extract sections and make template modular
            if file_content and file_name:
                try:
                    print(f"🔧 DEBUG: Starting section extraction for template '{name}' with format '{template.format}'")
                    logger.info(f"Starting section extraction for template '{name}' with format '{template.format}'")
                    # Extract sections based on format
                    sections_data = []
                    if template.format == 'docx':
                        print("🔧 DEBUG: Extracting sections from DOCX")
                        logger.info("Extracting sections from DOCX")
                        sections_data = self.section_service.extract_sections_from_docx(
                            file_content, firm.id
                        )
                    elif template.format == 'html':
                        print("🔧 DEBUG: Extracting sections from HTML")
                        logger.info("Extracting sections from HTML")
                        sections_data = self.section_service.extract_sections_from_html(
                            file_content.decode('utf-8'), firm.id
                        )
                    elif template.format == 'pdf':
                        print("🔧 DEBUG: Extracting sections from PDF")
                        logger.info("Extracting sections from PDF")
                        sections_data = self.section_service.extract_sections_from_pdf(
                            file_content, firm.id
                        )
                    else:
                        print(f"🔧 DEBUG: Unknown format for section extraction: {template.format}")
                        logger.warning(f"Unknown format for section extraction: {template.format}")
                    
                    print(f"🔧 DEBUG: Section extraction completed, found {len(sections_data) if sections_data else 0} sections")
                    logger.info(f"Section extraction completed, found {len(sections_data) if sections_data else 0} sections")
                    
                    # Create sections if extraction was successful
                    if sections_data:
                        created_sections = self.section_service.create_sections_from_template(
                            db=db,
                            template=template,
                            sections_data=sections_data,
                            firm=firm,
                            user=user
                        )
                        
                        # Mark template as modular
                        template.is_modular = True
                        
                        logger.info(f"Automatically extracted {len(created_sections)} sections from template '{name}'")
                    else:
                        logger.warning(f"No sections extracted from template '{name}', creating as non-modular")
                        
                except Exception as e:
                    # Log error but don't fail template creation
                    logger.error(f"Failed to extract sections from template: {e}")
                    # Continue with non-modular template
            
            db.commit()
            db.refresh(template)
            
            logger.info(f"Created template '{name}' for firm {firm.id}")
            return template
            
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to create template: {e}")
            raise
    
    def update_template(
        self,
        db: Session,
        template_id: int,
        firm: Firm,
        user: User,
        name: Optional[str] = None,
        description: Optional[str] = None,
        category_id: Optional[int] = None,
        file_content: Optional[bytes] = None,
        file_name: Optional[str] = None,
        variables_schema: Optional[Dict[str, Any]] = None,
        required_sections: Optional[List[str]] = None,
        compliance_rules: Optional[Dict[str, Any]] = None,
        is_active: Optional[bool] = None
    ) -> DocumentTemplate:
        """
        Update an existing template.
        
        Args:
            db: Database session
            template_id: ID of template to update
            firm: Firm owning the template
            user: User making the update
            ... other optional fields to update
            
        Returns:
            Updated DocumentTemplate
        """
        # Get existing template
        template = db.query(DocumentTemplate).filter(
            DocumentTemplate.id == template_id,
            DocumentTemplate.firm_id == firm.id
        ).first()
        
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        try:
            # Update fields if provided
            if name is not None:
                template.name = name
            if description is not None:
                template.description = description
            if category_id is not None:
                template.category_id = category_id
            if variables_schema is not None:
                template.variables_schema = variables_schema
            if required_sections is not None:
                template.required_sections = required_sections
            if compliance_rules is not None:
                template.compliance_rules = compliance_rules
            if is_active is not None:
                template.is_active = is_active
            
            # Handle file update
            if file_content and file_name:
                self.validate_template_file(file_name, len(file_content))
                
                # Create new version if file changed
                old_template = DocumentTemplate(
                    firm_id=template.firm_id,
                    name=template.name,
                    description=template.description,
                    template_type=template.template_type,
                    category_id=template.category_id,
                    file_path=template.file_path,
                    format=template.format,
                    variables_schema=template.variables_schema,
                    required_sections=template.required_sections,
                    compliance_rules=template.compliance_rules,
                    is_active=False,  # Old version inactive
                    version=template.version,
                    parent_template_id=template.parent_template_id or template.id,
                    created_by=template.created_by,
                    updated_by=user.id
                )
                db.add(old_template)
                
                # Upload new file
                s3_key, file_hash, file_size = self.storage_service.upload_document(
                    file_content=file_content,
                    filename=file_name,
                    firm_id=firm.id,
                    file_type=settings.TEMPLATE_STORAGE_PATH,
                    metadata={
                        'template_name': template.name,
                        'template_type': template.template_type,
                        'version': str(template.version + 1),
                        'updated_by': str(user.id)
                    }
                )
                
                template.file_path = s3_key
                template.version += 1
                
                # Update format if file type changed
                file_ext = file_name.lower().split('.')[-1]
                format_map = {
                    'docx': DocumentFormat.DOCX,
                    'pdf': DocumentFormat.PDF,
                    'html': DocumentFormat.HTML
                }
                template.format = format_map.get(file_ext, DocumentFormat.DOCX).value
            
            template.updated_by = user.id
            template.updated_at = datetime.utcnow()
            
            db.commit()
            db.refresh(template)
            
            logger.info(f"Updated template {template_id} for firm {firm.id}")
            return template
            
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to update template: {e}")
            raise
    
    def get_template(
        self,
        db: Session,
        template_id: int,
        firm: Firm
    ) -> Optional[DocumentTemplate]:
        """Get a template by ID."""
        return db.query(DocumentTemplate).filter(
            DocumentTemplate.id == template_id,
            DocumentTemplate.firm_id == firm.id
        ).first()
    
    def list_templates(
        self,
        db: Session,
        firm: Firm,
        category_id: Optional[int] = None,
        template_type: Optional[DocumentTemplateType] = None,
        is_active: bool = True,
        include_system: bool = True
    ) -> List[DocumentTemplate]:
        """
        List templates for a firm.
        
        Args:
            db: Database session
            firm: Firm to list templates for
            category_id: Filter by category
            template_type: Filter by type
            is_active: Filter by active status
            include_system: Include system templates
            
        Returns:
            List of DocumentTemplate objects
        """
        query = db.query(DocumentTemplate)
        
        # Filter by firm or system templates
        if include_system:
            query = query.filter(
                or_(
                    DocumentTemplate.firm_id == firm.id,
                    DocumentTemplate.is_system_template == True
                )
            )
        else:
            query = query.filter(DocumentTemplate.firm_id == firm.id)
        
        # Apply filters
        if category_id is not None:
            query = query.filter(DocumentTemplate.category_id == category_id)
        if template_type is not None:
            query = query.filter(DocumentTemplate.template_type == template_type.value)
        if is_active is not None:
            query = query.filter(DocumentTemplate.is_active == is_active)
        
        # Order by category, then name
        query = query.order_by(DocumentTemplate.category_id, DocumentTemplate.name)
        
        return query.all()
    
    def delete_template(
        self,
        db: Session,
        template_id: int,
        firm: Firm,
        user: User
    ) -> bool:
        """
        Delete a template (soft delete by marking inactive).
        
        Args:
            db: Database session
            template_id: ID of template to delete
            firm: Firm owning the template
            user: User deleting the template
            
        Returns:
            True if successful
        """
        template = self.get_template(db, template_id, firm)
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        if template.is_system_template:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot delete system templates"
            )
        
        try:
            # Soft delete
            template.is_active = False
            template.updated_by = user.id
            template.updated_at = datetime.utcnow()
            
            db.commit()
            
            logger.info(f"Deleted template {template_id} for firm {firm.id}")
            return True
            
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to delete template: {e}")
            raise
    
    def get_template_content(
        self,
        db: Session,
        template_id: int,
        firm: Firm
    ) -> Tuple[bytes, str]:
        """
        Get template file content.
        
        Args:
            db: Database session
            template_id: ID of template
            firm: Firm owning the template
            
        Returns:
            Tuple of (file_content, filename)
        """
        template = self.get_template(db, template_id, firm)
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        if not template.file_path:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template has no file attached"
            )
        
        try:
            # Download from S3
            file_content, metadata = self.storage_service.download_document(template.file_path)
            
            # Generate filename
            file_ext = template.format.lower()
            filename = f"{template.name.replace(' ', '_')}.{file_ext}"
            
            return file_content, filename
            
        except FileNotFoundError:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template file not found in storage"
            )
    
    def get_template_url(
        self,
        db: Session,
        template_id: int,
        firm: Firm,
        expiration: Optional[int] = None
    ) -> str:
        """
        Get a presigned URL for template download.
        
        Args:
            db: Database session
            template_id: ID of template
            firm: Firm owning the template
            expiration: URL expiration in seconds
            
        Returns:
            Presigned URL
        """
        template = self.get_template(db, template_id, firm)
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        if not template.file_path:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template has no file attached"
            )
        
        # Generate filename for download
        file_ext = template.format.lower()
        filename = f"{template.name.replace(' ', '_')}.{file_ext}"
        
        return self.storage_service.generate_presigned_url(
            s3_key=template.file_path,
            expiration=expiration,
            download_filename=filename
        )
    
    def get_template_versions(
        self,
        db: Session,
        template_id: int,
        firm: Firm
    ) -> List[DocumentTemplate]:
        """
        Get all versions of a template.
        
        Args:
            db: Database session
            template_id: ID of template
            firm: Firm owning the template
            
        Returns:
            List of template versions
        """
        template = self.get_template(db, template_id, firm)
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        # Find root template
        root_id = template.parent_template_id or template.id
        
        # Get all versions
        versions = db.query(DocumentTemplate).filter(
            or_(
                DocumentTemplate.id == root_id,
                DocumentTemplate.parent_template_id == root_id
            ),
            DocumentTemplate.firm_id == firm.id
        ).order_by(DocumentTemplate.version.desc()).all()
        
        return versions
    
    # Template Categories Management
    
    def create_category(
        self,
        db: Session,
        name: str,
        description: Optional[str] = None,
        icon: Optional[str] = None,
        display_order: int = 0
    ) -> TemplateCategory:
        """Create a new template category."""
        category = TemplateCategory(
            name=name,
            description=description,
            icon=icon,
            display_order=display_order,
            is_active=True
        )
        
        db.add(category)
        db.commit()
        db.refresh(category)
        
        return category
    
    def list_categories(
        self,
        db: Session,
        is_active: bool = True
    ) -> List[TemplateCategory]:
        """List template categories."""
        query = db.query(TemplateCategory)
        
        if is_active is not None:
            query = query.filter(TemplateCategory.is_active == is_active)
        
        return query.order_by(TemplateCategory.display_order, TemplateCategory.name).all()
    
    # Variable Management
    
    def create_variable(
        self,
        db: Session,
        category: str,
        path: str,
        display_name: str,
        description: Optional[str] = None,
        data_type: str = "text",
        format_template: Optional[str] = None,
        default_value: Optional[str] = None,
        example_value: Optional[str] = None,
        is_array: bool = False,
        is_computed: bool = False,
        computation_formula: Optional[str] = None,
        required_models: Optional[List[str]] = None,
        tags: Optional[List[str]] = None,
        firm_id: Optional[int] = None
    ) -> DocumentVariable:
        """Create a new document variable."""
        variable = DocumentVariable(
            category=category,
            path=path,
            display_name=display_name,
            description=description,
            data_type=data_type,
            format_template=format_template,
            default_value=default_value,
            example_value=example_value,
            is_array=is_array,
            is_computed=is_computed,
            computation_formula=computation_formula,
            required_models=required_models or [],
            tags=tags or [],
            firm_id=firm_id,
            is_active=True
        )
        
        db.add(variable)
        db.commit()
        db.refresh(variable)
        
        return variable
    
    def list_variables(
        self,
        db: Session,
        firm_id: Optional[int] = None,
        category: Optional[str] = None,
        search: Optional[str] = None
    ) -> List[DocumentVariable]:
        """List available document variables."""
        query = db.query(DocumentVariable).filter(DocumentVariable.is_active == True)
        
        # Filter by firm or system variables
        if firm_id:
            query = query.filter(
                or_(
                    DocumentVariable.firm_id == firm_id,
                    DocumentVariable.firm_id.is_(None)
                )
            )
        else:
            query = query.filter(DocumentVariable.firm_id.is_(None))
        
        # Filter by category
        if category:
            query = query.filter(DocumentVariable.category == category)
        
        # Search in path, display_name, or description
        if search:
            search_term = f"%{search}%"
            query = query.filter(
                or_(
                    DocumentVariable.path.ilike(search_term),
                    DocumentVariable.display_name.ilike(search_term),
                    DocumentVariable.description.ilike(search_term)
                )
            )
        
        return query.order_by(DocumentVariable.category, DocumentVariable.path).all()


# Create singleton instance
document_template_service = DocumentTemplateService()