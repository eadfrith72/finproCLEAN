-- FinPro Modern Database Schema
-- Drop existing tables if they exist
DROP TABLE IF EXISTS retirement_projections CASCADE;
DROP TABLE IF EXISTS expense_categories CASCADE;
DROP TABLE IF EXISTS income_streams CASCADE;
DROP TABLE IF EXISTS family_members CASCADE;
DROP TABLE IF EXISTS clients CASCADE;

-- Drop existing types
DROP TYPE IF EXISTS income_type_enum CASCADE;
DROP TYPE IF EXISTS frequency_enum CASCADE;
DROP TYPE IF EXISTS expense_type_enum CASCADE;

-- Create enums
CREATE TYPE income_type_enum AS ENUM ('EMPLOYMENT', 'INVESTMENT', 'PENSION', 'BUSINESS', 'OTHER');
CREATE TYPE frequency_enum AS ENUM ('WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'QUARTERLY', 'ANNUALLY');
CREATE TYPE expense_type_enum AS ENUM ('LIVING', 'ACCOMMODATION', 'DISCRETIONARY', 'FINANCIAL', 'EDUCATION', 'INSURANCE', 'OTHER');

-- Create clients table
CREATE TABLE clients (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20),
    date_of_birth DATE,
    is_active BOOLEAN DEFAULT TRUE
);

-- Create family_members table
CREATE TABLE family_members (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    date_of_birth DATE,
    relationship_type VARCHAR(50),
    is_dependent BOOLEAN DEFAULT FALSE
);

-- Create income_streams table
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

-- Create expense_categories table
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

-- Create retirement_projections table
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

-- Create indexes
CREATE INDEX idx_clients_email ON clients(email);
CREATE INDEX idx_family_members_client_id ON family_members(client_id);
CREATE INDEX idx_income_streams_client_id ON income_streams(client_id);
CREATE INDEX idx_expense_categories_client_id ON expense_categories(client_id);
CREATE INDEX idx_retirement_projections_client_id ON retirement_projections(client_id);

-- Insert sample data
INSERT INTO clients (first_name, last_name, email, phone, date_of_birth, is_active) VALUES
('John', 'Smith', 'john.smith@email.com', '+64 21 123 4567', '1980-05-15', true),
('Sarah', 'Johnson', 'sarah.j@email.com', '+64 21 987 6543', '1985-08-22', true);

INSERT INTO family_members (client_id, first_name, last_name, date_of_birth, relationship_type, is_dependent) VALUES
(1, 'Jane', 'Smith', '1982-03-10', 'spouse', false),
(1, 'Tom', 'Smith', '2010-07-25', 'child', true),
(2, 'Michael', 'Johnson', '1983-12-05', 'spouse', false);

INSERT INTO income_streams (client_id, family_member_id, description, income_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes) VALUES
(1, NULL, 'Software Engineer Salary', 'EMPLOYMENT', 'ANNUALLY', 95000, 100000, 0, 'yes', 'Primary income'),
(1, 1, 'Marketing Manager Salary', 'EMPLOYMENT', 'ANNUALLY', 75000, 80000, 0, 'yes', 'Spouse income'),
(1, NULL, 'Investment Portfolio', 'INVESTMENT', 'ANNUALLY', 12000, 15000, 25000, 'yes', 'Dividend income'),
(2, NULL, 'Teacher Salary', 'EMPLOYMENT', 'ANNUALLY', 65000, 70000, 0, 'yes', 'Primary income');

INSERT INTO expense_categories (client_id, description, expense_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes) VALUES
(1, 'Mortgage Payment', 'ACCOMMODATION', 'MONTHLY', 2500, 2500, 0, 'no', 'Will be paid off by retirement'),
(1, 'Groceries & Food', 'LIVING', 'MONTHLY', 800, 850, 750, 'yes', 'Regular living expenses'),
(1, 'Utilities', 'LIVING', 'MONTHLY', 350, 400, 380, 'yes', 'Power, water, internet'),
(1, 'Insurance', 'INSURANCE', 'MONTHLY', 450, 500, 400, 'yes', 'Health and life insurance'),
(1, 'Entertainment', 'DISCRETIONARY', 'MONTHLY', 600, 650, 800, 'yes', 'Dining out, hobbies'),
(2, 'Rent', 'ACCOMMODATION', 'MONTHLY', 1800, 1900, 1200, 'yes', 'Monthly rent payment'),
(2, 'Groceries', 'LIVING', 'MONTHLY', 600, 650, 600, 'yes', 'Food and household items');