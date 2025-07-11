-- Sample data for testing
INSERT INTO clients (first_name, last_name, email, phone, date_of_birth, is_active, created_at, updated_at) VALUES
('John', 'Smith', 'john.smith@email.com', '+64 21 123 4567', '1980-05-15', true, NOW(), NOW()),
('Sarah', 'Johnson', 'sarah.j@email.com', '+64 21 987 6543', '1985-08-22', true, NOW(), NOW());

INSERT INTO family_members (client_id, first_name, last_name, date_of_birth, relationship_type, is_dependent, created_at, updated_at) VALUES
(1, 'Jane', 'Smith', '1982-03-10', 'spouse', false, NOW(), NOW()),
(1, 'Tom', 'Smith', '2010-07-25', 'child', true, NOW(), NOW()),
(2, 'Michael', 'Johnson', '1983-12-05', 'spouse', false, NOW(), NOW());

INSERT INTO income_streams (client_id, family_member_id, description, income_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes, created_at, updated_at) VALUES
(1, NULL, 'Software Engineer Salary', 'EMPLOYMENT', 'ANNUALLY', 95000, 100000, 0, 'yes', 'Primary income', NOW(), NOW()),
(1, 1, 'Marketing Manager Salary', 'EMPLOYMENT', 'ANNUALLY', 75000, 80000, 0, 'yes', 'Spouse income', NOW(), NOW()),
(1, NULL, 'Investment Portfolio', 'INVESTMENT', 'ANNUALLY', 12000, 15000, 25000, 'yes', 'Dividend income', NOW(), NOW()),
(2, NULL, 'Teacher Salary', 'EMPLOYMENT', 'ANNUALLY', 65000, 70000, 0, 'yes', 'Primary income', NOW(), NOW());

INSERT INTO expense_categories (client_id, description, expense_type, frequency, current_amount, future_amount, retired_amount, inflation_adjusted, notes, created_at, updated_at) VALUES
(1, 'Mortgage Payment', 'ACCOMMODATION', 'MONTHLY', 2500, 2500, 0, 'no', 'Will be paid off by retirement', NOW(), NOW()),
(1, 'Groceries & Food', 'LIVING', 'MONTHLY', 800, 850, 750, 'yes', 'Regular living expenses', NOW(), NOW()),
(1, 'Utilities', 'LIVING', 'MONTHLY', 350, 400, 380, 'yes', 'Power, water, internet', NOW(), NOW()),
(1, 'Insurance', 'INSURANCE', 'MONTHLY', 450, 500, 400, 'yes', 'Health and life insurance', NOW(), NOW()),
(1, 'Entertainment', 'DISCRETIONARY', 'MONTHLY', 600, 650, 800, 'yes', 'Dining out, hobbies', NOW(), NOW()),
(2, 'Rent', 'ACCOMMODATION', 'MONTHLY', 1800, 1900, 1200, 'yes', 'Monthly rent payment', NOW(), NOW()),
(2, 'Groceries', 'LIVING', 'MONTHLY', 600, 650, 600, 'yes', 'Food and household items', NOW(), NOW());