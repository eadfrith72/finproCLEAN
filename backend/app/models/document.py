"""
Document generation and management models.
"""
from datetime import datetime
from typing import Optional, Dict, Any, List
from enum import Enum

from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, JSON, ForeignKey, Float, DECIMAL
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
import uuid

from app.models.base import BaseModel


class DocumentTemplateType(Enum):
    """Types of document templates"""
    STATEMENT_OF_ADVICE = "statement_of_advice"
    RECORD_OF_ADVICE = "record_of_advice"
    INVESTMENT_REVIEW = "investment_review"
    INSURANCE_REVIEW = "insurance_review"
    RETIREMENT_PLAN = "retirement_plan"
    KIWISAVER_ADVICE = "kiwisaver_advice"
    KIWISAVER_SOA = "kiwisaver_soa"
    ESTATE_PLAN = "estate_plan"
    TAX_PLANNING = "tax_planning"
    CLIENT_AGREEMENT = "client_agreement"
    DISCLOSURE_STATEMENT = "disclosure_statement"
    CUSTOM = "custom"


class DocumentStatus(Enum):
    """Document workflow status"""
    DRAFT = "draft"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    SENT_TO_CLIENT = "sent_to_client"
    SIGNED = "signed"
    ARCHIVED = "archived"


class DocumentFormat(Enum):
    """Supported document formats"""
    DOCX = "docx"
    PDF = "pdf"
    HTML = "html"


class TemplateCategory(BaseModel):
    """Categories for organizing document templates"""
    __tablename__ = "template_categories"
    
    name = Column(String(100), nullable=False)
    description = Column(Text)
    display_order = Column(Integer, default=0)
    icon = Column(String(50))  # Icon name for UI
    is_active = Column(Boolean, default=True)
    
    # Relationships
    templates = relationship("DocumentTemplate", back_populates="category")


class DocumentTemplate(BaseModel):
    """Document templates that can be used to generate client documents"""
    __tablename__ = "document_templates"
    
    # Basic information
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    category_id = Column(Integer, ForeignKey("template_categories.id"))
    name = Column(String(200), nullable=False)
    description = Column(Text)
    template_type = Column(String(50), nullable=False, default=DocumentTemplateType.CUSTOM.value)
    
    # Template files
    file_path = Column(String(500))  # S3 path to template file
    thumbnail_path = Column(String(500))  # S3 path to thumbnail image
    format = Column(String(10), default=DocumentFormat.DOCX.value)
    
    # Template configuration
    variables_schema = Column(JSON)  # JSON schema of available variables
    required_sections = Column(JSON)  # List of required sections
    compliance_rules = Column(JSON)  # Compliance checking rules
    
    # Settings
    is_active = Column(Boolean, default=True)
    is_firm_default = Column(Boolean, default=False)
    is_system_template = Column(Boolean, default=False)  # Built-in templates
    is_modular = Column(Boolean, default=False)  # Uses section-based composition
    
    # Version control
    version = Column(Integer, default=1)
    parent_template_id = Column(Integer, ForeignKey("document_templates.id"))
    
    # Audit fields
    created_by = Column(Integer, ForeignKey("users.id"))
    updated_by = Column(Integer, ForeignKey("users.id"))
    
    # Relationships
    firm = relationship("Firm", back_populates="document_templates")
    category = relationship("TemplateCategory", back_populates="templates")
    parent_template = relationship("DocumentTemplate", remote_side="DocumentTemplate.id")
    documents = relationship("Document", back_populates="template")
    creator = relationship("User", foreign_keys=[created_by])
    updater = relationship("User", foreign_keys=[updated_by])
    template_sections = relationship("TemplateSection", back_populates="template", order_by="TemplateSection.order_index")


