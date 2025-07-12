"""add missing firm settings columns only

Revision ID: 7f86a9b99208
Revises: 92b2e319a870
Create Date: 2025-07-12 02:11:35.052687

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '7f86a9b99208'
down_revision: Union[str, None] = '92b2e319a870'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add missing columns to firm_settings table
    op.add_column('firm_settings', sa.Column('default_currency', sa.String(3), server_default='NZD'))
    op.add_column('firm_settings', sa.Column('default_timezone', sa.String(50), server_default='Pacific/Auckland'))
    op.add_column('firm_settings', sa.Column('date_format', sa.String(20), server_default='DD/MM/YYYY'))
    op.add_column('firm_settings', sa.Column('number_format', sa.String(20), server_default='1,234.56'))
    op.add_column('firm_settings', sa.Column('business_hours_start', sa.Time(), server_default='09:00:00'))
    op.add_column('firm_settings', sa.Column('business_hours_end', sa.Time(), server_default='17:00:00'))
    op.add_column('firm_settings', sa.Column('business_days', sa.String(50), server_default='Mon-Fri'))
    op.add_column('firm_settings', sa.Column('default_kiwisaver_fees', sa.Float(), server_default='1.0'))
    op.add_column('firm_settings', sa.Column('default_discount_rate', sa.Float(), server_default='5.0'))
    op.add_column('firm_settings', sa.Column('conservative_return_rate', sa.Float(), server_default='3.0'))
    op.add_column('firm_settings', sa.Column('balanced_return_rate', sa.Float(), server_default='5.0'))
    op.add_column('firm_settings', sa.Column('growth_return_rate', sa.Float(), server_default='7.0'))
    op.add_column('firm_settings', sa.Column('client_review_frequency_months', sa.Integer(), server_default='12'))
    op.add_column('firm_settings', sa.Column('document_retention_years', sa.Integer(), server_default='7'))
    op.add_column('firm_settings', sa.Column('sms_notifications_enabled', sa.Boolean(), server_default='false'))
    op.add_column('firm_settings', sa.Column('client_portal_notifications', sa.Boolean(), server_default='true'))
    op.add_column('firm_settings', sa.Column('fact_find_required', sa.Boolean(), server_default='true'))
    op.add_column('firm_settings', sa.Column('risk_profile_required', sa.Boolean(), server_default='true'))
    op.add_column('firm_settings', sa.Column('soa_required', sa.Boolean(), server_default='true'))
    op.add_column('firm_settings', sa.Column('annual_review_required', sa.Boolean(), server_default='true'))


def downgrade() -> None:
    # Remove added columns
    op.drop_column('firm_settings', 'annual_review_required')
    op.drop_column('firm_settings', 'soa_required')
    op.drop_column('firm_settings', 'risk_profile_required')
    op.drop_column('firm_settings', 'fact_find_required')
    op.drop_column('firm_settings', 'client_portal_notifications')
    op.drop_column('firm_settings', 'sms_notifications_enabled')
    op.drop_column('firm_settings', 'document_retention_years')
    op.drop_column('firm_settings', 'client_review_frequency_months')
    op.drop_column('firm_settings', 'growth_return_rate')
    op.drop_column('firm_settings', 'balanced_return_rate')
    op.drop_column('firm_settings', 'conservative_return_rate')
    op.drop_column('firm_settings', 'default_discount_rate')
    op.drop_column('firm_settings', 'default_kiwisaver_fees')
    op.drop_column('firm_settings', 'business_days')
    op.drop_column('firm_settings', 'business_hours_end')
    op.drop_column('firm_settings', 'business_hours_start')
    op.drop_column('firm_settings', 'number_format')
    op.drop_column('firm_settings', 'date_format')
    op.drop_column('firm_settings', 'default_timezone')
    op.drop_column('firm_settings', 'default_currency')