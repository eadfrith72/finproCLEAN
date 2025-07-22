"""
Document Section Service for managing modular document templates.
Handles section extraction, management, and composition.
"""
import re
import logging
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime
from docx import Document as DocxDocument
from docx.text.paragraph import Paragraph
from docx.table import Table
from bs4 import BeautifulSoup
import PyPDF2
from io import BytesIO
import json
import asyncio
import threading
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from fastapi import HTTPException, status

from app.models import Firm, User
from app.models.document import (
    DocumentSection, SectionCategory, TemplateSection,
    SectionVersion, DocumentTemplate, DocumentTemplateType
)
from app.core.config import settings
from app.services.document_storage_service import document_storage_service
from app.services.variable_resolver_service import variable_resolver_service
from app.services.ai_document_processor import ai_document_processor

logger = logging.getLogger(__name__)


class DocumentSectionService:
    """Service for managing document sections and modular templates."""
    
    def __init__(self):
        self.storage_service = document_storage_service
        self.variable_resolver = variable_resolver_service
        self.executor = ThreadPoolExecutor(max_workers=2)
    
    def _run_ai_extraction_sync(self, content: str, document_type: str, max_sections: int, create_templates: bool = False) -> List[Dict[str, Any]]:
        """Run AI extraction in a separate thread to avoid asyncio conflicts."""
        def run_in_thread():
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                logger.info(f"Starting AI extraction for {document_type} document, {len(content)} characters")
                result = loop.run_until_complete(
                    ai_document_processor.extract_sections_with_ai(
                        content=content,
                        document_type=document_type,
                        max_sections=max_sections,
                        create_templates=create_templates
                    )
                )
                logger.info(f"AI extraction completed, found {len(result) if result else 0} sections")
                return result
            except Exception as e:
                logger.error(f"AI extraction error in thread: {type(e).__name__}: {str(e)}", exc_info=True)
                raise
            finally:
                loop.close()
        
        future = self.executor.submit(run_in_thread)
        return future.result(timeout=30)  # 30 second timeout
        
    def extract_sections_from_docx(self, file_content: bytes, firm_id: int) -> List[Dict[str, Any]]:
        """
        Extract sections from a DOCX document.
        
        Uses structured heading detection for DOCX since it has proper styling information.
        Can optionally use AI for complex documents.
        
        Returns list of section dictionaries with content and metadata.
        """
        try:
            doc = DocxDocument(file_content)
            sections = []
            current_section = None
            
            # First try structural approach since DOCX has heading styles
            for element in doc.element.body:
                if element.tag.endswith('p'):  # Paragraph
                    para = Paragraph(element, doc)
                    
                    # Check if this is a heading
                    if para.style.name.startswith('Heading') or self._is_section_header(para):
                        # Save previous section if exists
                        if current_section:
                            sections.append(current_section)
                        
                        # Start new section
                        current_section = {
                            'name': para.text.strip(),
                            'content': '',
                            'level': self._get_heading_level(para),
                            'format_metadata': {
                                'source': 'docx',
                                'extraction_method': 'style_based',
                                'style': para.style.name,
                                'bold': any(run.bold for run in para.runs),
                                'font_size': self._get_font_size(para)
                            },
                            'variables_used': []
                        }
                    elif current_section:
                        # Add to current section
                        current_section['content'] += self._paragraph_to_html(para) + '\n'
                        # Extract variables
                        variables = self._extract_variables(para.text)
                        current_section['variables_used'].extend(variables)
                        
                elif element.tag.endswith('tbl'):  # Table
                    if current_section:
                        table = Table(element, doc)
                        current_section['content'] += self._table_to_html(table) + '\n'
            
            # Don't forget the last section
            if current_section:
                sections.append(current_section)
            
            # If no proper headings found, try AI extraction
            if len(sections) <= 1:
                try:
                    # Extract all text for AI analysis
                    full_text = "\n".join([para.text for para in doc.paragraphs])
                    
                    if full_text.strip():
                        ai_sections = self._run_ai_extraction_sync(
                            content=full_text,
                            document_type="financial_document",
                            max_sections=10
                        )
                        
                        if ai_sections and len(ai_sections) > len(sections):
                            logger.info(f"AI extraction improved DOCX results: {len(ai_sections)} vs {len(sections)} sections")
                            return ai_sections
                        
                except Exception as ai_error:
                    logger.warning(f"AI extraction failed for DOCX: {ai_error}")
            
            # Post-process sections
            for section in sections:
                section['variables_used'] = list(set(section['variables_used']))  # Remove duplicates
                section['content'] = section['content'].strip()
                
            return sections
            
        except Exception as e:
            logger.error(f"Error extracting sections from DOCX: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to extract sections: {str(e)}"
            )
    
    def extract_sections_from_html(self, html_content: str, firm_id: int) -> List[Dict[str, Any]]:
        """
        Extract sections from HTML content.
        Uses heading tags (h1, h2, etc.) to identify sections.
        """
        try:
            soup = BeautifulSoup(html_content, 'html.parser')
            sections = []
            current_section = None
            
            for element in soup.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'table', 'ul', 'ol']):
                if element.name.startswith('h'):  # Heading
                    # Save previous section
                    if current_section:
                        sections.append(current_section)
                    
                    # Start new section
                    current_section = {
                        'name': element.get_text().strip(),
                        'content': '',
                        'level': int(element.name[1]),  # h1 -> 1, h2 -> 2, etc.
                        'format_metadata': {
                            'tag': element.name,
                            'classes': element.get('class', [])
                        },
                        'variables_used': []
                    }
                elif current_section:
                    # Add to current section
                    current_section['content'] += str(element) + '\n'
                    # Extract variables
                    variables = self._extract_variables(element.get_text())
                    current_section['variables_used'].extend(variables)
            
            # Don't forget the last section
            if current_section:
                sections.append(current_section)
            
            # Post-process
            for section in sections:
                section['variables_used'] = list(set(section['variables_used']))
                section['content'] = section['content'].strip()
                
            return sections
            
        except Exception as e:
            logger.error(f"Error extracting sections from HTML: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to extract sections: {str(e)}"
            )
    
    def extract_sections_from_pdf(self, file_content: bytes, firm_id: int) -> List[Dict[str, Any]]:
        """
        Extract sections from PDF content using AI-powered analysis.
        
        Uses AI to intelligently identify document structure and extract meaningful sections.
        Falls back to pattern matching if AI is unavailable.
        """
        try:
            print(f"🔧 DEBUG: Starting PDF section extraction for firm {firm_id}")
            logger.info(f"Starting PDF section extraction for firm {firm_id}")
            pdf_file = BytesIO(file_content)
            pdf_reader = PyPDF2.PdfReader(pdf_file)
            
            # Extract all text first
            full_text = ""
            for page_num in range(len(pdf_reader.pages)):
                page = pdf_reader.pages[page_num]
                text = page.extract_text()
                full_text += text + "\n"
            
            print(f"🔧 DEBUG: Extracted {len(full_text)} characters from PDF")
            logger.info(f"Extracted {len(full_text)} characters from PDF")
            
            if not full_text.strip():
                print("🔧 DEBUG: No text extracted from PDF")
                logger.warning("No text extracted from PDF")
                return []
            
            # Try AI extraction first
            try:
                print("🔧 DEBUG: Attempting AI extraction with template creation...")
                sections = self._run_ai_extraction_sync(
                    content=full_text,
                    document_type="financial_document",
                    max_sections=15,
                    create_templates=True
                )
                
                if sections:
                    print(f"🔧 DEBUG: AI extraction successful: found {len(sections)} sections")
                    logger.info(f"AI extraction successful: found {len(sections)} sections")
                    return sections
                else:
                    print("🔧 DEBUG: AI extraction returned no sections, falling back to pattern matching")
                    logger.warning("AI extraction returned no sections, falling back to pattern matching")
                    
            except Exception as ai_error:
                print(f"🔧 DEBUG: AI extraction failed: {ai_error}, falling back to pattern matching")
                logger.warning(f"AI extraction failed: {ai_error}, falling back to pattern matching")
            
            # Fallback to original pattern matching
            return self._extract_pdf_sections_fallback(full_text)
            
        except Exception as e:
            logger.error(f"Error extracting sections from PDF: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to extract sections from PDF: {str(e)}"
            )
    
    def _extract_pdf_sections_fallback(self, full_text: str) -> List[Dict[str, Any]]:
        """Fallback PDF section extraction using pattern matching."""
        sections = []
        current_section = None
        lines = full_text.split('\n')
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            # Check if this looks like a heading
            if self._is_pdf_heading(line):
                # Save previous section
                if current_section:
                    sections.append(current_section)
                
                # Start new section
                current_section = {
                    'name': line,
                    'content': '',
                    'level': self._get_pdf_heading_level(line),
                    'format_metadata': {
                        'source': 'pdf',
                        'extraction_method': 'pattern_matching'
                    },
                    'variables_used': []
                }
            elif current_section:
                # Add to current section as HTML paragraph
                current_section['content'] += f'<p>{line}</p>\n'
                # Extract variables
                variables = self._extract_variables(line)
                current_section['variables_used'].extend(variables)
            else:
                # No section yet, create a default one
                current_section = {
                    'name': 'Introduction',
                    'content': f'<p>{line}</p>\n',
                    'level': 1,
                    'format_metadata': {'source': 'pdf'},
                    'variables_used': self._extract_variables(line)
                }
        
        # Don't forget the last section
        if current_section:
            sections.append(current_section)
        
        # Post-process
        for section in sections:
            section['variables_used'] = list(set(section['variables_used']))
            section['content'] = section['content'].strip()
        
        # If no sections were detected, create one with all content
        if not sections and full_text.strip():
            sections = [{
                'name': 'Document Content',
                'content': '\n'.join([f'<p>{line}</p>' for line in full_text.split('\n') if line.strip()]),
                'level': 1,
                'format_metadata': {'source': 'pdf', 'note': 'No sections detected'},
                'variables_used': list(set(self._extract_variables(full_text)))
            }]
        
        return sections
    
    def _is_pdf_heading(self, text: str) -> bool:
        """Detect if a line is likely a heading in a PDF."""
        if not text.strip():
            return False
            
        # Common heading patterns
        patterns = [
            r'^\d+\.\s+[A-Z]',  # 1. Title
            r'^[A-Z][A-Z\s]+$',  # ALL CAPS
            r'^(Section|Chapter|Part)\s+\d+',  # Section 1
            r'^[IVX]+\.\s+',  # Roman numerals
            r'^\([a-z]\)\s+',  # (a) subsections
        ]
        
        for pattern in patterns:
            if re.match(pattern, text.strip()):
                return True
        
        # Short lines (likely headings)
        if len(text.strip()) < 60 and text.strip()[0].isupper():
            # Check if next character after first word is also uppercase (likely a heading)
            words = text.strip().split()
            if len(words) > 1 and all(word[0].isupper() for word in words):
                return True
                
        return False
    
    def _get_pdf_heading_level(self, text: str) -> int:
        """Estimate heading level from PDF text."""
        text = text.strip()
        
        # Numbered sections
        if re.match(r'^\d+\.\s+', text):
            return 1
        elif re.match(r'^\d+\.\d+\s+', text):
            return 2
        elif re.match(r'^\d+\.\d+\.\d+\s+', text):
            return 3
            
        # Roman numerals
        if re.match(r'^[IVX]+\.\s+', text):
            return 2
            
        # Subsections
        if re.match(r'^\([a-z]\)\s+', text):
            return 3
            
        # ALL CAPS likely main heading
        if text.isupper():
            return 1
            
        return 2  # Default
    
    def create_sections_from_template(
        self,
        db: Session,
        template: DocumentTemplate,
        sections_data: List[Dict[str, Any]],
        firm: Firm,
        user: User,
        category_mapping: Optional[Dict[str, int]] = None
    ) -> List[DocumentSection]:
        """
        Create document sections from extracted data.
        
        Args:
            db: Database session
            template: Source template
            sections_data: List of section data from extraction
            firm: Firm creating the sections
            user: User creating the sections
            category_mapping: Optional mapping of section names to category IDs
            
        Returns:
            List of created DocumentSection objects
        """
        created_sections = []
        
        try:
            for idx, section_data in enumerate(sections_data):
                # Determine category
                category_id = None
                if category_mapping and section_data['name'] in category_mapping:
                    category_id = category_mapping[section_data['name']]
                else:
                    # Try to auto-match category
                    category = self._find_matching_category(db, section_data['name'], firm.id)
                    if category:
                        category_id = category.id
                
                # Create section
                section = DocumentSection(
                    name=section_data['name'],
                    description=f"Extracted from {template.name}",
                    category_id=category_id,
                    content=section_data['content'],
                    format_metadata=section_data.get('format_metadata', {}),
                    variables_used=section_data.get('variables_used', []),
                    firm_id=firm.id,
                    is_active=True,
                    created_by=user.id,
                    updated_by=user.id,
                    tags=[template.template_type, f"level-{section_data.get('level', 1)}"]
                )
                
                db.add(section)
                db.flush()  # Get ID
                
                # Create template-section link
                template_section = TemplateSection(
                    template_id=template.id,
                    section_id=section.id,
                    order_index=idx,
                    is_default=True,
                    is_required=self._is_required_section(section_data['name'])
                )
                db.add(template_section)
                
                created_sections.append(section)
            
            # Mark template as modular
            template.is_modular = True
            
            db.commit()
            return created_sections
            
        except Exception as e:
            db.rollback()
            logger.error(f"Error creating sections: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to create sections: {str(e)}"
            )
    
    def get_sections_for_template(
        self,
        db: Session,
        template_id: int,
        firm: Firm
    ) -> List[Dict[str, Any]]:
        """Get all sections associated with a template."""
        template_sections = db.query(TemplateSection).filter(
            TemplateSection.template_id == template_id
        ).order_by(TemplateSection.order_index).all()
        
        result = []
        for ts in template_sections:
            section = ts.section
            result.append({
                'id': section.id,
                'name': ts.custom_title or section.name,
                'description': section.description,
                'category': section.category.name if section.category else None,
                'order_index': ts.order_index,
                'is_default': ts.is_default,
                'is_required': ts.is_required,
                'variables_used': section.variables_used,
                'content_preview': section.content[:200] + '...' if len(section.content) > 200 else section.content
            })
        
        return result
    
    def update_section(
        self,
        db: Session,
        section_id: int,
        updates: Dict[str, Any],
        user: User
    ) -> DocumentSection:
        """Update a document section with version tracking."""
        section = db.query(DocumentSection).filter(
            DocumentSection.id == section_id,
            DocumentSection.firm_id == user.firm_id
        ).first()
        
        if not section:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Section not found"
            )
        
        if section.is_locked and not user.is_super_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Section is locked"
            )
        
        # Create version before updating
        if 'content' in updates and updates['content'] != section.content:
            version = SectionVersion(
                section_id=section.id,
                version_number=section.version,
                content=section.content,
                format_metadata=section.format_metadata,
                variables_used=section.variables_used,
                changes_summary=updates.get('changes_summary', 'Content updated'),
                change_type='content',
                created_by=user.id
            )
            db.add(version)
            section.version += 1
        
        # Apply updates
        for key, value in updates.items():
            if hasattr(section, key) and key not in ['id', 'firm_id', 'created_at']:
                setattr(section, key, value)
        
        section.updated_by = user.id
        section.updated_at = datetime.utcnow()
        
        # Re-extract variables if content changed
        if 'content' in updates:
            section.variables_used = self._extract_variables(updates['content'])
        
        db.commit()
        return section
    
    def search_sections(
        self,
        db: Session,
        firm: Firm,
        query: Optional[str] = None,
        category_id: Optional[int] = None,
        tags: Optional[List[str]] = None,
        template_type: Optional[str] = None
    ) -> List[DocumentSection]:
        """Search for sections with various filters."""
        filters = [
            or_(
                DocumentSection.firm_id == firm.id,
                DocumentSection.firm_id.is_(None)  # System sections
            ),
            DocumentSection.is_active == True
        ]
        
        if query:
            filters.append(
                or_(
                    DocumentSection.name.ilike(f"%{query}%"),
                    DocumentSection.content.ilike(f"%{query}%"),
                    DocumentSection.description.ilike(f"%{query}%")
                )
            )
        
        if category_id:
            filters.append(DocumentSection.category_id == category_id)
        
        if tags:
            for tag in tags:
                filters.append(DocumentSection.tags.contains([tag]))
        
        if template_type:
            filters.append(DocumentSection.tags.contains([template_type]))
        
        return db.query(DocumentSection).filter(*filters).all()
    
    # Helper methods
    
    def _is_section_header(self, para: Paragraph) -> bool:
        """Check if a paragraph is likely a section header."""
        # Check for bold text
        if any(run.bold for run in para.runs):
            # Check if it's relatively short (likely a header)
            if len(para.text.strip()) < 100:
                # Check if it's not in the middle of a sentence
                text = para.text.strip()
                if text and not text.endswith(','):
                    return True
        return False
    
    def _get_heading_level(self, para: Paragraph) -> int:
        """Get the heading level from paragraph style."""
        style_name = para.style.name
        if style_name.startswith('Heading'):
            try:
                return int(style_name.split()[-1])
            except:
                return 1
        elif self._is_section_header(para):
            return 2  # Bold text headers are treated as level 2
        return 3  # Default level
    
    def _get_font_size(self, para: Paragraph) -> Optional[int]:
        """Get font size from paragraph."""
        for run in para.runs:
            if run.font.size:
                return run.font.size.pt
        return None
    
    def _paragraph_to_html(self, para: Paragraph) -> str:
        """Convert paragraph to HTML preserving formatting."""
        html = '<p>'
        for run in para.runs:
            text = run.text
            if run.bold:
                text = f'<strong>{text}</strong>'
            if run.italic:
                text = f'<em>{text}</em>'
            if run.underline:
                text = f'<u>{text}</u>'
            html += text
        html += '</p>'
        return html
    
    def _table_to_html(self, table: Table) -> str:
        """Convert table to HTML."""
        html = '<table class="table">'
        for row in table.rows:
            html += '<tr>'
            for cell in row.cells:
                html += f'<td>{cell.text}</td>'
            html += '</tr>'
        html += '</table>'
        return html
    
    def _extract_variables(self, text: str) -> List[str]:
        """Extract variable placeholders from text."""
        # Match {{ variable_name }} pattern
        pattern = r'\{\{\s*([a-zA-Z_][a-zA-Z0-9_\.\[\]]*)\s*\}\}'
        matches = re.findall(pattern, text)
        return list(set(matches))  # Remove duplicates
    
    def _find_matching_category(self, db: Session, section_name: str, firm_id: int) -> Optional[SectionCategory]:
        """Try to find a matching category for a section name."""
        # Common mappings
        category_mappings = {
            'executive summary': 'Summary',
            'introduction': 'Introduction',
            'recommendation': 'Recommendations',
            'risk': 'Risk Assessment',
            'disclaimer': 'Disclaimers',
            'disclosure': 'Disclaimers',
            'appendix': 'Appendices',
            'conclusion': 'Conclusion'
        }
        
        section_lower = section_name.lower()
        
        # Check mappings
        for pattern, category_name in category_mappings.items():
            if pattern in section_lower:
                category = db.query(SectionCategory).filter(
                    or_(
                        and_(
                            SectionCategory.firm_id == firm_id,
                            SectionCategory.name.ilike(f"%{category_name}%")
                        ),
                        and_(
                            SectionCategory.is_system_category == True,
                            SectionCategory.name.ilike(f"%{category_name}%")
                        )
                    )
                ).first()
                if category:
                    return category
        
        return None
    
    def _is_required_section(self, section_name: str) -> bool:
        """Check if a section should be marked as required."""
        required_patterns = [
            'disclaimer',
            'disclosure',
            'warning',
            'compliance',
            'regulatory'
        ]
        
        section_lower = section_name.lower()
        return any(pattern in section_lower for pattern in required_patterns)


# Create singleton instance
document_section_service = DocumentSectionService()