class Document(BaseModel):
    """Generated documents for clients"""
    __tablename__ = "documents"
    
    # Basic information
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    template_id = Column(Integer, ForeignKey("document_templates.id"))
    
    # Document details
    title = Column(String(500), nullable=False)
    description = Column(Text)
    document_type = Column(String(50), nullable=False)
    status = Column(String(50), default=DocumentStatus.DRAFT.value)
    
    # Files
    file_path = Column(String(500))  # S3 path to generated document
    file_size = Column(Integer)  # File size in bytes
    format = Column(String(10), default=DocumentFormat.DOCX.value)
    
    # Metadata
    generated_data = Column(JSON)  # Data used to generate the document
    custom_content = Column(JSON)  # User-edited content sections
    
    # Workflow
    adviser_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reviewed_by = Column(Integer, ForeignKey("users.id"))
    reviewed_at = Column(DateTime)
    approved_by = Column(Integer, ForeignKey("users.id"))
    approved_at = Column(DateTime)
    sent_at = Column(DateTime)
    signed_at = Column(DateTime)
    
    # Version tracking
    current_version = Column(Integer, default=1)
    is_latest = Column(Boolean, default=True)
    
    # Compliance
    compliance_checked = Column(Boolean, default=False)
    compliance_issues = Column(JSON)
    
    # Relationships
    firm = relationship("Firm")
    client = relationship("Client", back_populates="documents")
    template = relationship("DocumentTemplate", back_populates="documents")
    adviser = relationship("User", foreign_keys=[adviser_id], back_populates="documents_created")
    reviewer = relationship("User", foreign_keys=[reviewed_by])
    approver = relationship("User", foreign_keys=[approved_by])
    versions = relationship("DocumentVersion", back_populates="document", order_by="desc(DocumentVersion.version_number)")


class DocumentVersion(BaseModel):
    """Version history for documents"""
    __tablename__ = "document_versions"
    
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    version_number = Column(Integer, nullable=False)
    
    # Version content
    file_path = Column(String(500))  # S3 path to this version
    file_size = Column(Integer)
    content_hash = Column(String(64))  # SHA-256 hash for integrity
    
    # Changes
    changes_summary = Column(Text)
    changed_sections = Column(JSON)  # List of sections that changed
    diff_from_previous = Column(JSON)  # Structured diff data
    
    # Metadata
    generated_data = Column(JSON)  # Data snapshot at time of generation
    custom_content = Column(JSON)  # Custom content at this version
    
    # Template tracking
    template_id = Column(Integer, ForeignKey("document_templates.id"))
    template_version = Column(Integer)
    
    # Audit
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    comment = Column(Text)  # Version comment from user
    
    # Relationships
    document = relationship("Document", back_populates="versions")
    template = relationship("DocumentTemplate")
    creator = relationship("User")
    
    @property
    def is_latest(self):
        """Check if this is the latest version"""
        return self.version_number == self.document.current_version


class DocumentVariable(BaseModel):
    """Catalog of available variables for document templates"""
    __tablename__ = "document_variables"
    
    # Variable identification
    category = Column(String(50), nullable=False)  # client, portfolio, firm, etc.
    path = Column(String(200), nullable=False, unique=True)  # e.g., "client.personal_details.full_name"
    display_name = Column(String(200), nullable=False)
    description = Column(Text)
    
    # Variable configuration
    data_type = Column(String(50))  # text, number, currency, date, boolean
    format_template = Column(String(100))  # Format string for display
    default_value = Column(String(500))
    
    # Usage
    example_value = Column(String(500))
    is_array = Column(Boolean, default=False)
    is_computed = Column(Boolean, default=False)  # Calculated field
    computation_formula = Column(Text)  # If computed, how to calculate
    
    # Availability
    is_active = Column(Boolean, default=True)
    required_models = Column(JSON)  # List of models that must have data
    
    # Search and filtering
    tags = Column(JSON)  # Tags for easier discovery
    
    # Relationships
    firm_id = Column(Integer, ForeignKey("firms.id"))  # Null for system variables
    firm = relationship("Firm")


class DocumentSignature(BaseModel):
    """Digital signatures for documents"""
    __tablename__ = "document_signatures"
    
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    signer_type = Column(String(50), nullable=False)  # client, adviser, witness
    signer_name = Column(String(200), nullable=False)
    signer_email = Column(String(200))
    
    # Signature data
    signature_data = Column(Text)  # Base64 encoded signature image
    signed_at = Column(DateTime, nullable=False)
    ip_address = Column(String(45))
    user_agent = Column(String(500))
    
    # Verification
    verification_token = Column(String(64))
    is_verified = Column(Boolean, default=True)
    
    # Relationships
    document = relationship("Document")
    user_id = Column(Integer, ForeignKey("users.id"))
    user = relationship("User")


