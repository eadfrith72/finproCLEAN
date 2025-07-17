"""Remove annual_income from family_members table

Revision ID: remove_annual_income
Revises: enhance_income_fields
Create Date: 2024-01-16 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'remove_annual_income'
down_revision = 'enhance_income_fields'
branch_labels = None
depends_on = None


def upgrade():
    # Drop the annual_income column from family_members table
    op.drop_column('family_members', 'annual_income')


def downgrade():
    # Add the column back if needed
    op.add_column('family_members', sa.Column('annual_income', sa.Integer(), nullable=True, server_default='0'))