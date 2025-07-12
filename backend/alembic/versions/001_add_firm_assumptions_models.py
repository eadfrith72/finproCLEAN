"""Add firm assumptions models

Revision ID: 001_firm_assumptions
Revises: 
Create Date: 2024-07-11

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '001_firm_assumptions'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add new columns to firm_settings table
    op.add_column('firm_settings', sa.Column('default_life_expectancy_male', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('default_life_expectancy_female', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('life_expectancy_smoker_reduction', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('life_expectancy_poor_health_reduction', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('life_expectancy_excellent_health_increase', sa.Integer(), nullable=True))
    
    # KiwiSaver advanced settings
    op.add_column('firm_settings', sa.Column('kiwisaver_max_workplace_contribution_rate', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('kiwisaver_tax_credit_amount', sa.Float(), nullable=True))
    op.add_column('firm_settings', sa.Column('kiwisaver_tax_credit_rate', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('kiwisaver_tax_credit_max', sa.Float(), nullable=True))
    op.add_column('firm_settings', sa.Column('kiwisaver_minimum_contribution_amount', sa.Float(), nullable=True))
    op.add_column('firm_settings', sa.Column('kiwisaver_age_eligibility', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('kiwisaver_age_subsidies_end', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('kiwisaver_expected_age_entitlement', sa.Integer(), nullable=True))
    
    # Insurance assumptions
    op.add_column('firm_settings', sa.Column('insurance_premium_increase_rate', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('life_insurance_loading_smoker', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('disability_insurance_loading_manual', sa.Integer(), nullable=True))
    op.add_column('firm_settings', sa.Column('trauma_insurance_loading_family_history', sa.Integer(), nullable=True))
    
    # Compliance texts
    op.add_column('firm_settings', sa.Column('risk_disclosure_statement', sa.Text(), nullable=True))
    op.add_column('firm_settings', sa.Column('fee_disclosure_statement', sa.Text(), nullable=True))
    op.add_column('firm_settings', sa.Column('conflict_of_interest_policy', sa.Text(), nullable=True))
    op.add_column('firm_settings', sa.Column('complaints_procedure', sa.Text(), nullable=True))
    op.add_column('firm_settings', sa.Column('disclaimer_text', sa.Text(), nullable=True))
    op.add_column('firm_settings', sa.Column('referral_sources', sa.JSON(), nullable=True))
    
    # Add new columns to risk_profiles table
    op.add_column('risk_profiles', sa.Column('source', sa.String(length=200), nullable=True))
    op.add_column('risk_profiles', sa.Column('portfolio_type', sa.String(length=50), nullable=True))
    op.add_column('risk_profiles', sa.Column('recommended_min_years', sa.Integer(), nullable=True))
    op.add_column('risk_profiles', sa.Column('expected_loss_1_year_in', sa.Integer(), nullable=True))
    op.add_column('risk_profiles', sa.Column('variation_over_long_term', sa.Float(), nullable=True))
    
    # Create personal_tax_rates table
    op.create_table('personal_tax_rates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('tax_year', sa.Integer(), nullable=False),
        sa.Column('country', sa.String(length=3), nullable=True),
        sa.Column('tax_brackets', sa.JSON(), nullable=False),
        sa.Column('acc_levy_rate', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.Column('effective_from', sa.DateTime(), nullable=True),
        sa.Column('effective_to', sa.DateTime(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_personal_tax_rates_id'), 'personal_tax_rates', ['id'], unique=False)
    
    # Create corporate_tax_rates table
    op.create_table('corporate_tax_rates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('tax_year', sa.Integer(), nullable=False),
        sa.Column('country', sa.String(length=3), nullable=True),
        sa.Column('company_tax_rate', sa.Float(), nullable=False),
        sa.Column('imputation_credit_rate', sa.Float(), nullable=True),
        sa.Column('resident_withholding_tax', sa.Float(), nullable=True),
        sa.Column('pie_tax_rates', sa.JSON(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_corporate_tax_rates_id'), 'corporate_tax_rates', ['id'], unique=False)
    
    # Create tax_scenarios table
    op.create_table('tax_scenarios',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=True),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('scenario_type', sa.String(length=50), nullable=True),
        sa.Column('personal_tax_rate_id', sa.Integer(), nullable=True),
        sa.Column('corporate_tax_rate_id', sa.Integer(), nullable=True),
        sa.Column('custom_tax_rate', sa.Float(), nullable=True),
        sa.Column('marginal_tax_rate', sa.Float(), nullable=True),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['corporate_tax_rate_id'], ['corporate_tax_rates.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.ForeignKeyConstraint(['personal_tax_rate_id'], ['personal_tax_rates.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_tax_scenarios_id'), 'tax_scenarios', ['id'], unique=False)
    
    # Create fee_structures table
    op.create_table('fee_structures',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('service_type', sa.String(length=50), nullable=False),
        sa.Column('fee_type', sa.Enum('PERCENTAGE', 'FIXED', 'HOURLY', 'TIERED', 'BANDED', name='feetypeenum'), nullable=False),
        sa.Column('base_fee', sa.Float(), nullable=True),
        sa.Column('percentage_rate', sa.Float(), nullable=True),
        sa.Column('hourly_rate', sa.Float(), nullable=True),
        sa.Column('fee_tiers', sa.JSON(), nullable=True),
        sa.Column('includes_gst', sa.Boolean(), nullable=True),
        sa.Column('gst_rate', sa.Float(), nullable=True),
        sa.Column('minimum_fee', sa.Float(), nullable=True),
        sa.Column('maximum_fee', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('terms_and_conditions', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_fee_structures_id'), 'fee_structures', ['id'], unique=False)
    
    # Create commission_rates table
    op.create_table('commission_rates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('product_type', sa.String(length=50), nullable=False),
        sa.Column('provider_name', sa.String(length=100), nullable=True),
        sa.Column('product_name', sa.String(length=100), nullable=True),
        sa.Column('initial_commission', sa.Float(), nullable=True),
        sa.Column('trail_commission', sa.Float(), nullable=True),
        sa.Column('renewal_commission', sa.Float(), nullable=True),
        sa.Column('volume_bonuses', sa.JSON(), nullable=True),
        sa.Column('clawback_period_months', sa.Integer(), nullable=True),
        sa.Column('clawback_percentage', sa.Float(), nullable=True),
        sa.Column('is_preferred_provider', sa.Boolean(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('effective_from', sa.DateTime(), nullable=True),
        sa.Column('effective_to', sa.DateTime(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_commission_rates_id'), 'commission_rates', ['id'], unique=False)
    
    # Create portfolio_administration table
    op.create_table('portfolio_administration',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('platform_name', sa.String(length=100), nullable=False),
        sa.Column('platform_type', sa.String(length=50), nullable=True),
        sa.Column('admin_fee_type', sa.Enum('PERCENTAGE', 'FIXED', 'HOURLY', 'TIERED', 'BANDED', name='feetypeenum'), nullable=False),
        sa.Column('admin_base_fee', sa.Float(), nullable=True),
        sa.Column('admin_percentage', sa.Float(), nullable=True),
        sa.Column('admin_fee_tiers', sa.JSON(), nullable=True),
        sa.Column('buy_fee', sa.Float(), nullable=True),
        sa.Column('sell_fee', sa.Float(), nullable=True),
        sa.Column('switch_fee', sa.Float(), nullable=True),
        sa.Column('account_fee_annual', sa.Float(), nullable=True),
        sa.Column('reporting_fee', sa.Float(), nullable=True),
        sa.Column('minimum_investment', sa.Float(), nullable=True),
        sa.Column('minimum_balance', sa.Float(), nullable=True),
        sa.Column('is_preferred', sa.Boolean(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_portfolio_administration_id'), 'portfolio_administration', ['id'], unique=False)
    
    # Create hourly_rates table
    op.create_table('hourly_rates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('staff_level', sa.String(length=50), nullable=False),
        sa.Column('description', sa.String(length=200), nullable=True),
        sa.Column('standard_rate', sa.Float(), nullable=False),
        sa.Column('discounted_rate', sa.Float(), nullable=True),
        sa.Column('premium_rate', sa.Float(), nullable=True),
        sa.Column('cost_rate', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('effective_from', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_hourly_rates_id'), 'hourly_rates', ['id'], unique=False)
    
    # Create asset_classes table
    op.create_table('asset_classes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('code', sa.String(length=20), nullable=False),
        sa.Column('asset_type', sa.Enum('CASH', 'FIXED_INTEREST', 'PROPERTY', 'EQUITY_NZ', 'EQUITY_AUST', 'EQUITY_INTL', 'ALTERNATIVE', 'COMMODITY', 'OTHER', name='assettypeenum'), nullable=False),
        sa.Column('is_defensive', sa.Boolean(), nullable=True),
        sa.Column('defensive_percentage', sa.Float(), nullable=True),
        sa.Column('growth_percentage', sa.Float(), nullable=True),
        sa.Column('expected_return', sa.Float(), nullable=False),
        sa.Column('expected_return_low', sa.Float(), nullable=True),
        sa.Column('expected_return_high', sa.Float(), nullable=True),
        sa.Column('expected_volatility', sa.Float(), nullable=True),
        sa.Column('maximum_drawdown', sa.Float(), nullable=True),
        sa.Column('correlations', sa.JSON(), nullable=True),
        sa.Column('minimum_allocation', sa.Float(), nullable=True),
        sa.Column('maximum_allocation', sa.Float(), nullable=True),
        sa.Column('tax_rate', sa.Float(), nullable=True),
        sa.Column('is_pie_eligible', sa.Boolean(), nullable=True),
        sa.Column('color_code', sa.String(length=7), nullable=True),
        sa.Column('display_order', sa.Integer(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('benchmark_index', sa.String(length=100), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_asset_classes_id'), 'asset_classes', ['id'], unique=False)
    
    # Create approved_investments table
    op.create_table('approved_investments',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('product_name', sa.String(length=200), nullable=False),
        sa.Column('product_code', sa.String(length=50), nullable=True),
        sa.Column('provider', sa.String(length=100), nullable=False),
        sa.Column('product_type', sa.String(length=50), nullable=False),
        sa.Column('asset_class_id', sa.Integer(), nullable=True),
        sa.Column('minimum_investment', sa.Float(), nullable=True),
        sa.Column('management_fee', sa.Float(), nullable=True),
        sa.Column('performance_fee', sa.Float(), nullable=True),
        sa.Column('buy_spread', sa.Float(), nullable=True),
        sa.Column('sell_spread', sa.Float(), nullable=True),
        sa.Column('risk_rating', sa.Integer(), nullable=True),
        sa.Column('expected_return', sa.Float(), nullable=True),
        sa.Column('historical_return_1yr', sa.Float(), nullable=True),
        sa.Column('historical_return_3yr', sa.Float(), nullable=True),
        sa.Column('historical_return_5yr', sa.Float(), nullable=True),
        sa.Column('available_platforms', sa.JSON(), nullable=True),
        sa.Column('research_rating', sa.String(length=10), nullable=True),
        sa.Column('research_date', sa.DateTime(), nullable=True),
        sa.Column('research_notes', sa.Text(), nullable=True),
        sa.Column('is_approved', sa.Boolean(), nullable=True),
        sa.Column('approval_date', sa.DateTime(), nullable=True),
        sa.Column('review_date', sa.DateTime(), nullable=True),
        sa.Column('is_preferred', sa.Boolean(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('fact_sheet_url', sa.String(length=500), nullable=True),
        sa.Column('pds_url', sa.String(length=500), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['asset_class_id'], ['asset_classes.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_approved_investments_id'), 'approved_investments', ['id'], unique=False)
    
    # Create model_portfolios table
    op.create_table('model_portfolios',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('code', sa.String(length=20), nullable=True),
        sa.Column('risk_profile_id', sa.Integer(), nullable=True),
        sa.Column('portfolio_type', sa.String(length=50), nullable=True),
        sa.Column('asset_allocation', sa.JSON(), nullable=False),
        sa.Column('rebalance_frequency', sa.String(length=20), nullable=True),
        sa.Column('rebalance_threshold', sa.Float(), nullable=True),
        sa.Column('expected_return', sa.Float(), nullable=True),
        sa.Column('expected_volatility', sa.Float(), nullable=True),
        sa.Column('minimum_investment', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('investment_philosophy', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.ForeignKeyConstraint(['risk_profile_id'], ['risk_profiles.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_model_portfolios_id'), 'model_portfolios', ['id'], unique=False)
    
    # Create investment_restrictions table
    op.create_table('investment_restrictions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=True),
        sa.Column('restriction_type', sa.String(length=50), nullable=False),
        sa.Column('scope', sa.String(length=50), nullable=True),
        sa.Column('asset_class_id', sa.Integer(), nullable=True),
        sa.Column('product_id', sa.Integer(), nullable=True),
        sa.Column('provider_name', sa.String(length=100), nullable=True),
        sa.Column('sector_name', sa.String(length=100), nullable=True),
        sa.Column('maximum_allocation', sa.Float(), nullable=True),
        sa.Column('minimum_allocation', sa.Float(), nullable=True),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('effective_from', sa.DateTime(), nullable=True),
        sa.Column('effective_to', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['asset_class_id'], ['asset_classes.id'], ),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.ForeignKeyConstraint(['product_id'], ['approved_investments.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_investment_restrictions_id'), 'investment_restrictions', ['id'], unique=False)
    
    # Create education_costs table
    op.create_table('education_costs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('education_level', sa.String(length=50), nullable=False),
        sa.Column('institution_type', sa.String(length=50), nullable=False),
        sa.Column('tuition_fee', sa.Float(), nullable=True),
        sa.Column('boarding_fee', sa.Float(), nullable=True),
        sa.Column('uniform_cost', sa.Float(), nullable=True),
        sa.Column('books_and_supplies', sa.Float(), nullable=True),
        sa.Column('extracurricular_cost', sa.Float(), nullable=True),
        sa.Column('transport_cost', sa.Float(), nullable=True),
        sa.Column('other_costs', sa.Float(), nullable=True),
        sa.Column('total_annual_cost', sa.Float(), nullable=False),
        sa.Column('typical_duration_years', sa.Integer(), nullable=False),
        sa.Column('typical_start_age', sa.Integer(), nullable=True),
        sa.Column('typical_end_age', sa.Integer(), nullable=True),
        sa.Column('cost_inflation_rate', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.Column('region', sa.String(length=100), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_education_costs_id'), 'education_costs', ['id'], unique=False)
    
    # Create education_plans table
    op.create_table('education_plans',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=False),
        sa.Column('family_member_id', sa.Integer(), nullable=False),
        sa.Column('plan_name', sa.String(length=200), nullable=True),
        sa.Column('education_cost_id', sa.Integer(), nullable=True),
        sa.Column('custom_annual_cost', sa.Float(), nullable=True),
        sa.Column('custom_duration_years', sa.Integer(), nullable=True),
        sa.Column('expected_start_age', sa.Integer(), nullable=True),
        sa.Column('expected_start_year', sa.Integer(), nullable=True),
        sa.Column('current_savings', sa.Float(), nullable=True),
        sa.Column('monthly_contribution', sa.Float(), nullable=True),
        sa.Column('lump_sum_contributions', sa.JSON(), nullable=True),
        sa.Column('expected_return_rate', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('include_in_projections', sa.Boolean(), nullable=True),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['education_cost_id'], ['education_costs.id'], ),
        sa.ForeignKeyConstraint(['family_member_id'], ['family_members.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_education_plans_id'), 'education_plans', ['id'], unique=False)
    
    # Create insurance_assumptions table
    op.create_table('insurance_assumptions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('insurance_type', sa.Enum('LIFE', 'TRAUMA', 'TPD', 'INCOME_PROTECTION', 'HEALTH', 'MORTGAGE_PROTECTION', 'KEY_PERSON', name='insurancetypeenum'), nullable=False),
        sa.Column('base_premium_rates', sa.JSON(), nullable=False),
        sa.Column('premium_increase_rate', sa.Float(), nullable=True),
        sa.Column('age_based_increase_rate', sa.Float(), nullable=True),
        sa.Column('smoker_loading', sa.Float(), nullable=True),
        sa.Column('poor_health_loading', sa.Float(), nullable=True),
        sa.Column('dangerous_occupation_loading', sa.Float(), nullable=True),
        sa.Column('family_history_loading', sa.Float(), nullable=True),
        sa.Column('male_factor', sa.Float(), nullable=True),
        sa.Column('female_factor', sa.Float(), nullable=True),
        sa.Column('max_cover_age', sa.Integer(), nullable=True),
        sa.Column('expiry_age', sa.Integer(), nullable=True),
        sa.Column('benefit_period_options', sa.JSON(), nullable=True),
        sa.Column('waiting_period_options', sa.JSON(), nullable=True),
        sa.Column('initial_commission_rate', sa.Float(), nullable=True),
        sa.Column('renewal_commission_rate', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=True),
        sa.Column('provider_name', sa.String(length=100), nullable=True),
        sa.Column('product_name', sa.String(length=200), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('underwriting_notes', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_insurance_assumptions_id'), 'insurance_assumptions', ['id'], unique=False)
    
    # Create insurance_providers table
    op.create_table('insurance_providers',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('provider_name', sa.String(length=100), nullable=False),
        sa.Column('provider_code', sa.String(length=20), nullable=True),
        sa.Column('contact_phone', sa.String(length=50), nullable=True),
        sa.Column('contact_email', sa.String(length=100), nullable=True),
        sa.Column('website', sa.String(length=200), nullable=True),
        sa.Column('life_initial_commission', sa.Float(), nullable=True),
        sa.Column('life_renewal_commission', sa.Float(), nullable=True),
        sa.Column('trauma_initial_commission', sa.Float(), nullable=True),
        sa.Column('trauma_renewal_commission', sa.Float(), nullable=True),
        sa.Column('income_protection_initial_commission', sa.Float(), nullable=True),
        sa.Column('income_protection_renewal_commission', sa.Float(), nullable=True),
        sa.Column('clawback_period_months', sa.Integer(), nullable=True),
        sa.Column('clawback_schedule', sa.JSON(), nullable=True),
        sa.Column('underwriting_turnaround_days', sa.Integer(), nullable=True),
        sa.Column('claims_turnaround_days', sa.Integer(), nullable=True),
        sa.Column('is_preferred', sa.Boolean(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('agreement_start_date', sa.DateTime(), nullable=True),
        sa.Column('agreement_end_date', sa.DateTime(), nullable=True),
        sa.Column('agreement_notes', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_insurance_providers_id'), 'insurance_providers', ['id'], unique=False)
    
    # Create insurance_needs table
    op.create_table('insurance_needs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('client_id', sa.Integer(), nullable=False),
        sa.Column('family_member_id', sa.Integer(), nullable=True),
        sa.Column('insurance_type', sa.Enum('LIFE', 'TRAUMA', 'TPD', 'INCOME_PROTECTION', 'HEALTH', 'MORTGAGE_PROTECTION', 'KEY_PERSON', name='insurancetypeenum'), nullable=False),
        sa.Column('purpose', sa.String(length=200), nullable=True),
        sa.Column('sum_insured_required', sa.Float(), nullable=False),
        sa.Column('calculation_method', sa.String(length=100), nullable=True),
        sa.Column('calculation_details', sa.JSON(), nullable=True),
        sa.Column('existing_sum_insured', sa.Float(), nullable=True),
        sa.Column('existing_premium', sa.Float(), nullable=True),
        sa.Column('existing_provider', sa.String(length=100), nullable=True),
        sa.Column('existing_policy_number', sa.String(length=50), nullable=True),
        sa.Column('coverage_gap', sa.Float(), nullable=True),
        sa.Column('recommended_sum_insured', sa.Float(), nullable=True),
        sa.Column('recommended_provider_id', sa.Integer(), nullable=True),
        sa.Column('estimated_premium', sa.Float(), nullable=True),
        sa.Column('analysis_date', sa.DateTime(), nullable=True),
        sa.Column('review_date', sa.DateTime(), nullable=True),
        sa.Column('is_implemented', sa.Boolean(), nullable=True),
        sa.Column('implementation_date', sa.DateTime(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['family_member_id'], ['family_members.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.ForeignKeyConstraint(['recommended_provider_id'], ['insurance_providers.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_insurance_needs_id'), 'insurance_needs', ['id'], unique=False)
    
    # Create properties table
    op.create_table('properties',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('key', sa.String(length=100), nullable=False),
        sa.Column('property_type', sa.Enum('STRING', 'INTEGER', 'FLOAT', 'BOOLEAN', 'DATE', 'JSON', name='propertytypeenum'), nullable=False),
        sa.Column('string_value', sa.String(length=500), nullable=True),
        sa.Column('integer_value', sa.Integer(), nullable=True),
        sa.Column('float_value', sa.Float(), nullable=True),
        sa.Column('boolean_value', sa.Boolean(), nullable=True),
        sa.Column('date_value', sa.DateTime(), nullable=True),
        sa.Column('json_value', sa.JSON(), nullable=True),
        sa.Column('owner_type', sa.Enum('SYSTEM', 'FIRM', 'USER', 'CLIENT', 'FAMILY_MEMBER', name='propertyownerenum'), nullable=False),
        sa.Column('firm_id', sa.Integer(), nullable=True),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('client_id', sa.Integer(), nullable=True),
        sa.Column('family_member_id', sa.Integer(), nullable=True),
        sa.Column('category', sa.String(length=50), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_encrypted', sa.Boolean(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('version', sa.Integer(), nullable=True),
        sa.Column('previous_value', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ),
        sa.ForeignKeyConstraint(['family_member_id'], ['family_members.id'], ),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_properties_firm_id'), 'properties', ['firm_id'], unique=False)
    op.create_index(op.f('ix_properties_id'), 'properties', ['id'], unique=False)
    op.create_index(op.f('ix_properties_key'), 'properties', ['key'], unique=False)
    
    # Create property_defaults table
    op.create_table('property_defaults',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('key', sa.String(length=100), nullable=False),
        sa.Column('property_type', sa.Enum('STRING', 'INTEGER', 'FLOAT', 'BOOLEAN', 'DATE', 'JSON', name='propertytypeenum'), nullable=False),
        sa.Column('default_string', sa.String(length=500), nullable=True),
        sa.Column('default_integer', sa.Integer(), nullable=True),
        sa.Column('default_float', sa.Float(), nullable=True),
        sa.Column('default_boolean', sa.Boolean(), nullable=True),
        sa.Column('default_json', sa.JSON(), nullable=True),
        sa.Column('category', sa.String(length=50), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_required', sa.Boolean(), nullable=True),
        sa.Column('is_system', sa.Boolean(), nullable=True),
        sa.Column('validation_rules', sa.JSON(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('key')
    )
    op.create_index(op.f('ix_property_defaults_id'), 'property_defaults', ['id'], unique=False)
    
    # Create nz_superannuation table
    op.create_table('nz_superannuation',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('effective_date', sa.DateTime(), nullable=False),
        sa.Column('rate_type', sa.String(length=50), nullable=False),
        sa.Column('weekly_rate', sa.Float(), nullable=False),
        sa.Column('fortnightly_rate', sa.Float(), nullable=False),
        sa.Column('annual_rate', sa.Float(), nullable=False),
        sa.Column('gross_weekly_rate', sa.Float(), nullable=True),
        sa.Column('gross_annual_rate', sa.Float(), nullable=True),
        sa.Column('standard_tax_code', sa.String(length=10), nullable=True),
        sa.Column('qualifying_age', sa.Integer(), nullable=True),
        sa.Column('residency_years_required', sa.Integer(), nullable=True),
        sa.Column('residency_years_after_50', sa.Integer(), nullable=True),
        sa.Column('is_current', sa.Boolean(), nullable=True),
        sa.Column('is_projected', sa.Boolean(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_nz_superannuation_id'), 'nz_superannuation', ['id'], unique=False)
    
    # Create government_benefits table
    op.create_table('government_benefits',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('benefit_name', sa.String(length=100), nullable=False),
        sa.Column('benefit_type', sa.String(length=50), nullable=False),
        sa.Column('min_age', sa.Integer(), nullable=True),
        sa.Column('max_age', sa.Integer(), nullable=True),
        sa.Column('income_threshold', sa.Float(), nullable=True),
        sa.Column('asset_threshold', sa.Float(), nullable=True),
        sa.Column('calculation_rules', sa.JSON(), nullable=True),
        sa.Column('base_rate', sa.Float(), nullable=True),
        sa.Column('max_rate', sa.Float(), nullable=True),
        sa.Column('min_rate', sa.Float(), nullable=True),
        sa.Column('abatement_threshold', sa.Float(), nullable=True),
        sa.Column('abatement_rate', sa.Float(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('effective_from', sa.DateTime(), nullable=True),
        sa.Column('effective_to', sa.DateTime(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('eligibility_notes', sa.Text(), nullable=True),
        sa.Column('application_process', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_government_benefits_id'), 'government_benefits', ['id'], unique=False)
    
    # Create accommodation_supplement table
    op.create_table('accommodation_supplement',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('area_code', sa.String(length=10), nullable=False),
        sa.Column('area_name', sa.String(length=100), nullable=True),
        sa.Column('regions', sa.JSON(), nullable=True),
        sa.Column('single_no_children', sa.Float(), nullable=True),
        sa.Column('couple_no_children', sa.Float(), nullable=True),
        sa.Column('single_one_child', sa.Float(), nullable=True),
        sa.Column('single_two_plus_children', sa.Float(), nullable=True),
        sa.Column('couple_one_child', sa.Float(), nullable=True),
        sa.Column('couple_two_plus_children', sa.Float(), nullable=True),
        sa.Column('income_threshold_single', sa.Float(), nullable=True),
        sa.Column('income_threshold_couple', sa.Float(), nullable=True),
        sa.Column('income_threshold_with_children', sa.Float(), nullable=True),
        sa.Column('cash_asset_threshold_single', sa.Float(), nullable=True),
        sa.Column('cash_asset_threshold_couple', sa.Float(), nullable=True),
        sa.Column('is_current', sa.Boolean(), nullable=True),
        sa.Column('effective_date', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_accommodation_supplement_id'), 'accommodation_supplement', ['id'], unique=False)
    
    # Create working_for_families table
    op.create_table('working_for_families',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('firm_id', sa.Integer(), nullable=False),
        sa.Column('credit_type', sa.String(length=50), nullable=False),
        sa.Column('eldest_child_rate', sa.Float(), nullable=True),
        sa.Column('subsequent_child_rate', sa.Float(), nullable=True),
        sa.Column('min_hours_single', sa.Integer(), nullable=True),
        sa.Column('min_hours_couple', sa.Integer(), nullable=True),
        sa.Column('full_entitlement_threshold', sa.Float(), nullable=True),
        sa.Column('abatement_rate', sa.Float(), nullable=True),
        sa.Column('is_current', sa.Boolean(), nullable=True),
        sa.Column('effective_date', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['firm_id'], ['firms.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_working_for_families_id'), 'working_for_families', ['id'], unique=False)


def downgrade() -> None:
    # Drop all new tables
    op.drop_index(op.f('ix_working_for_families_id'), table_name='working_for_families')
    op.drop_table('working_for_families')
    op.drop_index(op.f('ix_accommodation_supplement_id'), table_name='accommodation_supplement')
    op.drop_table('accommodation_supplement')
    op.drop_index(op.f('ix_government_benefits_id'), table_name='government_benefits')
    op.drop_table('government_benefits')
    op.drop_index(op.f('ix_nz_superannuation_id'), table_name='nz_superannuation')
    op.drop_table('nz_superannuation')
    op.drop_index(op.f('ix_property_defaults_id'), table_name='property_defaults')
    op.drop_table('property_defaults')
    op.drop_index(op.f('ix_properties_key'), table_name='properties')
    op.drop_index(op.f('ix_properties_id'), table_name='properties')
    op.drop_index(op.f('ix_properties_firm_id'), table_name='properties')
    op.drop_table('properties')
    op.drop_index(op.f('ix_insurance_needs_id'), table_name='insurance_needs')
    op.drop_table('insurance_needs')
    op.drop_index(op.f('ix_insurance_providers_id'), table_name='insurance_providers')
    op.drop_table('insurance_providers')
    op.drop_index(op.f('ix_insurance_assumptions_id'), table_name='insurance_assumptions')
    op.drop_table('insurance_assumptions')
    op.drop_index(op.f('ix_education_plans_id'), table_name='education_plans')
    op.drop_table('education_plans')
    op.drop_index(op.f('ix_education_costs_id'), table_name='education_costs')
    op.drop_table('education_costs')
    op.drop_index(op.f('ix_investment_restrictions_id'), table_name='investment_restrictions')
    op.drop_table('investment_restrictions')
    op.drop_index(op.f('ix_model_portfolios_id'), table_name='model_portfolios')
    op.drop_table('model_portfolios')
    op.drop_index(op.f('ix_approved_investments_id'), table_name='approved_investments')
    op.drop_table('approved_investments')
    op.drop_index(op.f('ix_asset_classes_id'), table_name='asset_classes')
    op.drop_table('asset_classes')
    op.drop_index(op.f('ix_hourly_rates_id'), table_name='hourly_rates')
    op.drop_table('hourly_rates')
    op.drop_index(op.f('ix_portfolio_administration_id'), table_name='portfolio_administration')
    op.drop_table('portfolio_administration')
    op.drop_index(op.f('ix_commission_rates_id'), table_name='commission_rates')
    op.drop_table('commission_rates')
    op.drop_index(op.f('ix_fee_structures_id'), table_name='fee_structures')
    op.drop_table('fee_structures')
    op.drop_index(op.f('ix_tax_scenarios_id'), table_name='tax_scenarios')
    op.drop_table('tax_scenarios')
    op.drop_index(op.f('ix_corporate_tax_rates_id'), table_name='corporate_tax_rates')
    op.drop_table('corporate_tax_rates')
    op.drop_index(op.f('ix_personal_tax_rates_id'), table_name='personal_tax_rates')
    op.drop_table('personal_tax_rates')
    
    # Drop enum types
    op.execute('DROP TYPE IF EXISTS propertytypeenum')
    op.execute('DROP TYPE IF EXISTS propertyownerenum')
    op.execute('DROP TYPE IF EXISTS insurancetypeenum')
    op.execute('DROP TYPE IF EXISTS assettypeenum')
    op.execute('DROP TYPE IF EXISTS feetypeenum')
    
    # Drop columns from risk_profiles
    op.drop_column('risk_profiles', 'variation_over_long_term')
    op.drop_column('risk_profiles', 'expected_loss_1_year_in')
    op.drop_column('risk_profiles', 'recommended_min_years')
    op.drop_column('risk_profiles', 'portfolio_type')
    op.drop_column('risk_profiles', 'source')
    
    # Drop columns from firm_settings
    op.drop_column('firm_settings', 'referral_sources')
    op.drop_column('firm_settings', 'disclaimer_text')
    op.drop_column('firm_settings', 'complaints_procedure')
    op.drop_column('firm_settings', 'conflict_of_interest_policy')
    op.drop_column('firm_settings', 'fee_disclosure_statement')
    op.drop_column('firm_settings', 'risk_disclosure_statement')
    op.drop_column('firm_settings', 'trauma_insurance_loading_family_history')
    op.drop_column('firm_settings', 'disability_insurance_loading_manual')
    op.drop_column('firm_settings', 'life_insurance_loading_smoker')
    op.drop_column('firm_settings', 'insurance_premium_increase_rate')
    op.drop_column('firm_settings', 'kiwisaver_expected_age_entitlement')
    op.drop_column('firm_settings', 'kiwisaver_age_subsidies_end')
    op.drop_column('firm_settings', 'kiwisaver_age_eligibility')
    op.drop_column('firm_settings', 'kiwisaver_minimum_contribution_amount')
    op.drop_column('firm_settings', 'kiwisaver_tax_credit_max')
    op.drop_column('firm_settings', 'kiwisaver_tax_credit_rate')
    op.drop_column('firm_settings', 'kiwisaver_tax_credit_amount')
    op.drop_column('firm_settings', 'kiwisaver_max_workplace_contribution_rate')
    op.drop_column('firm_settings', 'life_expectancy_excellent_health_increase')
    op.drop_column('firm_settings', 'life_expectancy_poor_health_reduction')
    op.drop_column('firm_settings', 'life_expectancy_smoker_reduction')
    op.drop_column('firm_settings', 'default_life_expectancy_female')
    op.drop_column('firm_settings', 'default_life_expectancy_male')