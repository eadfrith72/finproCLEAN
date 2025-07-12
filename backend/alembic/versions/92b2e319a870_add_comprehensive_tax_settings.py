"""add comprehensive tax settings

Revision ID: 92b2e319a870
Revises: 001_firm_assumptions
Create Date: 2025-07-11 21:39:05.763490

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '92b2e319a870'
down_revision: Union[str, None] = '001_firm_assumptions'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create firm_tax_settings table
    op.create_table('firm_tax_settings',
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('gst_rate', sa.Float(), nullable=True),
        sa.Column('gst_on_percentage_of_fee', sa.Float(), nullable=True),
        sa.Column('student_loan_threshold', sa.Float(), nullable=True),
        sa.Column('student_loan_repayment_rate', sa.Float(), nullable=True),
        sa.Column('trust_tax_rate', sa.Float(), nullable=True),
        sa.Column('minor_beneficiary_tax_rate', sa.Float(), nullable=True),
        sa.Column('esct_rates', sa.JSON(), nullable=True),
        sa.Column('fif_tax_rate', sa.Float(), nullable=True),
        sa.Column('withholding_tax_rate', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('effective_from', sa.DateTime(), nullable=True),
        sa.Column('effective_to', sa.DateTime(), nullable=True),
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('firm_id')
    )
    op.create_index(op.f('ix_firm_tax_settings_id'), 'firm_tax_settings', ['id'], unique=False)

    # Create investment_tax_regimes table
    op.create_table('investment_tax_regimes',
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('regime_type', sa.String(length=50), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('tax_rates', sa.JSON(), nullable=True),
        sa.Column('tax_calculation_method', sa.String(length=50), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_investment_tax_regimes_id'), 'investment_tax_regimes', ['id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_investment_tax_regimes_id'), table_name='investment_tax_regimes')
    op.drop_table('investment_tax_regimes')
    op.drop_index(op.f('ix_firm_tax_settings_id'), table_name='firm_tax_settings')
    op.drop_table('firm_tax_settings')