class SectionCategory(BaseModel):
    """Categories for organizing document sections"""
    __tablename__ = "section_categories"
    
    name = Column(String(100), nullable=False)
    description = Column(Text)
    icon = Column(String(50))  # Icon identifier for UI
    typical_position = Column(Integer)  # Suggested order in documents
    is_active = Column(Boolean, default=True)
    
    # Multi-tenancy
    firm_id = Column(Integer, ForeignKey("firms.id"))
    is_system_category = Column(Boolean, default=False)  # Available to all firms
    
    # Relationships
    firm = relationship("Firm")
    sections = relationship("DocumentSection", back_populates="category")


class DocumentSection(BaseModel):
    """Individual sections/snippets of documents"""
    __tablename__ = "document_sections"
    
    # Basic information
    name = Column(String(200), nullable=False)
    description = Column(Text)
    category_id = Column(Integer, ForeignKey("section_categories.id"))
    
    # Content
    content = Column(Text, nullable=False)  # The actual section content with variables
    format_metadata = Column(JSON)  # Formatting info (styles, fonts, etc.)
    variables_used = Column(JSON)  # List of variables used in this section
    
    # Configuration
    is_required = Column(Boolean, default=False)  # Must be included in certain document types
    min_length = Column(Integer)  # Minimum character length if editable
    max_length = Column(Integer)  # Maximum character length if editable
    
    # Multi-tenancy and permissions
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False)
    is_locked = Column(Boolean, default=False)  # Prevent editing
    is_active = Column(Boolean, default=True)
    
    # Versioning
    version = Column(Integer, default=1)
    parent_section_id = Column(Integer, ForeignKey("document_sections.id"))
    
    # Metadata
    tags = Column(JSON)  # For search and filtering
    usage_count = Column(Integer, default=0)  # Track popularity
    
    # Relationships
    firm = relationship("Firm")
    category = relationship("SectionCategory", back_populates="sections")
    created_by = Column(Integer, ForeignKey("users.id"))
    updated_by = Column(Integer, ForeignKey("users.id"))
    creator = relationship("User", foreign_keys=[created_by])
    updater = relationship("User", foreign_keys=[updated_by])
    parent_section = relationship("DocumentSection", remote_side="DocumentSection.id")
    versions = relationship("SectionVersion", back_populates="section")
    template_sections = relationship("TemplateSection", back_populates="section")


class TemplateSection(BaseModel):
    """Links sections to templates with ordering and configuration"""
    __tablename__ = "template_sections"
    
    template_id = Column(Integer, ForeignKey("document_templates.id"), nullable=False)
    section_id = Column(Integer, ForeignKey("document_sections.id"), nullable=False)
    
    # Ordering and display
    order_index = Column(Integer, nullable=False)  # Position in the document
    is_default = Column(Boolean, default=True)  # Selected by default
    is_required = Column(Boolean, default=False)  # Cannot be removed
    
    # Section-specific overrides
    custom_title = Column(String(200))  # Override section name for this template
    custom_variables = Column(JSON)  # Override default variable values
    
    # Conditional inclusion
    condition_formula = Column(Text)  # e.g., "client.age > 65"
    condition_description = Column(String(500))  # Human-readable condition
    
    # Relationships
    template = relationship("DocumentTemplate", back_populates="template_sections")
    section = relationship("DocumentSection", back_populates="template_sections")


class SectionVersion(BaseModel):
    """Version history for document sections"""
    __tablename__ = "section_versions"
    
    section_id = Column(Integer, ForeignKey("document_sections.id"), nullable=False)
    version_number = Column(Integer, nullable=False)
    
    # Snapshot of section at this version
    content = Column(Text, nullable=False)
    format_metadata = Column(JSON)
    variables_used = Column(JSON)
    
    # Change tracking
    changes_summary = Column(Text)
    change_type = Column(String(50))  # content, format, variables
    
    # Metadata
    created_by = Column(Integer, ForeignKey("users.id"))
    
    # Relationships
    section = relationship("DocumentSection", back_populates="versions")
    creator = relationship("User")


# Add relationship to Firm model
# This would be added to the existing Firm model in firm.py:
# document_templates = relationship("DocumentTemplate", back_populates="firm")

# Add relationship to Client model
# This would be added to the existing Client model in client.py:
# documents = relationship("Document", back_populates="client")

# Add relationship to User model
# This would be added to the existing User model in user.py:
# documents_created = relationship("Document", foreign_keys="Document.adviser_id", back_populates="adviser")