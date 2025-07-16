#!/usr/bin/env python3
"""
Setup FinPro database with demo data
Run this script to create a clean database with demo users and clients
"""

import os
import sys
from datetime import datetime, date, timedelta
from passlib.context import CryptContext

# Add the backend directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.core.database import engine, SessionLocal, Base
from app.models import (
    Firm, User, Client, RiskProfile, IncomeStream, ExpenseCategory,
    FirmSettings, TemplateCategory, UserRoleEnum, RiskProfileEnum,
    EmploymentStatusEnum
)
from app.models.firm import FirmStatusEnum
from app.models.financial import IncomeTypeEnum, ExpenseTypeEnum, FrequencyEnum

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def create_database():
    """Drop and recreate all tables"""
    print("🗑️  Dropping existing tables...")
    Base.metadata.drop_all(bind=engine)
    
    print("🏗️  Creating new tables...")
    Base.metadata.create_all(bind=engine)
    print("✅ Database schema created!")

def create_demo_data():
    """Create demo firm, users, and clients"""
    db = SessionLocal()
    
    try:
        # 1. Create Demo Firm
        print("\n📢 Creating demo firm...")
        demo_firm = Firm(
            name="Demo Financial Advisers",
            trading_name="Demo FA",
            email="demo@finpro.co.nz",
            phone="09-123-4567",
            status=FirmStatusEnum.ACTIVE,
            kiwisaver_enabled=True,
            retirement_planning_enabled=True,
            investment_tracking_enabled=True,
            client_portal_enabled=False
        )
        db.add(demo_firm)
        db.commit()
        
        # 2. Create Firm Settings
        print("⚙️  Creating firm settings...")
        firm_settings = FirmSettings(
            firm_id=demo_firm.id,
            default_retirement_age=65,
            default_life_expectancy=90,
            default_inflation_rate=250,  # 2.5% as basis points
            conservative_return_rate=400,  # 4% as basis points
            balanced_return_rate=600,  # 6% as basis points
            growth_return_rate=800,  # 8% as basis points
            default_kiwisaver_contribution_rate=300,  # 3% as basis points
            default_employer_contribution_rate=300,  # 3% as basis points
            kiwisaver_tax_credit_amount=521.43,
            gst_rate=1500  # 15% as basis points
        )
        db.add(firm_settings)
        
        # 3. Create Risk Profiles
        print("📊 Creating risk profiles...")
        risk_profiles = [
            {"name": "Conservative", "risk_profile_enum": "conservative", 
             "min_score": 0, "max_score": 20, "low_returns": 3.0, "target_returns": 4.0, "high_returns": 5.0},
            {"name": "Moderate Conservative", "risk_profile_enum": "moderate_conservative",
             "min_score": 21, "max_score": 40, "low_returns": 4.0, "target_returns": 5.25, "high_returns": 6.5},
            {"name": "Balanced", "risk_profile_enum": "balanced",
             "min_score": 41, "max_score": 60, "low_returns": 5.0, "target_returns": 6.5, "high_returns": 8.0},
            {"name": "Moderate Growth", "risk_profile_enum": "moderate_growth",
             "min_score": 61, "max_score": 80, "low_returns": 6.0, "target_returns": 7.75, "high_returns": 9.5},
            {"name": "Growth", "risk_profile_enum": "growth",
             "min_score": 81, "max_score": 90, "low_returns": 7.0, "target_returns": 9.0, "high_returns": 11.0},
            {"name": "Aggressive Growth", "risk_profile_enum": "aggressive_growth",
             "min_score": 91, "max_score": 100, "low_returns": 8.0, "target_returns": 10.5, "high_returns": 13.0}
        ]
        
        for i, profile_data in enumerate(risk_profiles):
            profile = RiskProfile(
                firm_id=demo_firm.id,
                **profile_data
            )
            db.add(profile)
        
        # 4. Create Demo Users
        print("👤 Creating demo users...")
        password_hash = pwd_context.hash("password")
        
        # Admin user
        admin_user = User(
            email="admin@demo.com",
            password_hash=password_hash,
            first_name="Demo",
            last_name="Admin",
            firm_id=demo_firm.id,
            role=UserRoleEnum.FIRM_ADMIN,
            is_active=True,
            is_verified=True,
            can_create_clients=True,
            can_edit_firm_settings=True,
            can_manage_staff=True,
            can_view_all_clients=True,
            can_run_reports=True,
            can_access_assumptions=True
        )
        db.add(admin_user)
        
        # Adviser user
        adviser_user = User(
            email="adviser@demo.com",
            password_hash=password_hash,
            first_name="Jane",
            last_name="Adviser",
            firm_id=demo_firm.id,
            role=UserRoleEnum.ADVISER,
            is_active=True,
            is_verified=True,
            can_create_clients=True,
            can_view_all_clients=True,
            can_run_reports=True
        )
        db.add(adviser_user)
        
        db.commit()
        
        # 5. Create Demo Clients
        print("👨‍👩‍👧‍👦 Creating demo clients...")
        clients_data = [
            {
                "first_name": "John",
                "last_name": "Smith",
                "email": "john.smith@email.com",
                "date_of_birth": date(1975, 3, 15),
                "marital_status": "married",
                "employment_status": EmploymentStatusEnum.EMPLOYED,
                "occupation": "Software Engineer",
                "annual_income": 85000,
                "current_net_worth": 250000,
                "expected_retirement_age": 65
            },
            {
                "first_name": "Sarah",
                "last_name": "Johnson",
                "email": "sarah.johnson@email.com",
                "date_of_birth": date(1982, 7, 22),
                "marital_status": "single",
                "employment_status": EmploymentStatusEnum.EMPLOYED,
                "occupation": "Marketing Manager",
                "annual_income": 120000,
                "current_net_worth": 450000,
                "expected_retirement_age": 60
            },
            {
                "first_name": "Michael",
                "last_name": "Brown",
                "email": "m.brown@email.com",
                "date_of_birth": date(1968, 11, 8),
                "marital_status": "married",
                "employment_status": EmploymentStatusEnum.SELF_EMPLOYED,
                "occupation": "Business Owner",
                "annual_income": 95000,
                "current_net_worth": 380000,
                "expected_retirement_age": 67
            }
        ]
        
        for client_data in clients_data:
            client = Client(
                firm_id=demo_firm.id,
                created_by_user_id=admin_user.id,
                primary_adviser_id=adviser_user.id,
                **client_data
            )
            db.add(client)
            db.commit()
            
            # Add income stream
            income = IncomeStream(
                client_id=client.id,
                description="Salary",
                income_type=IncomeTypeEnum.EMPLOYMENT,
                frequency=FrequencyEnum.MONTHLY,
                current_amount=client_data["annual_income"] / 12,
                inflation_adjusted="yes"
            )
            db.add(income)
            
            # Add expenses
            expenses = [
                ("Mortgage/Rent", ExpenseTypeEnum.ACCOMMODATION, client_data["annual_income"] * 0.25 / 12),
                ("Groceries", ExpenseTypeEnum.LIVING, client_data["annual_income"] * 0.12 / 12),
                ("Utilities", ExpenseTypeEnum.LIVING, client_data["annual_income"] * 0.05 / 12),
                ("Transport", ExpenseTypeEnum.LIVING, client_data["annual_income"] * 0.10 / 12),
                ("Entertainment", ExpenseTypeEnum.DISCRETIONARY, client_data["annual_income"] * 0.08 / 12)
            ]
            
            for desc, expense_type, amount in expenses:
                expense = ExpenseCategory(
                    client_id=client.id,
                    description=desc,
                    expense_type=expense_type,
                    frequency=FrequencyEnum.MONTHLY,
                    current_amount=amount,
                    inflation_adjusted="yes"
                )
                db.add(expense)
        
        # 6. Create Template Categories
        print("📄 Creating template categories...")
        categories = [
            {"name": "Retirement Planning", "icon": "🎯", "display_order": 1},
            {"name": "Investment Advice", "icon": "📈", "display_order": 2},
            {"name": "KiwiSaver", "icon": "🥝", "display_order": 3},
            {"name": "Insurance", "icon": "🛡️", "display_order": 4},
            {"name": "Estate Planning", "icon": "🏛️", "display_order": 5}
        ]
        
        for cat_data in categories:
            category = TemplateCategory(**cat_data)
            db.add(category)
        
        db.commit()
        
        print("\n✅ Demo data created successfully!")
        print("\n📧 Login Credentials:")
        print("=" * 40)
        print("Admin User:")
        print("  Email: admin@demo.com")
        print("  Password: password")
        print("\nAdviser User:")
        print("  Email: adviser@demo.com")
        print("  Password: password")
        print("=" * 40)
        
    except Exception as e:
        print(f"\n❌ Error creating demo data: {e}")
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    print("🚀 Setting up FinPro Demo Database")
    print("=" * 40)
    
    create_database()
    create_demo_data()
    
    print("\n🎉 Setup complete! You can now login to FinPro.")