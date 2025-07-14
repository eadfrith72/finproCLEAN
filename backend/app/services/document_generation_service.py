"""
Document generation service for creating documents from templates.
"""
import logging
from typing import Dict, Any, Optional, Tuple, List
from datetime import datetime
import json
import io
import hashlib
from pathlib import Path

from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from jinja2 import Environment, BaseLoader, Template, TemplateError
from docx import Document as DocxDocument
from docxtpl import DocxTemplate
import pdfkit

from app.models.document import (
    Document, DocumentTemplate, DocumentVersion,
    DocumentStatus, DocumentFormat, DocumentTemplateType
)
from app.models.user import User
from app.models.firm import Firm
from app.models.client import Client
from app.services.document_storage_service import document_storage_service
from app.services.document_template_service import document_template_service
from app.services.variable_resolver_service import variable_resolver_service
from app.core.config import settings

logger = logging.getLogger(__name__)


class DocumentGenerationService:
    """Service for generating documents from templates."""
    
    def __init__(self):
        self.storage_service = document_storage_service
        self.template_service = document_template_service
        self.variable_resolver = variable_resolver_service
        
        # Set up Jinja2 environment for HTML templates
        self.jinja_env = Environment(
            loader=BaseLoader(),
            autoescape=True
        )
        
        # Add custom filters
        self.jinja_env.filters['currency'] = self._filter_currency
        self.jinja_env.filters['percentage'] = self._filter_percentage
        self.jinja_env.filters['date'] = self._filter_date
    
    def generate_document(
        self,
        db: Session,
        template_id: int,
        client_id: int,
        firm: Firm,
        user: User,
        title: Optional[str] = None,
        description: Optional[str] = None,
        custom_data: Optional[Dict[str, Any]] = None
    ) -> Document:
        """
        Generate a document from a template.
        
        Args:
            db: Database session
            template_id: ID of template to use
            client_id: ID of client for document
            firm: Firm generating the document
            user: User generating the document
            title: Optional custom title
            description: Optional description
            custom_data: Optional custom data to merge
            
        Returns:
            Generated Document object
        """
        # Get template
        template = self.template_service.get_template(db, template_id, firm)
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        # Get client
        client = db.query(Client).filter(
            Client.id == client_id,
            Client.firm_id == firm.id
        ).first()
        if not client:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Client not found"
            )
        
        try:
            # Build context for variable resolution
            context = {
                'client_id': client_id,
                'client': client,
                'user_id': user.id,
                'adviser': user,
                'firm': firm,
                'current_date': datetime.utcnow(),
                'document_date': datetime.utcnow()
            }
            
            # Add custom data to context
            if custom_data:
                context.update(custom_data)
            
            # Get template content
            if not template.file_path:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Template has no file attached"
                )
            
            template_content, _ = self.storage_service.download_document(template.file_path)
            
            # Generate document based on format
            if template.format == DocumentFormat.DOCX.value:
                generated_content, generated_format = self._generate_docx(
                    template_content, context, db, firm.id
                )
            elif template.format == DocumentFormat.HTML.value:
                generated_content, generated_format = self._generate_html(
                    template_content, context, db, firm.id
                )
            else:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Unsupported template format: {template.format}"
                )
            
            # Calculate content hash
            content_hash = hashlib.sha256(generated_content).hexdigest()
            
            # Generate filename
            timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
            safe_client_name = "".join(c for c in client.full_name if c.isalnum() or c in ' -_').strip()
            filename = f"{safe_client_name}_{template.name}_{timestamp}.{generated_format}"
            
            # Upload to S3
            s3_key, _, file_size = self.storage_service.upload_document(
                file_content=generated_content,
                filename=filename,
                firm_id=firm.id,
                file_type=settings.DOCUMENT_STORAGE_PATH,
                metadata={
                    'client_id': str(client_id),
                    'template_id': str(template_id),
                    'generated_by': str(user.id),
                    'document_type': template.template_type
                }
            )
            
            # Create document record
            document = Document(
                firm_id=firm.id,
                client_id=client_id,
                template_id=template_id,
                title=title or f"{template.name} - {client.full_name}",
                description=description,
                document_type=template.template_type,
                status=DocumentStatus.DRAFT.value,
                file_path=s3_key,
                file_size=file_size,
                format=generated_format,
                generated_data=context,
                adviser_id=user.id,
                current_version=1,
                is_latest=True
            )
            
            db.add(document)
            db.flush()
            
            # Create initial version
            version = DocumentVersion(
                document_id=document.id,
                version_number=1,
                file_path=s3_key,
                file_size=file_size,
                content_hash=content_hash,
                changes_summary="Initial generation",
                generated_data=context,
                template_id=template_id,
                template_version=template.version,
                created_by=user.id,
                comment="Document generated from template"
            )
            
            db.add(version)
            db.commit()
            db.refresh(document)
            
            logger.info(f"Generated document {document.id} from template {template_id}")
            return document
            
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to generate document: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to generate document: {str(e)}"
            )
    
    def _generate_docx(
        self,
        template_content: bytes,
        context: Dict[str, Any],
        db: Session,
        firm_id: int
    ) -> Tuple[bytes, str]:
        """
        Generate DOCX document from template.
        
        Args:
            template_content: DOCX template content
            context: Context data
            db: Database session
            firm_id: Firm ID
            
        Returns:
            Tuple of (generated_content, format)
        """
        try:
            # Create temporary file for template
            temp_template = io.BytesIO(template_content)
            
            # Load template
            doc = DocxTemplate(temp_template)
            
            # Resolve variables
            template_text = self._extract_docx_text(doc)
            resolved_vars = self.variable_resolver.resolve_variables(
                db, template_text, context, firm_id
            )
            
            # Merge resolved variables with context
            render_context = {**context, **resolved_vars}
            
            # Add Jinja2 filters to context
            render_context['currency'] = self._filter_currency
            render_context['percentage'] = self._filter_percentage
            render_context['date'] = self._filter_date
            
            # Render the document
            doc.render(render_context)
            
            # Save to bytes
            output = io.BytesIO()
            doc.save(output)
            output.seek(0)
            
            return output.read(), DocumentFormat.DOCX.value
            
        except Exception as e:
            logger.error(f"Failed to generate DOCX: {e}")
            raise
    
    def _generate_html(
        self,
        template_content: bytes,
        context: Dict[str, Any],
        db: Session,
        firm_id: int
    ) -> Tuple[bytes, str]:
        """
        Generate HTML document from template.
        
        Args:
            template_content: HTML template content
            context: Context data
            db: Database session
            firm_id: Firm ID
            
        Returns:
            Tuple of (generated_content, format)
        """
        try:
            # Decode template content
            template_str = template_content.decode('utf-8')
            
            # Resolve variables
            resolved_vars = self.variable_resolver.resolve_variables(
                db, template_str, context, firm_id
            )
            
            # Merge resolved variables with context
            render_context = {**context, **resolved_vars}
            
            # Create Jinja2 template
            template = self.jinja_env.from_string(template_str)
            
            # Render the template
            rendered_html = template.render(**render_context)
            
            return rendered_html.encode('utf-8'), DocumentFormat.HTML.value
            
        except TemplateError as e:
            logger.error(f"Template error: {e}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Template error: {str(e)}"
            )
        except Exception as e:
            logger.error(f"Failed to generate HTML: {e}")
            raise
    
    def generate_pdf_from_html(
        self,
        html_content: str,
        options: Optional[Dict[str, Any]] = None
    ) -> bytes:
        """
        Generate PDF from HTML content.
        
        Args:
            html_content: HTML content
            options: wkhtmltopdf options
            
        Returns:
            PDF content as bytes
        """
        try:
            # Default options
            pdf_options = {
                'page-size': 'A4',
                'margin-top': '20mm',
                'margin-right': '20mm',
                'margin-bottom': '20mm',
                'margin-left': '20mm',
                'encoding': "UTF-8",
                'no-outline': None,
                'enable-local-file-access': None
            }
            
            if options:
                pdf_options.update(options)
            
            # Generate PDF
            pdf_content = pdfkit.from_string(html_content, False, options=pdf_options)
            
            return pdf_content
            
        except Exception as e:
            logger.error(f"Failed to generate PDF: {e}")
            raise
    
    def update_document_content(
        self,
        db: Session,
        document_id: int,
        firm: Firm,
        user: User,
        custom_content: Dict[str, Any],
        changes_summary: str,
        comment: Optional[str] = None
    ) -> Document:
        """
        Update document with custom content and create new version.
        
        Args:
            db: Database session
            document_id: ID of document to update
            firm: Firm owning the document
            user: User making the update
            custom_content: Custom content sections
            changes_summary: Summary of changes
            comment: Optional version comment
            
        Returns:
            Updated Document
        """
        # Get document
        document = db.query(Document).filter(
            Document.id == document_id,
            Document.firm_id == firm.id
        ).first()
        
        if not document:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document not found"
            )
        
        try:
            # Get original template content
            template = document.template
            if not template or not template.file_path:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Document template not found"
                )
            
            template_content, _ = self.storage_service.download_document(template.file_path)
            
            # Merge custom content with original data
            context = document.generated_data.copy()
            context.update(custom_content)
            
            # Regenerate document
            if document.format == DocumentFormat.DOCX.value:
                generated_content, _ = self._generate_docx(
                    template_content, context, db, firm.id
                )
            elif document.format == DocumentFormat.HTML.value:
                generated_content, _ = self._generate_html(
                    template_content, context, db, firm.id
                )
            else:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Unsupported document format: {document.format}"
                )
            
            # Calculate content hash
            content_hash = hashlib.sha256(generated_content).hexdigest()
            
            # Generate new filename
            timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
            client = document.client
            safe_client_name = "".join(c for c in client.full_name if c.isalnum() or c in ' -_').strip()
            filename = f"{safe_client_name}_{template.name}_v{document.current_version + 1}_{timestamp}.{document.format}"
            
            # Upload new version
            s3_key, _, file_size = self.storage_service.upload_document(
                file_content=generated_content,
                filename=filename,
                firm_id=firm.id,
                file_type=settings.DOCUMENT_STORAGE_PATH,
                metadata={
                    'document_id': str(document_id),
                    'version': str(document.current_version + 1),
                    'updated_by': str(user.id)
                }
            )
            
            # Create new version
            new_version = DocumentVersion(
                document_id=document.id,
                version_number=document.current_version + 1,
                file_path=s3_key,
                file_size=file_size,
                content_hash=content_hash,
                changes_summary=changes_summary,
                generated_data=document.generated_data,
                custom_content=custom_content,
                template_id=template.id,
                template_version=template.version,
                created_by=user.id,
                comment=comment
            )
            
            # Update document
            document.file_path = s3_key
            document.file_size = file_size
            document.custom_content = custom_content
            document.current_version += 1
            document.updated_at = datetime.utcnow()
            
            db.add(new_version)
            db.commit()
            db.refresh(document)
            
            logger.info(f"Updated document {document_id} to version {document.current_version}")
            return document
            
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to update document: {e}")
            raise
    
    def _extract_docx_text(self, doc: DocxTemplate) -> str:
        """Extract all text from DOCX template for variable resolution."""
        text_parts = []
        
        # Extract from paragraphs
        for paragraph in doc.paragraphs:
            text_parts.append(paragraph.text)
        
        # Extract from tables
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    text_parts.append(cell.text)
        
        # Extract from headers/footers
        for section in doc.sections:
            if section.header:
                for paragraph in section.header.paragraphs:
                    text_parts.append(paragraph.text)
            if section.footer:
                for paragraph in section.footer.paragraphs:
                    text_parts.append(paragraph.text)
        
        return "\n".join(text_parts)
    
    # Jinja2 filters
    
    def _filter_currency(self, value, symbol='$'):
        """Format value as currency."""
        if value is None:
            return ""
        try:
            amount = float(value)
            return f"{symbol}{amount:,.2f}"
        except (ValueError, TypeError):
            return str(value)
    
    def _filter_percentage(self, value, decimals=1):
        """Format value as percentage."""
        if value is None:
            return ""
        try:
            pct = float(value)
            if pct > 10:  # Likely basis points
                pct = pct / 100
            return f"{pct:.{decimals}f}%"
        except (ValueError, TypeError):
            return str(value)
    
    def _filter_date(self, value, format='%d %B %Y'):
        """Format date value."""
        if value is None:
            return ""
        try:
            if isinstance(value, str):
                value = datetime.fromisoformat(value)
            elif isinstance(value, datetime):
                pass
            else:
                return str(value)
            
            return value.strftime(format)
        except (ValueError, TypeError):
            return str(value)
    
    def get_document_content(
        self,
        db: Session,
        document_id: int,
        firm: Firm,
        version: Optional[int] = None
    ) -> Tuple[bytes, str]:
        """
        Get document content.
        
        Args:
            db: Database session
            document_id: ID of document
            firm: Firm owning the document
            version: Optional specific version number
            
        Returns:
            Tuple of (content, filename)
        """
        document = db.query(Document).filter(
            Document.id == document_id,
            Document.firm_id == firm.id
        ).first()
        
        if not document:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document not found"
            )
        
        # Get specific version if requested
        if version:
            doc_version = db.query(DocumentVersion).filter(
                DocumentVersion.document_id == document_id,
                DocumentVersion.version_number == version
            ).first()
            
            if not doc_version:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Version {version} not found"
                )
            
            file_path = doc_version.file_path
        else:
            file_path = document.file_path
        
        if not file_path:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document has no file"
            )
        
        try:
            # Download from S3
            content, _ = self.storage_service.download_document(file_path)
            
            # Generate filename
            client = document.client
            safe_client_name = "".join(c for c in client.full_name if c.isalnum() or c in ' -_').strip()
            version_str = f"_v{version}" if version else ""
            filename = f"{safe_client_name}_{document.title}{version_str}.{document.format}"
            
            return content, filename
            
        except FileNotFoundError:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document file not found in storage"
            )
    
    def get_document_url(
        self,
        db: Session,
        document_id: int,
        firm: Firm,
        version: Optional[int] = None,
        expiration: Optional[int] = None
    ) -> str:
        """
        Get presigned URL for document download.
        
        Args:
            db: Database session
            document_id: ID of document
            firm: Firm owning the document
            version: Optional specific version
            expiration: URL expiration in seconds
            
        Returns:
            Presigned URL
        """
        document = db.query(Document).filter(
            Document.id == document_id,
            Document.firm_id == firm.id
        ).first()
        
        if not document:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document not found"
            )
        
        # Get specific version if requested
        if version:
            doc_version = db.query(DocumentVersion).filter(
                DocumentVersion.document_id == document_id,
                DocumentVersion.version_number == version
            ).first()
            
            if not doc_version:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Version {version} not found"
                )
            
            file_path = doc_version.file_path
        else:
            file_path = document.file_path
        
        if not file_path:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document has no file"
            )
        
        # Generate filename for download
        client = document.client
        safe_client_name = "".join(c for c in client.full_name if c.isalnum() or c in ' -_').strip()
        version_str = f"_v{version}" if version else ""
        filename = f"{safe_client_name}_{document.title}{version_str}.{document.format}"
        
        return self.storage_service.generate_presigned_url(
            s3_key=file_path,
            expiration=expiration,
            download_filename=filename
        )


# Create singleton instance
document_generation_service = DocumentGenerationService()