"""initial_complete_schema

Revision ID: 253dc6cacd23
Revises: 
Create Date: 2025-07-14 10:09:28.998755

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '253dc6cacd23'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Check if tables already exist before creating them
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    existing_tables = inspector.get_table_names()
    
    # Only add missing columns to existing tables
    if 'clients' in existing_tables:
        columns = [col['name'] for col in inspector.get_columns('clients')]
        
        if 'firm_id' not in columns:
            op.add_column('clients', sa.Column('firm_id', sa.Integer(), nullable=False))
            op.create_foreign_key('clients_firm_id_fkey', 'clients', 'firms', ['firm_id'], ['id'])
        
        if 'created_by_user_id' not in columns:
            op.add_column('clients', sa.Column('created_by_user_id', sa.Integer(), nullable=True))
            op.create_foreign_key('clients_created_by_user_id_fkey', 'clients', 'users', ['created_by_user_id'], ['id'])
        
        if 'primary_adviser_id' not in columns:
            op.add_column('clients', sa.Column('primary_adviser_id', sa.Integer(), nullable=True))
            op.create_foreign_key('clients_primary_adviser_id_fkey', 'clients', 'users', ['primary_adviser_id'], ['id'])
    
    # Add missing columns to other tables
    if 'users' in existing_tables:
        columns = [col['name'] for col in inspector.get_columns('users')]
        
        if 'is_email_verified' not in columns:
            op.add_column('users', sa.Column('is_email_verified', sa.Boolean(), server_default='false', nullable=False))
        
        if 'email_verification_token' not in columns:
            op.add_column('users', sa.Column('email_verification_token', sa.String(255), nullable=True))
        
        if 'email_verification_sent_at' not in columns:
            op.add_column('users', sa.Column('email_verification_sent_at', sa.DateTime(), nullable=True))
        
        if 'fsp_number' not in columns:
            op.add_column('users', sa.Column('fsp_number', sa.String(50), nullable=True))
        
        if 'afsl_representative_number' not in columns:
            op.add_column('users', sa.Column('afsl_representative_number', sa.String(50), nullable=True))
    
    if 'income_streams' in existing_tables:
        columns = [col['name'] for col in inspector.get_columns('income_streams')]
        
        if 'employment_income' not in columns:
            op.add_column('income_streams', sa.Column('employment_income', sa.Numeric(12, 2), nullable=True))
    
    # Create document tables if they don't exist
    if 'template_categories' not in existing_tables:
        op.create_table('template_categories',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('firm_id', sa.Integer(), nullable=False),
            sa.Column('name', sa.String(100), nullable=False),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('icon', sa.String(50), nullable=True),
            sa.Column('display_order', sa.Integer(), server_default='0', nullable=False),
            sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
            sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index('idx_template_categories_firm_id', 'template_categories', ['firm_id'])
    
    if 'document_templates' not in existing_tables:
        op.create_table('document_templates',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('firm_id', sa.Integer(), nullable=False),
            sa.Column('category_id', sa.Integer(), nullable=True),
            sa.Column('name', sa.String(200), nullable=False),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('template_type', sa.String(50), nullable=False),
            sa.Column('file_path', sa.String(500), nullable=True),
            sa.Column('format', sa.String(10), server_default='docx', nullable=False),
            sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
            sa.Column('is_firm_default', sa.Boolean(), server_default='false', nullable=False),
            sa.Column('is_system_template', sa.Boolean(), server_default='false', nullable=False),
            sa.Column('version', sa.Integer(), server_default='1', nullable=False),
            sa.Column('created_by', sa.Integer(), nullable=False),
            sa.ForeignKeyConstraint(['category_id'], ['template_categories.id'], ),
            sa.ForeignKeyConstraint(['created_by'], ['users.id'], ),
            sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index('idx_document_templates_firm_id', 'document_templates', ['firm_id'])
    
    if 'documents' not in existing_tables:
        op.create_table('documents',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('firm_id', sa.Integer(), nullable=False),
            sa.Column('client_id', sa.Integer(), nullable=False),
            sa.Column('template_id', sa.Integer(), nullable=True),
            sa.Column('title', sa.String(200), nullable=False),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('document_type', sa.String(50), nullable=False),
            sa.Column('status', sa.String(50), server_default='draft', nullable=False),
            sa.Column('file_path', sa.String(500), nullable=True),
            sa.Column('format', sa.String(10), server_default='docx', nullable=False),
            sa.Column('file_size', sa.Integer(), nullable=True),
            sa.Column('adviser_id', sa.Integer(), nullable=False),
            sa.Column('current_version', sa.Integer(), server_default='1', nullable=False),
            sa.Column('is_latest', sa.Boolean(), server_default='true', nullable=False),
            sa.ForeignKeyConstraint(['adviser_id'], ['users.id'], ),
            sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
            sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
            sa.ForeignKeyConstraint(['template_id'], ['document_templates.id'], ),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index('idx_documents_client_id', 'documents', ['client_id'])
        op.create_index('idx_documents_firm_id', 'documents', ['firm_id'])
    
    if 'document_versions' not in existing_tables:
        op.create_table('document_versions',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('document_id', sa.Integer(), nullable=False),
            sa.Column('version_number', sa.Integer(), nullable=False),
            sa.Column('file_path', sa.String(500), nullable=True),
            sa.Column('file_size', sa.Integer(), nullable=True),
            sa.Column('custom_content', sa.JSON(), nullable=True),
            sa.Column('changes_summary', sa.Text(), nullable=True),
            sa.Column('comment', sa.Text(), nullable=True),
            sa.Column('created_by', sa.Integer(), nullable=False),
            sa.ForeignKeyConstraint(['created_by'], ['users.id'], ),
            sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('document_id', 'version_number')
        )
    
    if 'document_variables' not in existing_tables:
        op.create_table('document_variables',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('category', sa.String(50), nullable=False),
            sa.Column('path', sa.String(200), nullable=False),
            sa.Column('display_name', sa.String(200), nullable=False),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('data_type', sa.String(50), nullable=False),
            sa.Column('format_template', sa.String(200), nullable=True),
            sa.Column('default_value', sa.String(200), nullable=True),
            sa.Column('example_value', sa.String(200), nullable=True),
            sa.Column('is_array', sa.Boolean(), server_default='false', nullable=False),
            sa.Column('is_computed', sa.Boolean(), server_default='false', nullable=False),
            sa.Column('tags', sa.JSON(), nullable=True),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index('idx_document_variables_category', 'document_variables', ['category'])
        op.create_index('idx_document_variables_path', 'document_variables', ['path'], unique=True)
    
    if 'document_signatures' not in existing_tables:
        op.create_table('document_signatures',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
            sa.Column('document_id', sa.Integer(), nullable=False),
            sa.Column('signer_type', sa.String(50), nullable=False),
            sa.Column('signer_id', sa.Integer(), nullable=False),
            sa.Column('signature_data', sa.Text(), nullable=True),
            sa.Column('signed_at', sa.DateTime(), nullable=True),
            sa.Column('ip_address', sa.String(45), nullable=True),
            sa.Column('user_agent', sa.String(500), nullable=True),
            sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index('idx_document_signatures_document_id', 'document_signatures', ['document_id'])


def downgrade() -> None:
    # Drop document tables
    op.drop_table('document_signatures')
    op.drop_table('document_variables')
    op.drop_table('document_versions')
    op.drop_table('documents')
    op.drop_table('document_templates')
    op.drop_table('template_categories')
    
    # Remove columns from existing tables
    op.drop_column('clients', 'primary_adviser_id')
    op.drop_column('clients', 'created_by_user_id')
    op.drop_column('clients', 'firm_id')
    op.drop_column('users', 'afsl_representative_number')
    op.drop_column('users', 'fsp_number')
    op.drop_column('users', 'email_verification_sent_at')
    op.drop_column('users', 'email_verification_token')
    op.drop_column('users', 'is_email_verified')
    op.drop_column('income_streams', 'employment_income')