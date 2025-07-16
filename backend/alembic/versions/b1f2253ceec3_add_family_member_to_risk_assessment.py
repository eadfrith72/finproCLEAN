"""add_family_member_to_risk_assessment

Revision ID: b1f2253ceec3
Revises: ea8e9e44b54e
Create Date: 2025-07-16 00:48:17.875333

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b1f2253ceec3'
down_revision: Union[str, None] = 'ea8e9e44b54e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add family_member_id column to client_risk_assessments table
    op.add_column('client_risk_assessments', 
        sa.Column('family_member_id', sa.Integer(), nullable=True))
    
    # Create foreign key constraint
    op.create_foreign_key(
        'fk_client_risk_assessments_family_member_id',
        'client_risk_assessments', 
        'family_members',
        ['family_member_id'], 
        ['id']
    )
    
    # Create index for better performance
    op.create_index(
        'ix_client_risk_assessments_family_member_id',
        'client_risk_assessments',
        ['family_member_id']
    )


def downgrade() -> None:
    # Drop index
    op.drop_index('ix_client_risk_assessments_family_member_id', 'client_risk_assessments')
    
    # Drop foreign key constraint
    op.drop_constraint('fk_client_risk_assessments_family_member_id', 'client_risk_assessments', type_='foreignkey')
    
    # Drop column
    op.drop_column('client_risk_assessments', 'family_member_id')