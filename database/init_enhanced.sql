-- FinPro Modern Enhanced Database Schema
-- Phase 1 Implementation: Comprehensive Client Data Capture
-- This schema replaces the legacy property system with proper relational models

-- Create enhanced enums
DO $$ BEGIN
    CREATE TYPE income_type_enum AS ENUM ('EMPLOYMENT', 'INVESTMENT', 'PENSION', 'BUSINESS', 'OTHER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE frequency_enum AS ENUM ('WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'QUARTERLY', 'ANNUALLY');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE expense_type_enum AS ENUM ('LIVING', 'ACCOMMODATION', 'DISCRETIONARY', 'FINANCIAL', 'EDUCATION', 'INSURANCE', 'OTHER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE risk_profile_enum AS ENUM ('CONSERVATIVE', 'MODERATE_CONSERVATIVE', 'BALANCED', 'MODERATE_GROWTH', 'GROWTH', 'AGGRESSIVE_GROWTH');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE employment_status_enum AS ENUM ('EMPLOYED', 'SELF_EMPLOYED', 'UNEMPLOYED', 'RETIRED', 'STUDENT', 'OTHER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Drop existing tables to recreate with enhanced schema
DROP TABLE IF EXISTS kiwisaver_accounts CASCADE;
DROP TABLE IF EXISTS addresses CASCADE;
DROP TABLE IF EXISTS recurring_expenses CASCADE;
DROP TABLE IF EXISTS financial_goals CASCADE;
DROP TABLE IF EXISTS risk_profiles CASCADE;

-- Drop and recreate clients table with enhanced fields
DROP TABLE IF EXISTS retirement_projections CASCADE;
DROP TABLE IF EXISTS expense_categories CASCADE;
DROP TABLE IF EXISTS income_streams CASCADE;
DROP TABLE IF EXISTS family_members CASCADE;
DROP TABLE IF EXISTS clients CASCADE;

-- Enhanced clients table
CREATE TABLE clients (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Personal Information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    preferred_name VARCHAR(100),
    
    -- Contact Information
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20),
    mobile VARCHAR(20),
    
    -- Personal Details
    date_of_birth DATE,
    gender VARCHAR(20),
    marital_status VARCHAR(50),
    
    -- Employment and Financial
    employment_status employment_status_enum,
    occupation VARCHAR(200),
    employer VARCHAR(200),
    annual_income INTEGER,
    
    -- Risk and Investment
    initial_risk_profile risk_profile_enum DEFAULT 'BALANCED',
    retired_risk_profile risk_profile_enum DEFAULT 'CONSERVATIVE',
    
    -- Retirement Planning
    expected_retirement_age INTEGER DEFAULT 65,
    target_retirement_income INTEGER,
    
    -- Financial Goals
    current_net_worth INTEGER DEFAULT 0,
    monthly_surplus INTEGER DEFAULT 0,
    
    -- Admin
    notes TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

-- Enhanced family_members table
CREATE TABLE family_members (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    
    -- Personal Information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    preferred_name VARCHAR(100),
    date_of_birth DATE,
    gender VARCHAR(20),
    
    -- Relationship Information
    relationship_type VARCHAR(50) NOT NULL,
    is_dependent BOOLEAN DEFAULT FALSE,
    is_financially_dependent BOOLEAN DEFAULT FALSE,
    
    -- Employment and Income
    employment_status employment_status_enum,
    occupation VARCHAR(200),
    employer VARCHAR(200),
    annual_income INTEGER DEFAULT 0,
    
    -- Investment and Risk
    initial_risk_profile risk_profile_enum DEFAULT 'BALANCED',
    
    -- Retirement Planning
    expected_retirement_age INTEGER DEFAULT 65,
    already_retired BOOLEAN DEFAULT FALSE,
    
    -- KiwiSaver Details
    kiwisaver_member BOOLEAN DEFAULT FALSE,
    kiwisaver_contribution_rate INTEGER DEFAULT 3,
    
    -- Contact Information
    email VARCHAR(255),
    phone VARCHAR(20),
    
    -- Admin
    notes TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

-- Addresses table
CREATE TABLE addresses (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    family_member_id INTEGER REFERENCES family_members(id) ON DELETE CASCADE,
    
    address_type VARCHAR(50) DEFAULT 'residential',
    street_address VARCHAR(255),
    suburb VARCHAR(100),
    city VARCHAR(100),
    postcode VARCHAR(10),
    country VARCHAR(100) DEFAULT 'New Zealand',
    
    is_primary BOOLEAN DEFAULT TRUE
);

-- Risk profiles table
CREATE TABLE risk_profiles (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    
    low_returns FLOAT NOT NULL,
    target_returns FLOAT NOT NULL,
    
    volatility_rating INTEGER DEFAULT 1,
    default_if VARCHAR(100),
    
    is_active BOOLEAN DEFAULT TRUE
);

-- Enhanced income_streams table
CREATE TABLE income_streams (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    family_member_id INTEGER REFERENCES family_members(id) ON DELETE SET NULL,
    
    description VARCHAR(255) NOT NULL,
    income_type income_type_enum NOT NULL,
    frequency frequency_enum NOT NULL,
    
    current_amount FLOAT DEFAULT 0,
    future_amount FLOAT,
    retired_amount FLOAT,
    
    start_date DATE,
    end_date DATE,
    
    inflation_adjusted VARCHAR(10) DEFAULT 'yes',
    notes VARCHAR(500)
);

-- Enhanced expense_categories table
CREATE TABLE expense_categories (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    
    description VARCHAR(255) NOT NULL,
    expense_type expense_type_enum NOT NULL,
    frequency frequency_enum NOT NULL,
    
    current_amount FLOAT DEFAULT 0,
    future_amount FLOAT,
    retired_amount FLOAT,
    
    start_date DATE,
    end_date DATE,
    
    inflation_adjusted VARCHAR(10) DEFAULT 'yes',
    notes VARCHAR(500)
);

-- KiwiSaver accounts table
CREATE TABLE kiwisaver_accounts (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    family_member_id INTEGER REFERENCES family_members(id) ON DELETE CASCADE,
    
    provider_name VARCHAR(100),
    scheme_name VARCHAR(100),
    
    current_balance FLOAT DEFAULT 0,
    contribution_rate FLOAT DEFAULT 3.0,
    employer_contribution_rate FLOAT DEFAULT 3.0,
    
    voluntary_contributions FLOAT DEFAULT 0,
    
    risk_profile risk_profile_enum DEFAULT 'BALANCED',
    maturity_age INTEGER DEFAULT 65,
    
    already_in_kiwisaver BOOLEAN DEFAULT TRUE,
    use_in_retirement_summary BOOLEAN DEFAULT FALSE,
    
    -- Calculation results
    low_projection FLOAT DEFAULT 0,
    target_projection FLOAT DEFAULT 0,
    calculation_metadata JSONB
);

-- Recurring expenses table
CREATE TABLE recurring_expenses (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    amount FLOAT NOT NULL,
    frequency frequency_enum NOT NULL,
    
    start_year INTEGER NOT NULL,
    end_year INTEGER,
    
    -- Age-based conditions
    trigger_family_member_id INTEGER REFERENCES family_members(id) ON DELETE SET NULL,
    start_age INTEGER,
    end_age INTEGER,
    
    inflation_adjusted BOOLEAN DEFAULT TRUE,
    notes TEXT
);

-- Financial goals table
CREATE TABLE financial_goals (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    
    goal_name VARCHAR(255) NOT NULL,
    goal_type VARCHAR(50) NOT NULL,
    
    target_amount FLOAT NOT NULL,
    target_date DATE,
    
    current_savings FLOAT DEFAULT 0,
    monthly_contribution FLOAT DEFAULT 0,
    
    priority INTEGER DEFAULT 1,
    
    description TEXT,
    notes TEXT,
    
    is_active BOOLEAN DEFAULT TRUE
);

-- Enhanced lump_sums table (keeping existing structure)
CREATE TABLE lump_sums (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    
    description VARCHAR(255) NOT NULL,
    amount FLOAT NOT NULL,
    target_date DATE NOT NULL,
    lump_sum_type VARCHAR(50),
    inflation_adjusted VARCHAR(10) DEFAULT 'yes',
    notes VARCHAR(500)
);

-- Enhanced retirement_projections table
CREATE TABLE retirement_projections (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    
    scenario_name VARCHAR(100) DEFAULT 'Base Scenario',
    retirement_age INTEGER NOT NULL,
    life_expectancy INTEGER DEFAULT 90,
    
    total_income_current FLOAT DEFAULT 0,
    total_expenses_current FLOAT DEFAULT 0,
    surplus_deficit_current FLOAT DEFAULT 0,
    
    total_income_retired FLOAT DEFAULT 0,
    total_expenses_retired FLOAT DEFAULT 0,
    surplus_deficit_retired FLOAT DEFAULT 0,
    
    required_retirement_fund FLOAT DEFAULT 0,
    current_retirement_savings FLOAT DEFAULT 0,
    additional_savings_required FLOAT DEFAULT 0,
    
    calculation_metadata JSONB
);

-- Create indexes for performance
CREATE INDEX idx_clients_email ON clients(email);
CREATE INDEX idx_family_members_client_id ON family_members(client_id);
CREATE INDEX idx_addresses_client_id ON addresses(client_id);
CREATE INDEX idx_addresses_family_member_id ON addresses(family_member_id);
CREATE INDEX idx_income_streams_client_id ON income_streams(client_id);
CREATE INDEX idx_expense_categories_client_id ON expense_categories(client_id);
CREATE INDEX idx_kiwisaver_accounts_client_id ON kiwisaver_accounts(client_id);
CREATE INDEX idx_kiwisaver_accounts_family_member_id ON kiwisaver_accounts(family_member_id);
CREATE INDEX idx_recurring_expenses_client_id ON recurring_expenses(client_id);
CREATE INDEX idx_financial_goals_client_id ON financial_goals(client_id);
CREATE INDEX idx_retirement_projections_client_id ON retirement_projections(client_id);

-- Insert default risk profiles based on legacy system
INSERT INTO risk_profiles (name, description, low_returns, target_returns, volatility_rating, default_if, is_active) VALUES
('Conservative', 'Low risk, capital preservation focused', 2.0, 4.0, 2, NULL, true),
('Moderate Conservative', 'Conservative with some growth potential', 2.5, 5.0, 3, '5 years short of full retirement', true),
('Balanced', 'Balanced mix of growth and income assets', 3.0, 6.5, 5, NULL, true),
('Moderate Growth', 'Growth focused with some income', 3.5, 7.5, 6, NULL, true),
('Growth', 'High growth potential, higher volatility', 4.0, 8.5, 8, NULL, true),
('Aggressive Growth', 'Maximum growth potential, high risk', 4.5, 9.5, 9, 'From retirement year', true);

-- Insert enhanced sample data
INSERT INTO clients (first_name, last_name, preferred_name, email, phone, mobile, date_of_birth, gender, marital_status, employment_status, occupation, employer, annual_income, expected_retirement_age, target_retirement_income, current_net_worth, monthly_surplus, is_active) VALUES
('John', 'Smith', 'Johnny', 'john.smith@email.com', '+64 9 123 4567', '+64 21 123 4567', '1980-05-15', 'Male', 'Married', 'EMPLOYED', 'Software Engineer', 'Tech Corp Ltd', 95000, 65, 60000, 150000, 1200, true),
('Sarah', 'Johnson', NULL, 'sarah.j@email.com', '+64 9 987 6543', '+64 21 987 6543', '1985-08-22', 'Female', 'Married', 'EMPLOYED', 'Marketing Manager', 'Marketing Plus', 75000, 65, 50000, 80000, 800, true);

INSERT INTO family_members (client_id, first_name, last_name, date_of_birth, gender, relationship_type, is_dependent, employment_status, occupation, annual_income, kiwisaver_member, kiwisaver_contribution_rate, email, is_active) VALUES
(1, 'Jane', 'Smith', '1982-03-10', 'Female', 'spouse', false, 'EMPLOYED', 'Teacher', 68000, true, 4, 'jane.smith@email.com', true),
(1, 'Tom', 'Smith', '2010-07-25', 'Male', 'child', true, NULL, 'Student', 0, false, 0, NULL, true),
(1, 'Emma', 'Smith', '2012-11-15', 'Female', 'child', true, NULL, 'Student', 0, false, 0, NULL, true),
(2, 'Michael', 'Johnson', '1983-12-05', 'Male', 'spouse', false, 'EMPLOYED', 'Accountant', 72000, true, 3, 'michael.j@email.com', true);

INSERT INTO addresses (client_id, address_type, street_address, suburb, city, postcode, is_primary) VALUES
(1, 'residential', '123 Main Street', 'Ponsonby', 'Auckland', '1011', true),
(2, 'residential', '456 Queen Street', 'CBD', 'Auckland', '1010', true);

INSERT INTO income_streams (client_id, family_member_id, description, income_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes) VALUES
(1, NULL, 'Software Engineer Salary', 'EMPLOYMENT', 'ANNUALLY', 95000, 100000, 0, 'yes', 'Primary income'),
(1, 1, 'Teaching Salary', 'EMPLOYMENT', 'ANNUALLY', 68000, 72000, 0, 'yes', 'Spouse income'),
(1, NULL, 'Investment Portfolio Dividends', 'INVESTMENT', 'ANNUALLY', 8000, 12000, 15000, 'yes', 'Share dividends'),
(2, NULL, 'Marketing Manager Salary', 'EMPLOYMENT', 'ANNUALLY', 75000, 80000, 0, 'yes', 'Primary income'),
(2, 4, 'Accounting Services', 'EMPLOYMENT', 'ANNUALLY', 72000, 75000, 0, 'yes', 'Spouse income');

INSERT INTO expense_categories (client_id, description, expense_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes) VALUES
(1, 'Mortgage Payment', 'ACCOMMODATION', 'MONTHLY', 2500, 2500, 0, 'no', 'Will be paid off by retirement'),
(1, 'Groceries & Food', 'LIVING', 'MONTHLY', 800, 850, 750, 'yes', 'Regular living expenses'),
(1, 'Utilities & Internet', 'LIVING', 'MONTHLY', 350, 400, 380, 'yes', 'Power, water, internet'),
(1, 'Insurance Premiums', 'INSURANCE', 'MONTHLY', 450, 500, 400, 'yes', 'Health, life, and home insurance'),
(1, 'Entertainment & Dining', 'DISCRETIONARY', 'MONTHLY', 600, 650, 800, 'yes', 'Restaurants, hobbies, entertainment'),
(1, 'Transport Costs', 'LIVING', 'MONTHLY', 400, 450, 300, 'yes', 'Petrol, maintenance, public transport'),
(2, 'Rent Payment', 'ACCOMMODATION', 'MONTHLY', 1800, 1900, 1200, 'yes', 'Monthly rent payment'),
(2, 'Groceries & Household', 'LIVING', 'MONTHLY', 600, 650, 600, 'yes', 'Food and household items'),
(2, 'Utilities', 'LIVING', 'MONTHLY', 250, 280, 270, 'yes', 'Basic utilities');

INSERT INTO kiwisaver_accounts (client_id, family_member_id, provider_name, current_balance, contribution_rate, employer_contribution_rate, voluntary_contributions, maturity_age, already_in_kiwisaver, use_in_retirement_summary) VALUES
(1, 1, 'ANZ KiwiSaver', 45000, 4.0, 3.0, 1000, 65, true, true),
(2, 4, 'ASB KiwiSaver', 32000, 3.0, 3.0, 500, 65, true, true);

INSERT INTO recurring_expenses (client_id, name, description, amount, frequency, start_year, end_year, trigger_family_member_id, start_age, end_age, inflation_adjusted, notes) VALUES
(1, 'Children Education Fund', 'University education costs for children', 25000, 'ANNUALLY', 8, 12, 2, 18, 22, true, 'Estimated university costs per child'),
(1, 'Family Holiday Fund', 'Annual family vacation savings', 8000, 'ANNUALLY', 1, 20, NULL, NULL, NULL, true, 'Annual holiday budget');

INSERT INTO financial_goals (client_id, goal_name, goal_type, target_amount, target_date, current_savings, monthly_contribution, priority, description, is_active) VALUES
(1, 'Comfortable Retirement', 'retirement', 800000, '2045-05-15', 150000, 800, 1, 'Accumulate sufficient funds for comfortable retirement lifestyle', true),
(1, 'Children Education Fund', 'education', 100000, '2028-01-01', 25000, 400, 2, 'Save for children university education', true),
(2, 'First Home Deposit', 'property', 120000, '2026-12-31', 40000, 1000, 1, 'Save deposit for first home purchase', true);