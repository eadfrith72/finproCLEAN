"""
Update existing tables for multi-tenancy
Adds firm_id foreign keys to existing tables and updates constraints
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import text


def upgrade():
    """Update existing tables for multi-tenancy"""
    
    # Update clients table
    op.add_column('clients', sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=True))
    op.add_column('clients', sa.Column('created_by_user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True))
    op.add_column('clients', sa.Column('primary_adviser_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True))
    
    # Update email constraint for clients (remove unique constraint for multi-tenancy)
    op.drop_constraint('clients_email_key', 'clients', type_='unique')
    op.create_index('ix_clients_email', 'clients', ['email'])
    op.create_index('ix_clients_firm_id', 'clients', ['firm_id'])
    
    # Update addresses table
    op.add_column('addresses', sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=True))
    op.add_column('addresses', sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True))
    
    # Update risk_profiles table for firm-specific profiles
    op.add_column('risk_profiles', sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=True))
    
    # Remove unique constraint on risk_profiles.name (allow firm-specific duplicates)
    op.drop_constraint('risk_profiles_name_key', 'risk_profiles', type_='unique')
    op.create_index('ix_risk_profiles_firm_id', 'risk_profiles', ['firm_id'])
    
    # Update kiwisaver_accounts table
    op.add_column('kiwisaver_accounts', sa.Column('provider_id', sa.Integer(), sa.ForeignKey('kiwisaver_providers.id'), nullable=True))
    
    # Create user_preferences table
    op.create_table(
        'user_preferences',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False, unique=True),
        
        # Dashboard Preferences
        sa.Column('default_dashboard', sa.String(50), default='clients'),
        sa.Column('dashboard_layout', sa.Text()),
        sa.Column('quick_actions', sa.Text()),
        
        # Report Preferences
        sa.Column('default_report_format', sa.String(20), default='pdf'),
        sa.Column('include_disclaimers', sa.Boolean(), default=True),
        sa.Column('auto_save_reports', sa.Boolean(), default=True),
        
        # Notification Preferences
        sa.Column('email_new_client', sa.Boolean(), default=True),
        sa.Column('email_report_ready', sa.Boolean(), default=True),
        sa.Column('email_system_updates', sa.Boolean(), default=True),
        sa.Column('email_marketing', sa.Boolean(), default=False),
        
        # Client Management Preferences
        sa.Column('default_client_view', sa.String(50), default='list'),
        sa.Column('auto_assign_to_self', sa.Boolean(), default=True),
        sa.Column('show_inactive_clients', sa.Boolean(), default=False),
        
        # Planning Preferences
        sa.Column('default_retirement_age', sa.Integer()),
        sa.Column('default_risk_profile', sa.String(50)),
        sa.Column('preferred_calculation_method', sa.String(50), default='conservative'),
    )
    
    # After adding the columns, we need to populate them with default values
    # This would typically be done with a data migration, but for now we'll
    # make them nullable and add proper constraints later
    
    print("Migration completed. Remember to:")
    print("1. Create a default firm and admin user")
    print("2. Migrate existing clients to the default firm")
    print("3. Set up default risk profiles and KiwiSaver providers")
    print("4. Make firm_id and user relationships NOT NULL after data migration")


def downgrade():
    """Remove multi-tenancy from existing tables"""
    
    # Drop user_preferences table
    op.drop_table('user_preferences')
    
    # Remove columns from kiwisaver_accounts
    op.drop_column('kiwisaver_accounts', 'provider_id')
    
    # Remove columns from risk_profiles
    op.drop_index('ix_risk_profiles_firm_id', 'risk_profiles')
    op.drop_column('risk_profiles', 'firm_id')
    
    # Restore unique constraint on risk_profiles.name
    op.create_unique_constraint('risk_profiles_name_key', 'risk_profiles', ['name'])
    
    # Remove columns from addresses
    op.drop_column('addresses', 'user_id')
    op.drop_column('addresses', 'firm_id')
    
    # Remove columns from clients
    op.drop_index('ix_clients_firm_id', 'clients')
    op.drop_index('ix_clients_email', 'clients')
    op.drop_column('clients', 'primary_adviser_id')
    op.drop_column('clients', 'created_by_user_id')
    op.drop_column('clients', 'firm_id')
    
    # Restore unique constraint on clients.email
    op.create_unique_constraint('clients_email_key', 'clients', ['email'])