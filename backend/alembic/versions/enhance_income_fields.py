"""Enhance income fields to match old FinPro functionality

Revision ID: enhance_income_fields
Revises: enhance_expense_fields
Create Date: 2024-01-16 11:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'enhance_income_fields'
down_revision = 'enhance_expense_fields'
branch_labels = None
depends_on = None


def upgrade():
    # Add new fields to income_streams table
    op.add_column('income_streams', sa.Column('employer', sa.String(200), nullable=True))
    op.add_column('income_streams', sa.Column('tax_rate', sa.Float(), nullable=True))
    op.add_column('income_streams', sa.Column('is_primary_income', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('income_streams', sa.Column('is_passive', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('income_streams', sa.Column('continues_in_retirement', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('income_streams', sa.Column('growth_rate', sa.Float(), nullable=True))
    op.add_column('income_streams', sa.Column('review_date', sa.Date(), nullable=True))
    op.add_column('income_streams', sa.Column('payment_method', sa.String(50), nullable=True))
    op.add_column('income_streams', sa.Column('account_details', sa.String(200), nullable=True))
    op.add_column('income_streams', sa.Column('category', sa.String(100), nullable=True))
    op.add_column('income_streams', sa.Column('sub_category', sa.String(100), nullable=True))
    op.add_column('income_streams', sa.Column('is_guaranteed', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('income_streams', sa.Column('risk_level', sa.String(20), nullable=True))
    op.add_column('income_streams', sa.Column('escalation_rate', sa.Float(), nullable=True))


def downgrade():
    # Remove the columns
    op.drop_column('income_streams', 'escalation_rate')
    op.drop_column('income_streams', 'risk_level')
    op.drop_column('income_streams', 'is_guaranteed')
    op.drop_column('income_streams', 'sub_category')
    op.drop_column('income_streams', 'category')
    op.drop_column('income_streams', 'account_details')
    op.drop_column('income_streams', 'payment_method')
    op.drop_column('income_streams', 'review_date')
    op.drop_column('income_streams', 'growth_rate')
    op.drop_column('income_streams', 'continues_in_retirement')
    op.drop_column('income_streams', 'is_passive')
    op.drop_column('income_streams', 'is_primary_income')
    op.drop_column('income_streams', 'tax_rate')
    op.drop_column('income_streams', 'employer')