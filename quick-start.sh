#!/bin/bash

echo "🚀 FinPro Modern - Quick Database Setup"
echo "======================================"

# Create the tables directly in PostgreSQL
echo "📊 Creating database schema..."
docker exec finpro-modern-postgres-1 psql -U finpro -d finpro_modern << 'EOF'
-- Create tables
CREATE TABLE IF NOT EXISTS clients (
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

CREATE TABLE IF NOT EXISTS family_members (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    date_of_birth DATE,
    relationship_type VARCHAR(50),
    is_dependent BOOLEAN DEFAULT FALSE
);

CREATE TYPE income_type_enum AS ENUM ('EMPLOYMENT', 'INVESTMENT', 'PENSION', 'BUSINESS', 'OTHER');
CREATE TYPE frequency_enum AS ENUM ('WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'QUARTERLY', 'ANNUALLY');
CREATE TYPE expense_type_enum AS ENUM ('LIVING', 'ACCOMMODATION', 'DISCRETIONARY', 'FINANCIAL', 'EDUCATION', 'INSURANCE', 'OTHER');

CREATE TABLE IF NOT EXISTS income_streams (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id),
    family_member_id INTEGER REFERENCES family_members(id),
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

CREATE TABLE IF NOT EXISTS expense_categories (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id),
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

CREATE TABLE IF NOT EXISTS retirement_projections (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    client_id INTEGER REFERENCES clients(id),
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
EOF

echo "✅ Database schema created!"

# Insert sample data
echo "📝 Adding sample data..."
docker exec finpro-modern-postgres-1 psql -U finpro -d finpro_modern << 'EOF'
-- Sample clients
INSERT INTO clients (first_name, last_name, email, phone, date_of_birth, is_active) VALUES
('John', 'Smith', 'john.smith@email.com', '+64 21 123 4567', '1980-05-15', true),
('Sarah', 'Johnson', 'sarah.j@email.com', '+64 21 987 6543', '1985-08-22', true);

-- Sample family members
INSERT INTO family_members (client_id, first_name, last_name, date_of_birth, relationship_type, is_dependent) VALUES
(1, 'Jane', 'Smith', '1982-03-10', 'spouse', false),
(1, 'Tom', 'Smith', '2010-07-25', 'child', true),
(2, 'Michael', 'Johnson', '1983-12-05', 'spouse', false);

-- Sample income streams
INSERT INTO income_streams (client_id, family_member_id, description, income_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes) VALUES
(1, NULL, 'Software Engineer Salary', 'EMPLOYMENT', 'ANNUALLY', 95000, 100000, 0, 'yes', 'Primary income'),
(1, 1, 'Marketing Manager Salary', 'EMPLOYMENT', 'ANNUALLY', 75000, 80000, 0, 'yes', 'Spouse income'),
(1, NULL, 'Investment Portfolio', 'INVESTMENT', 'ANNUALLY', 12000, 15000, 25000, 'yes', 'Dividend income'),
(2, NULL, 'Teacher Salary', 'EMPLOYMENT', 'ANNUALLY', 65000, 70000, 0, 'yes', 'Primary income');

-- Sample expense categories
INSERT INTO expense_categories (client_id, description, expense_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes) VALUES
(1, 'Mortgage Payment', 'ACCOMMODATION', 'MONTHLY', 2500, 2500, 0, 'no', 'Will be paid off by retirement'),
(1, 'Groceries & Food', 'LIVING', 'MONTHLY', 800, 850, 750, 'yes', 'Regular living expenses'),
(1, 'Utilities', 'LIVING', 'MONTHLY', 350, 400, 380, 'yes', 'Power, water, internet'),
(1, 'Insurance', 'INSURANCE', 'MONTHLY', 450, 500, 400, 'yes', 'Health and life insurance'),
(1, 'Entertainment', 'DISCRETIONARY', 'MONTHLY', 600, 650, 800, 'yes', 'Dining out, hobbies'),
(2, 'Rent', 'ACCOMMODATION', 'MONTHLY', 1800, 1900, 1200, 'yes', 'Monthly rent payment'),
(2, 'Groceries', 'LIVING', 'MONTHLY', 600, 650, 600, 'yes', 'Food and household items');
EOF

echo "✅ Sample data loaded!"

# Verify data
echo "🔍 Verifying setup..."
echo ""
echo "Clients:"
docker exec finpro-modern-postgres-1 psql -U finpro -d finpro_modern -c "SELECT id, first_name, last_name, email FROM clients;"

echo ""
echo "Income Streams for John Smith:"
docker exec finpro-modern-postgres-1 psql -U finpro -d finpro_modern -c "SELECT description, income_type, current_amount FROM income_streams WHERE client_id = 1;"

echo ""
echo "🎉 Database is ready!"
echo ""
echo "Next steps:"
echo "1. You can now test the API endpoints manually"
echo "2. Use the backend directly with Python"
echo "3. Or continue building the full Docker environment"
echo ""
echo "Database connection: postgresql://finpro:finpro_dev@localhost:5432/finpro_modern"