"""
Add document management tables migration.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from datetime import datetime

# revision identifiers
revision = 'add_document_management_tables'
down_revision = 'add_government_benefits_and_property_tables'
branch_labels = None
depends_on = None


def upgrade():
    # Create template_categories table
    op.create_table(
        'template_categories',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('display_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('icon', sa.String(50), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_template_categories_name'), 'template_categories', ['name'])
    
    # Create document_templates table
    op.create_table(
        'document_templates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('category_id', sa.Integer(), nullable=True),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('template_type', sa.String(50), nullable=False, server_default='custom'),
        sa.Column('file_path', sa.String(500), nullable=True),
        sa.Column('thumbnail_path', sa.String(500), nullable=True),
        sa.Column('format', sa.String(10), nullable=False, server_default='docx'),
        sa.Column('variables_schema', sa.JSON(), nullable=True),
        sa.Column('required_sections', sa.JSON(), nullable=True),
        sa.Column('compliance_rules', sa.JSON(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('is_firm_default', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_system_template', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('version', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('parent_template_id', sa.Integer(), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=True),
        sa.Column('updated_by', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.ForeignKeyConstraint(['category_id'], ['template_categories.id']),
        sa.ForeignKeyConstraint(['created_by'], ['users.id']),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id']),
        sa.ForeignKeyConstraint(['parent_template_id'], ['document_templates.id']),
        sa.ForeignKeyConstraint(['updated_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_templates_firm_id'), 'document_templates', ['firm_id'])
    op.create_index(op.f('ix_document_templates_name'), 'document_templates', ['name'])
    op.create_index(op.f('ix_document_templates_template_type'), 'document_templates', ['template_type'])
    
    # Create documents table
    op.create_table(
        'documents',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=False),
        sa.Column('template_id', sa.Integer(), nullable=True),
        sa.Column('title', sa.String(500), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('document_type', sa.String(50), nullable=False),
        sa.Column('status', sa.String(50), nullable=False, server_default='draft'),
        sa.Column('file_path', sa.String(500), nullable=True),
        sa.Column('file_size', sa.Integer(), nullable=True),
        sa.Column('format', sa.String(10), nullable=False, server_default='docx'),
        sa.Column('generated_data', sa.JSON(), nullable=True),
        sa.Column('custom_content', sa.JSON(), nullable=True),
        sa.Column('adviser_id', sa.Integer(), nullable=False),
        sa.Column('reviewed_by', sa.Integer(), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(), nullable=True),
        sa.Column('approved_by', sa.Integer(), nullable=True),
        sa.Column('approved_at', sa.DateTime(), nullable=True),
        sa.Column('sent_at', sa.DateTime(), nullable=True),
        sa.Column('signed_at', sa.DateTime(), nullable=True),
        sa.Column('current_version', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('is_latest', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('compliance_checked', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('compliance_issues', sa.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.ForeignKeyConstraint(['adviser_id'], ['users.id']),
        sa.ForeignKeyConstraint(['approved_by'], ['users.id']),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id']),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id']),
        sa.ForeignKeyConstraint(['reviewed_by'], ['users.id']),
        sa.ForeignKeyConstraint(['template_id'], ['document_templates.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_documents_client_id'), 'documents', ['client_id'])
    op.create_index(op.f('ix_documents_document_type'), 'documents', ['document_type'])
    op.create_index(op.f('ix_documents_firm_id'), 'documents', ['firm_id'])
    op.create_index(op.f('ix_documents_status'), 'documents', ['status'])
    
    # Create document_versions table
    op.create_table(
        'document_versions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('document_id', sa.Integer(), nullable=False),
        sa.Column('version_number', sa.Integer(), nullable=False),
        sa.Column('file_path', sa.String(500), nullable=True),
        sa.Column('file_size', sa.Integer(), nullable=True),
        sa.Column('content_hash', sa.String(64), nullable=True),
        sa.Column('changes_summary', sa.Text(), nullable=True),
        sa.Column('changed_sections', sa.JSON(), nullable=True),
        sa.Column('diff_from_previous', sa.JSON(), nullable=True),
        sa.Column('generated_data', sa.JSON(), nullable=True),
        sa.Column('custom_content', sa.JSON(), nullable=True),
        sa.Column('template_id', sa.Integer(), nullable=True),
        sa.Column('template_version', sa.Integer(), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=False),
        sa.Column('comment', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.ForeignKeyConstraint(['created_by'], ['users.id']),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id']),
        sa.ForeignKeyConstraint(['template_id'], ['document_templates.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_versions_document_id'), 'document_versions', ['document_id'])
    op.create_index('ix_document_versions_document_id_version', 'document_versions', ['document_id', 'version_number'], unique=True)
    
    # Create document_variables table
    op.create_table(
        'document_variables',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('category', sa.String(50), nullable=False),
        sa.Column('path', sa.String(200), nullable=False, unique=True),
        sa.Column('display_name', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('data_type', sa.String(50), nullable=True),
        sa.Column('format_template', sa.String(100), nullable=True),
        sa.Column('default_value', sa.String(500), nullable=True),
        sa.Column('example_value', sa.String(500), nullable=True),
        sa.Column('is_array', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_computed', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('computation_formula', sa.Text(), nullable=True),
        sa.Column('required_models', sa.JSON(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('tags', sa.JSON(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_variables_category'), 'document_variables', ['category'])
    op.create_index(op.f('ix_document_variables_path'), 'document_variables', ['path'])
    
    # Create document_signatures table
    op.create_table(
        'document_signatures',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('document_id', sa.Integer(), nullable=False),
        sa.Column('signer_type', sa.String(50), nullable=False),
        sa.Column('signer_name', sa.String(200), nullable=False),
        sa.Column('signer_email', sa.String(200), nullable=True),
        sa.Column('signature_data', sa.Text(), nullable=True),
        sa.Column('signed_at', sa.DateTime(), nullable=False),
        sa.Column('ip_address', sa.String(45), nullable=True),
        sa.Column('user_agent', sa.String(500), nullable=True),
        sa.Column('verification_token', sa.String(64), nullable=True),
        sa.Column('is_verified', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id']),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_signatures_document_id'), 'document_signatures', ['document_id'])
    
    # Insert default template categories
    op.execute("""
        INSERT INTO template_categories (name, description, display_order, icon) VALUES
        ('Advice Documents', 'Statements of advice and records of advice', 1, 'document'),
        ('Reviews', 'Investment and insurance review documents', 2, 'chart'),
        ('Planning Documents', 'Retirement and estate planning documents', 3, 'calendar'),
        ('Client Agreements', 'Service agreements and authorizations', 4, 'contract'),
        ('Compliance', 'Disclosure statements and compliance documents', 5, 'shield'),
        ('Letters & Communications', 'Client letters and general communications', 6, 'envelope'),
        ('Custom', 'Custom firm templates', 7, 'folder');
    """)


def downgrade():
    # Drop tables in reverse order
    op.drop_index(op.f('ix_document_signatures_document_id'), table_name='document_signatures')
    op.drop_table('document_signatures')
    
    op.drop_index(op.f('ix_document_variables_path'), table_name='document_variables')
    op.drop_index(op.f('ix_document_variables_category'), table_name='document_variables')
    op.drop_table('document_variables')
    
    op.drop_index('ix_document_versions_document_id_version', table_name='document_versions')
    op.drop_index(op.f('ix_document_versions_document_id'), table_name='document_versions')
    op.drop_table('document_versions')
    
    op.drop_index(op.f('ix_documents_status'), table_name='documents')
    op.drop_index(op.f('ix_documents_firm_id'), table_name='documents')
    op.drop_index(op.f('ix_documents_document_type'), table_name='documents')
    op.drop_index(op.f('ix_documents_client_id'), table_name='documents')
    op.drop_table('documents')
    
    op.drop_index(op.f('ix_document_templates_template_type'), table_name='document_templates')
    op.drop_index(op.f('ix_document_templates_name'), table_name='document_templates')
    op.drop_index(op.f('ix_document_templates_firm_id'), table_name='document_templates')
    op.drop_table('document_templates')
    
    op.drop_index(op.f('ix_template_categories_name'), table_name='template_categories')
    op.drop_table('template_categories')