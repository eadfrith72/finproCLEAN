"""add_expense_groups_and_templates

Revision ID: f188acf47054
Revises: b1f2253ceec3
Create Date: 2025-07-16 04:42:18.723046

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f188acf47054'
down_revision: Union[str, None] = 'b1f2253ceec3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create expense_groups table
    op.create_table(
        'expense_groups',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=True, index=True),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('display_order', sa.Integer(), default=0),
        sa.Column('icon', sa.String(10), nullable=True),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
    )
    
    # Create expense_templates table
    op.create_table(
        'expense_templates',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=True, index=True),
        sa.Column('expense_group_id', sa.Integer(), sa.ForeignKey('expense_groups.id'), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('description', sa.String(255), nullable=True),
        sa.Column('suggested_frequency', sa.String(20), default='MONTHLY'),
        sa.Column('suggested_amount', sa.Float(), default=0.0),
        sa.Column('display_order', sa.Integer(), default=0),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
    )
    
    # Add new columns to expense_categories table
    op.add_column('expense_categories', sa.Column('expense_group_id', sa.Integer(), sa.ForeignKey('expense_groups.id'), nullable=True))
    op.add_column('expense_categories', sa.Column('template_id', sa.Integer(), sa.ForeignKey('expense_templates.id'), nullable=True))


def downgrade() -> None:
    # Remove columns from expense_categories
    op.drop_column('expense_categories', 'template_id')
    op.drop_column('expense_categories', 'expense_group_id')
    
    # Drop tables
    op.drop_table('expense_templates')
    op.drop_table('expense_groups')