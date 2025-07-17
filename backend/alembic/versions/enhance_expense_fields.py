"""Enhance expense fields to match old FinPro functionality

Revision ID: enhance_expense_fields
Revises: add_default_expenses_to_clients
Create Date: 2024-01-16 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = 'enhance_expense_fields'
down_revision = 'add_default_expenses_to_clients'
branch_labels = None
depends_on = None


def upgrade():
    # Add new fields to expense_categories table
    op.add_column('expense_categories', sa.Column('owner_type', sa.String(20), nullable=True, server_default='household'))
    op.add_column('expense_categories', sa.Column('family_member_id', sa.Integer(), sa.ForeignKey('family_members.id'), nullable=True))
    op.add_column('expense_categories', sa.Column('is_tax_deductible', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('expense_categories', sa.Column('tax_deductible_percentage', sa.Float(), nullable=True, server_default='0'))
    op.add_column('expense_categories', sa.Column('is_essential', sa.Boolean(), nullable=True, server_default='true'))
    op.add_column('expense_categories', sa.Column('continues_in_retirement', sa.Boolean(), nullable=True, server_default='true'))
    op.add_column('expense_categories', sa.Column('retirement_percentage', sa.Float(), nullable=True, server_default='100'))
    op.add_column('expense_categories', sa.Column('growth_rate', sa.Float(), nullable=True))
    op.add_column('expense_categories', sa.Column('review_date', sa.Date(), nullable=True))
    op.add_column('expense_categories', sa.Column('provider', sa.String(200), nullable=True))
    op.add_column('expense_categories', sa.Column('account_number', sa.String(100), nullable=True))
    op.add_column('expense_categories', sa.Column('payment_method', sa.String(50), nullable=True))
    op.add_column('expense_categories', sa.Column('is_shared', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('expense_categories', sa.Column('client_percentage', sa.Float(), nullable=True, server_default='50'))
    op.add_column('expense_categories', sa.Column('spouse_percentage', sa.Float(), nullable=True, server_default='50'))
    op.add_column('expense_categories', sa.Column('category', sa.String(100), nullable=True))
    op.add_column('expense_categories', sa.Column('sub_category', sa.String(100), nullable=True))
    
    # Create index for family_member_id
    op.create_index('idx_expense_categories_family_member', 'expense_categories', ['family_member_id'])
    
    # Create enum for owner type if needed
    owner_type_enum = sa.Enum('household', 'client', 'spouse', 'family_member', name='expense_owner_type')
    owner_type_enum.create(op.get_bind(), checkfirst=True)
    
    # Create enum for payment method
    payment_method_enum = sa.Enum('cash', 'credit_card', 'debit_card', 'direct_debit', 'bank_transfer', 'other', name='payment_method_type')
    payment_method_enum.create(op.get_bind(), checkfirst=True)


def downgrade():
    # Remove the columns
    op.drop_index('idx_expense_categories_family_member', table_name='expense_categories')
    op.drop_column('expense_categories', 'sub_category')
    op.drop_column('expense_categories', 'category')
    op.drop_column('expense_categories', 'spouse_percentage')
    op.drop_column('expense_categories', 'client_percentage')
    op.drop_column('expense_categories', 'is_shared')
    op.drop_column('expense_categories', 'payment_method')
    op.drop_column('expense_categories', 'account_number')
    op.drop_column('expense_categories', 'provider')
    op.drop_column('expense_categories', 'review_date')
    op.drop_column('expense_categories', 'growth_rate')
    op.drop_column('expense_categories', 'retirement_percentage')
    op.drop_column('expense_categories', 'continues_in_retirement')
    op.drop_column('expense_categories', 'is_essential')
    op.drop_column('expense_categories', 'tax_deductible_percentage')
    op.drop_column('expense_categories', 'is_tax_deductible')
    op.drop_column('expense_categories', 'family_member_id')
    op.drop_column('expense_categories', 'owner_type')
    
    # Drop enums
    sa.Enum(name='expense_owner_type').drop(op.get_bind(), checkfirst=True)
    sa.Enum(name='payment_method_type').drop(op.get_bind(), checkfirst=True)