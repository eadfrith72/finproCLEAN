"""add_portfolio_investment_selections

Revision ID: 56d85bf6fd46
Revises: 001_initial_schema
Create Date: 2025-07-15 11:39:52.125770

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '56d85bf6fd46'
down_revision: Union[str, None] = '001_initial_schema'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create portfolio_investment_selections table
    op.create_table('portfolio_investment_selections',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('model_portfolio_id', sa.Integer(), nullable=False),
        sa.Column('approved_investment_id', sa.Integer(), nullable=False),
        sa.Column('asset_class_id', sa.Integer(), nullable=False),
        sa.Column('allocation_percentage', sa.Float(), nullable=False),
        sa.Column('override_expected_return', sa.Float(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['approved_investment_id'], ['approved_investments.id'], ),
        sa.ForeignKeyConstraint(['asset_class_id'], ['asset_classes.id'], ),
        sa.ForeignKeyConstraint(['model_portfolio_id'], ['model_portfolios.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_portfolio_investment_selections_asset_class_id'), 'portfolio_investment_selections', ['asset_class_id'], unique=False)
    op.create_index(op.f('ix_portfolio_investment_selections_model_portfolio_id'), 'portfolio_investment_selections', ['model_portfolio_id'], unique=False)


def downgrade() -> None:
    # Drop portfolio_investment_selections table
    op.drop_index(op.f('ix_portfolio_investment_selections_model_portfolio_id'), table_name='portfolio_investment_selections')
    op.drop_index(op.f('ix_portfolio_investment_selections_asset_class_id'), table_name='portfolio_investment_selections')
    op.drop_table('portfolio_investment_selections')