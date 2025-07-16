"""add_client_portfolios_and_investment_planning

Revision ID: ea8e9e44b54e
Revises: 56d85bf6fd46
Create Date: 2025-07-15 21:45:10.164231

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ea8e9e44b54e'
down_revision: Union[str, None] = '56d85bf6fd46'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create client_portfolios table
    op.create_table('client_portfolios',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('portfolio_type', sa.Enum('CURRENT', 'ADVISED', name='portfoliotypeenum'), nullable=False),
        sa.Column('model_portfolio_id', sa.Integer(), nullable=True),
        sa.Column('total_value', sa.Float(), default=0),
        sa.Column('available_cash', sa.Float(), default=0),
        sa.Column('cash_in', sa.Float(), default=0),
        sa.Column('cash_out', sa.Float(), default=0),
        sa.Column('fees', sa.Float(), default=0),
        sa.Column('status', sa.Enum('DRAFT', 'PROPOSED', 'APPROVED', 'ACTIVE', 'CLOSED', name='portfoliostatusenum'), default='DRAFT'),
        sa.Column('portfolio_date', sa.DateTime(), nullable=True),
        sa.Column('investment_timeframe', sa.Integer(), nullable=True),
        sa.Column('target_amount', sa.Float(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('adviser_notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.ForeignKeyConstraint(['model_portfolio_id'], ['model_portfolios.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_client_portfolios_client_id'), 'client_portfolios', ['client_id'], unique=False)
    op.create_index(op.f('ix_client_portfolios_firm_id'), 'client_portfolios', ['firm_id'], unique=False)

    # Create client_investment_holdings table
    op.create_table('client_investment_holdings',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_portfolio_id', sa.Integer(), nullable=False),
        sa.Column('approved_investment_id', sa.Integer(), nullable=False),
        sa.Column('units_held', sa.Float(), nullable=True),
        sa.Column('current_value', sa.Float(), nullable=False),
        sa.Column('target_value', sa.Float(), nullable=True),
        sa.Column('purchase_price', sa.Float(), nullable=True),
        sa.Column('purchase_date', sa.DateTime(), nullable=True),
        sa.Column('hold_outside_advised', sa.Boolean(), default=False),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['approved_investment_id'], ['approved_investments.id'], ),
        sa.ForeignKeyConstraint(['client_portfolio_id'], ['client_portfolios.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_client_investment_holdings_client_portfolio_id'), 'client_investment_holdings', ['client_portfolio_id'], unique=False)
    op.create_index(op.f('ix_client_investment_holdings_firm_id'), 'client_investment_holdings', ['firm_id'], unique=False)

    # Create investment_planning_sessions table
    op.create_table('investment_planning_sessions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=False),
        sa.Column('adviser_id', sa.Integer(), nullable=False),
        sa.Column('current_portfolio_id', sa.Integer(), nullable=True),
        sa.Column('advised_portfolio_id', sa.Integer(), nullable=True),
        sa.Column('session_date', sa.DateTime(), nullable=False),
        sa.Column('session_name', sa.String(200), nullable=True),
        sa.Column('total_current_value', sa.Float(), default=0),
        sa.Column('total_advised_value', sa.Float(), default=0),
        sa.Column('total_cash_available', sa.Float(), default=0),
        sa.Column('status', sa.Enum('DRAFT', 'PROPOSED', 'APPROVED', 'ACTIVE', 'CLOSED', name='portfoliostatusenum'), default='DRAFT'),
        sa.Column('session_notes', sa.Text(), nullable=True),
        sa.Column('recommendation_rationale', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['adviser_id'], ['users.id'], ),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['current_portfolio_id'], ['client_portfolios.id'], ),
        sa.ForeignKeyConstraint(['advised_portfolio_id'], ['client_portfolios.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_investment_planning_sessions_client_id'), 'investment_planning_sessions', ['client_id'], unique=False)
    op.create_index(op.f('ix_investment_planning_sessions_firm_id'), 'investment_planning_sessions', ['firm_id'], unique=False)

    # Create client_portfolio_recommendations table
    op.create_table('client_portfolio_recommendations',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=False),
        sa.Column('model_portfolio_id', sa.Integer(), nullable=False),
        sa.Column('recommended_by_user_id', sa.Integer(), nullable=False),
        sa.Column('planning_session_id', sa.Integer(), nullable=True),
        sa.Column('recommendation_date', sa.DateTime(), nullable=False),
        sa.Column('rationale', sa.Text(), nullable=True),
        sa.Column('expected_return', sa.Float(), nullable=True),
        sa.Column('risk_assessment', sa.Text(), nullable=True),
        sa.Column('status', sa.Enum('DRAFT', 'PROPOSED', 'APPROVED', 'ACTIVE', 'CLOSED', name='portfoliostatusenum'), default='PROPOSED'),
        sa.Column('client_response_date', sa.DateTime(), nullable=True),
        sa.Column('client_feedback', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.ForeignKeyConstraint(['model_portfolio_id'], ['model_portfolios.id'], ),
        sa.ForeignKeyConstraint(['planning_session_id'], ['investment_planning_sessions.id'], ),
        sa.ForeignKeyConstraint(['recommended_by_user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_client_portfolio_recommendations_client_id'), 'client_portfolio_recommendations', ['client_id'], unique=False)
    op.create_index(op.f('ix_client_portfolio_recommendations_firm_id'), 'client_portfolio_recommendations', ['firm_id'], unique=False)


def downgrade() -> None:
    # Drop tables in reverse order due to foreign key constraints
    op.drop_table('client_portfolio_recommendations')
    op.drop_table('investment_planning_sessions')
    op.drop_table('client_investment_holdings')
    op.drop_table('client_portfolios')
    
    # Drop the enums
    op.execute("DROP TYPE IF EXISTS portfoliotypeenum")
    op.execute("DROP TYPE IF EXISTS portfoliostatusenum")