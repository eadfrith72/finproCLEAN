"""
Multi-tenant firm structure migration
Adds Firm, User, and related models for multi-tenancy
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import text


def upgrade():
    """Add multi-tenant structure"""
    
    # Create firm-related enums
    op.execute(text("""
        CREATE TYPE firmstatusenum AS ENUM (
            'active', 'suspended', 'trial', 'inactive'
        )
    """))
    
    op.execute(text("""
        CREATE TYPE userroleenum AS ENUM (
            'super_admin', 'firm_admin', 'adviser', 'assistant', 'client'
        )
    """))
    
    # Create firms table
    op.create_table(
        'firms',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        
        # Basic Information
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('trading_name', sa.String(200)),
        sa.Column('abn', sa.String(20)),
        sa.Column('acn', sa.String(20)),
        
        # Contact Information
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('phone', sa.String(50)),
        sa.Column('website', sa.String(255)),
        
        # Compliance & Licensing
        sa.Column('afsl_number', sa.String(20)),
        sa.Column('fsp_number', sa.String(20)),
        sa.Column('license_holder_name', sa.String(200)),
        
        # Business Details
        sa.Column('description', sa.Text()),
        sa.Column('established_date', sa.DateTime()),
        
        # System Settings
        sa.Column('status', sa.Enum('ACTIVE', 'SUSPENDED', 'TRIAL', 'INACTIVE', name='firmstatusenum'), 
                 nullable=False, default='TRIAL'),
        sa.Column('timezone', sa.String(50), default='Pacific/Auckland'),
        sa.Column('currency', sa.String(3), default='NZD'),
        sa.Column('date_format', sa.String(20), default='DD/MM/YYYY'),
        
        # Subscription & Billing
        sa.Column('subscription_plan', sa.String(50), default='trial'),
        sa.Column('billing_email', sa.String(255)),
        sa.Column('max_clients', sa.Integer(), default=50),
        sa.Column('max_advisers', sa.Integer(), default=3),
        
        # Feature Flags
        sa.Column('kiwisaver_enabled', sa.Boolean(), default=True),
        sa.Column('retirement_planning_enabled', sa.Boolean(), default=True),
        sa.Column('investment_tracking_enabled', sa.Boolean(), default=True),
        sa.Column('client_portal_enabled', sa.Boolean(), default=False),
    )
    
    # Create indexes for firms
    op.create_index('ix_firms_name', 'firms', ['name'])
    op.create_index('ix_firms_email', 'firms', ['email'])
    
    # Create firm_settings table
    op.create_table(
        'firm_settings',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=False, unique=True),
        
        # Display & Branding
        sa.Column('logo_url', sa.String(500)),
        sa.Column('primary_color', sa.String(7), default='#3b82f6'),
        sa.Column('secondary_color', sa.String(7), default='#10b981'),
        sa.Column('custom_css', sa.Text()),
        
        # Default Client Settings
        sa.Column('default_retirement_age', sa.Integer(), default=65),
        sa.Column('default_life_expectancy', sa.Integer(), default=85),
        sa.Column('default_inflation_rate', sa.Integer(), default=250),
        sa.Column('default_investment_timeframe', sa.Integer(), default=10),
        
        # KiwiSaver Defaults
        sa.Column('default_kiwisaver_contribution_rate', sa.Integer(), default=300),
        sa.Column('default_employer_contribution_rate', sa.Integer(), default=300),
        sa.Column('default_kiwisaver_maturity_age', sa.Integer(), default=65),
        
        # Communication Preferences
        sa.Column('email_notifications_enabled', sa.Boolean(), default=True),
        sa.Column('client_portal_welcome_message', sa.Text()),
        sa.Column('report_footer_text', sa.Text()),
        
        # Regional Settings
        sa.Column('gst_rate', sa.Integer(), default=1500),
        sa.Column('financial_year_end', sa.String(5), default='31/03'),
        
        # Privacy & Compliance
        sa.Column('data_retention_years', sa.Integer(), default=7),
        sa.Column('privacy_policy_url', sa.String(500)),
        sa.Column('terms_of_service_url', sa.String(500)),
    )
    
    # Create users table
    op.create_table(
        'users',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        
        # Basic Information
        sa.Column('email', sa.String(255), nullable=False, unique=True),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('first_name', sa.String(100), nullable=False),
        sa.Column('last_name', sa.String(100), nullable=False),
        sa.Column('preferred_name', sa.String(100)),
        
        # Contact Information
        sa.Column('phone', sa.String(50)),
        sa.Column('mobile', sa.String(50)),
        sa.Column('job_title', sa.String(200)),
        
        # Firm Association
        sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=False),
        sa.Column('role', sa.Enum('SUPER_ADMIN', 'FIRM_ADMIN', 'ADVISER', 'ASSISTANT', 'CLIENT', name='userroleenum'), 
                 nullable=False, default='ASSISTANT'),
        
        # Authentication & Status
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('is_verified', sa.Boolean(), default=False),
        sa.Column('last_login', sa.DateTime()),
        sa.Column('password_reset_token', sa.String(255)),
        sa.Column('password_reset_expires', sa.DateTime()),
        sa.Column('email_verification_token', sa.String(255)),
        
        # Professional Information
        sa.Column('fsp_number', sa.String(20)),
        sa.Column('afsl_representative_number', sa.String(20)),
        sa.Column('qualifications', sa.Text()),
        sa.Column('specializations', sa.Text()),
        
        # Permissions
        sa.Column('can_create_clients', sa.Boolean(), default=True),
        sa.Column('can_edit_firm_settings', sa.Boolean(), default=False),
        sa.Column('can_manage_staff', sa.Boolean(), default=False),
        sa.Column('can_view_all_clients', sa.Boolean(), default=False),
        sa.Column('can_run_reports', sa.Boolean(), default=True),
        sa.Column('can_access_assumptions', sa.Boolean(), default=False),
        
        # Settings
        sa.Column('timezone', sa.String(50)),
        sa.Column('language', sa.String(10), default='en'),
        sa.Column('theme_preference', sa.String(20), default='light'),
        sa.Column('email_notifications', sa.Boolean(), default=True),
        
        # Professional Development
        sa.Column('cpd_hours_required', sa.Integer(), default=20),
        sa.Column('cpd_hours_completed', sa.Integer(), default=0),
        sa.Column('license_expiry_date', sa.DateTime()),
    )
    
    # Create indexes for users
    op.create_index('ix_users_email', 'users', ['email'])
    op.create_index('ix_users_firm_id', 'users', ['firm_id'])
    
    # Create firm_invitations table
    op.create_table(
        'firm_invitations',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=False),
        
        # Invitation Details
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('role', sa.Enum('SUPER_ADMIN', 'FIRM_ADMIN', 'ADVISER', 'ASSISTANT', 'CLIENT', name='userroleenum'), nullable=False),
        sa.Column('invited_by_user_id', sa.Integer(), sa.ForeignKey('users.id')),
        
        # Personal Information
        sa.Column('first_name', sa.String(100)),
        sa.Column('last_name', sa.String(100)),
        sa.Column('message', sa.Text()),
        
        # Invitation Status
        sa.Column('token', sa.String(255), nullable=False, unique=True),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        sa.Column('accepted_at', sa.DateTime()),
        sa.Column('declined_at', sa.DateTime()),
        
        # Permissions
        sa.Column('can_create_clients', sa.Boolean(), default=True),
        sa.Column('can_edit_firm_settings', sa.Boolean(), default=False),
        sa.Column('can_manage_staff', sa.Boolean(), default=False),
        sa.Column('can_view_reports', sa.Boolean(), default=True),
    )
    
    # Create indexes for invitations
    op.create_index('ix_firm_invitations_email', 'firm_invitations', ['email'])
    op.create_index('ix_firm_invitations_token', 'firm_invitations', ['token'])
    
    # Create kiwisaver_providers table
    op.create_table(
        'kiwisaver_providers',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=False),
        
        # Provider Details
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('code', sa.String(20)),
        sa.Column('website', sa.String(255)),
        sa.Column('phone', sa.String(50)),
        
        # Fund Options
        sa.Column('conservative_fund_name', sa.String(200)),
        sa.Column('balanced_fund_name', sa.String(200)),
        sa.Column('growth_fund_name', sa.String(200)),
        sa.Column('aggressive_fund_name', sa.String(200)),
        
        # Commission & Fees
        sa.Column('commission_rate', sa.Integer(), default=0),
        sa.Column('annual_fee', sa.Integer(), default=0),
        sa.Column('performance_fee_rate', sa.Integer(), default=0),
        
        # Settings
        sa.Column('is_default', sa.Boolean(), default=False),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('recommended', sa.Boolean(), default=False),
    )
    
    # Create user_sessions table
    op.create_table(
        'user_sessions',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        
        # Session Information
        sa.Column('session_token', sa.String(255), nullable=False, unique=True),
        sa.Column('refresh_token', sa.String(255), unique=True),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        
        # Client Information
        sa.Column('ip_address', sa.String(45)),
        sa.Column('user_agent', sa.Text()),
        sa.Column('device_type', sa.String(50)),
        sa.Column('browser', sa.String(100)),
        sa.Column('operating_system', sa.String(100)),
        
        # Session Status
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('logged_out_at', sa.DateTime()),
        
        # Security
        sa.Column('login_method', sa.String(50), default='password'),
        sa.Column('two_factor_verified', sa.Boolean(), default=False),
    )
    
    # Create indexes for sessions
    op.create_index('ix_user_sessions_user_id', 'user_sessions', ['user_id'])
    op.create_index('ix_user_sessions_session_token', 'user_sessions', ['session_token'])
    
    # Create audit_logs table
    op.create_table(
        'audit_logs',
        sa.Column('id', sa.Integer(), nullable=False, primary_key=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id')),
        sa.Column('firm_id', sa.Integer(), sa.ForeignKey('firms.id'), nullable=False),
        
        # Action Information
        sa.Column('action', sa.String(100), nullable=False),
        sa.Column('resource_type', sa.String(50), nullable=False),
        sa.Column('resource_id', sa.Integer()),
        
        # Details
        sa.Column('description', sa.Text()),
        sa.Column('changes', sa.Text()),
        sa.Column('ip_address', sa.String(45)),
        sa.Column('user_agent', sa.Text()),
        
        # Context
        sa.Column('session_id', sa.String(255)),
        sa.Column('request_id', sa.String(255)),
        
        # Classification
        sa.Column('severity', sa.String(20), default='info'),
        sa.Column('category', sa.String(50)),
    )
    
    # Create indexes for audit logs
    op.create_index('ix_audit_logs_user_id', 'audit_logs', ['user_id'])
    op.create_index('ix_audit_logs_firm_id', 'audit_logs', ['firm_id'])
    op.create_index('ix_audit_logs_action', 'audit_logs', ['action'])


def downgrade():
    """Remove multi-tenant structure"""
    
    # Drop tables in reverse order
    op.drop_table('audit_logs')
    op.drop_table('user_sessions')
    op.drop_table('kiwisaver_providers')
    op.drop_table('firm_invitations')
    op.drop_table('users')
    op.drop_table('firm_settings')
    op.drop_table('firms')
    
    # Drop enums
    op.execute(text("DROP TYPE userroleenum"))
    op.execute(text("DROP TYPE firmstatusenum"))