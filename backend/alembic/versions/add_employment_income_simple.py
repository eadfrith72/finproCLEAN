"""add employment_income to kiwisaver_accounts simple

Revision ID: add_employment_income_simple
Revises: 7f86a9b99208
Create Date: 2025-07-12 03:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'add_employment_income_simple'
down_revision: Union[str, None] = '7f86a9b99208'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add employment_income column to kiwisaver_accounts table
    op.add_column('kiwisaver_accounts', sa.Column('employment_income', sa.Float(), nullable=True))


def downgrade() -> None:
    # Remove employment_income column
    op.drop_column('kiwisaver_accounts', 'employment_income')