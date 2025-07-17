#!/usr/bin/env python3
"""
Reset database and seed with test clients and family members
"""

import sys
import os
from datetime import datetime, date
from decimal import Decimal

# Add the backend directory to the Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import text
from app.core.database import SessionLocal, engine
from app.models import (
    User, Firm, Client, FamilyMember, Address, 
    ExpenseGroup, ExpenseTemplate, ExpenseCategory,
    RiskProfile, RiskProfileEnum
)
from passlib.context import CryptContext

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def reset_database():
    """Drop all data and recreate with test data"""
    db = SessionLocal()
    
    try:
        print("🗑️  Clearing existing data...")
        
        # Delete in order of dependencies (most dependent first)
        tables_to_delete = [
            "expense_categories",
            "expense_templates", 
            "expense_groups",
            "risk_assessment_responses",
            "client_risk_assessments",
            "kiwisaver_accounts",
            "income_streams",
            "lump_sums",
            "recurring_expenses",
            "client_investment_holdings",
            "investment_planning_sessions",  # Add this before client_portfolios
            "client_portfolios",
            "family_members",
            "addresses",
            "clients",
            "audit_logs",  # Add audit logs before users
            "user_sessions",  # Add user sessions before users
            "risk_profiles"
        ]
        
        for table in tables_to_delete:
            try:
                db.execute(text(f"DELETE FROM {table}"))
                db.commit()  # Commit after each successful delete
                print(f"  ✓ Cleared {table}")
            except Exception as e:
                db.rollback()  # Rollback on error
                if "does not exist" not in str(e):
                    print(f"  ⚠️  Warning clearing {table}: {type(e).__name__}")
        
        # Special deletes with conditions
        try:
            db.execute(text("DELETE FROM risk_questions"))  # Clear questions first
            db.execute(text("DELETE FROM risk_questionnaires"))  # Then questionnaires
            db.execute(text("DELETE FROM users WHERE email != 'admin@example.com'"))  # Keep admin
            db.execute(text("DELETE FROM firms WHERE id > 1"))  # Keep first firm
            db.commit()
        except Exception as e:
            db.rollback()
            print(f"  ⚠️  Warning with user/firm cleanup: {e}")
        print("✅ Database cleared")
        
        # Get the demo firm
        firm = db.query(Firm).first()
        if not firm:
            print("❌ No firm found - run setup_demo_database.py first")
            return
            
        print(f"📁 Using firm: {firm.name}")
        
        # Create test adviser if doesn't exist
        adviser = db.query(User).filter(User.email == "adviser@example.com").first()
        if not adviser:
            adviser = User(
                firm_id=firm.id,
                email="adviser@example.com",
                password_hash=pwd_context.hash("password123"),
                first_name="Test",
                last_name="Adviser",
                role="ADVISER",
                is_active=True,
                is_verified=True
            )
            db.add(adviser)
            db.flush()
            print("👤 Created test adviser")
        
        # Create test clients with family members
        test_clients = [
            {
                "client": {
                    "first_name": "John",
                    "last_name": "Smith",
                    "preferred_name": "John & Sarah",
                    "email": "smithfamily@example.com",
                    "phone": "021-555-1234",
                    "date_of_birth": date(1975, 3, 15),
                    "gender": "male",
                    "marital_status": "married",
                    "employment_status": "EMPLOYED",
                    "occupation": "Software Engineer",
                    "employer": "Tech Corp Ltd",
                    "annual_income": 120000,
                    "expected_retirement_age": 65,
                    "primary_adviser_id": adviser.id
                },
                "family_members": [
                    {
                        "first_name": "Sarah",
                        "last_name": "Smith",
                        "relationship_type": "spouse",
                        "date_of_birth": date(1977, 7, 22),
                        "gender": "female",
                        "is_dependent": False,
                        "occupation": "Teacher",
                        "annual_income": 75000
                    },
                    {
                        "first_name": "Emma",
                        "last_name": "Smith",
                        "relationship_type": "child",
                        "date_of_birth": date(2010, 11, 5),
                        "gender": "female",
                        "is_dependent": True
                    },
                    {
                        "first_name": "James",
                        "last_name": "Smith",
                        "relationship_type": "child",
                        "date_of_birth": date(2013, 4, 18),
                        "gender": "male",
                        "is_dependent": True
                    }
                ],
                "address": {
                    "street_address": "123 Main Street",
                    "suburb": "Mount Eden",
                    "city": "Auckland",
                    "postcode": "1024",
                    "country": "New Zealand",
                    "address_type": "residential"
                }
            },
            {
                "client": {
                    "first_name": "Michael",
                    "last_name": "Johnson",
                    "preferred_name": "Mike & Lisa",
                    "email": "johnson@example.com",
                    "phone": "022-555-5678",
                    "date_of_birth": date(1980, 8, 10),
                    "gender": "male",
                    "marital_status": "married",
                    "employment_status": "SELF_EMPLOYED",
                    "occupation": "Business Owner",
                    "employer": "Johnson Consulting Ltd",
                    "annual_income": 180000,
                    "expected_retirement_age": 60,
                    "primary_adviser_id": adviser.id
                },
                "family_members": [
                    {
                        "first_name": "Lisa",
                        "last_name": "Johnson",
                        "relationship_type": "spouse",
                        "date_of_birth": date(1982, 2, 28),
                        "gender": "female",
                        "is_dependent": False,
                        "occupation": "Marketing Manager",
                        "annual_income": 95000
                    },
                    {
                        "first_name": "Oliver",
                        "last_name": "Johnson",
                        "relationship_type": "child",
                        "date_of_birth": date(2015, 6, 12),
                        "gender": "male",
                        "is_dependent": True
                    }
                ],
                "address": {
                    "street_address": "456 Queen Street",
                    "suburb": "Ponsonby",
                    "city": "Auckland",
                    "postcode": "1011",
                    "country": "New Zealand",
                    "address_type": "residential"
                }
            },
            {
                "client": {
                    "first_name": "Robert",
                    "last_name": "Williams",
                    "preferred_name": "Bob",
                    "email": "bob.williams@example.com",
                    "phone": "027-555-9012",
                    "date_of_birth": date(1965, 12, 3),
                    "gender": "male",
                    "marital_status": "divorced",
                    "employment_status": "EMPLOYED",
                    "occupation": "Financial Controller",
                    "employer": "Finance Corp",
                    "annual_income": 150000,
                    "expected_retirement_age": 67,
                    "primary_adviser_id": adviser.id
                },
                "family_members": [
                    {
                        "first_name": "Sophie",
                        "last_name": "Williams",
                        "relationship_type": "child",
                        "date_of_birth": date(2008, 9, 20),
                        "gender": "female",
                        "is_dependent": True
                    }
                ],
                "address": {
                    "street_address": "789 Park Road",
                    "suburb": "Remuera",
                    "city": "Auckland",
                    "postcode": "1050",
                    "country": "New Zealand",
                    "address_type": "residential"
                }
            }
        ]
        
        # Create clients
        for client_data in test_clients:
            # Create client
            client = Client(
                firm_id=firm.id,
                created_by_user_id=adviser.id,
                **client_data["client"]
            )
            db.add(client)
            db.flush()
            
            # Create address
            address = Address(
                client_id=client.id,
                **client_data["address"]
            )
            db.add(address)
            
            # Create family members
            for fm_data in client_data["family_members"]:
                family_member = FamilyMember(
                    client_id=client.id,
                    **fm_data
                )
                db.add(family_member)
            
            print(f"✅ Created client: {client.first_name} {client.last_name} with {len(client_data['family_members'])} family members")
        
        db.commit()
        
        # Now run the expense group seeding
        print("\n📊 Setting up expense categories...")
        from app.scripts.seed_expense_groups import seed_expense_groups_and_templates
        seed_expense_groups_and_templates()
        
        # And populate client expenses
        print("\n💰 Populating client expenses...")
        from app.scripts.update_client_expenses import update_client_expenses
        update_client_expenses()
        
        print("\n✨ Database reset complete!")
        print("📝 Test clients created:")
        print("   - John and Sarah Smith (2 children)")
        print("   - Michael and Lisa Johnson (1 child)")
        print("   - Robert Williams (1 child)")
        print("\n🔑 Login credentials:")
        print("   - Admin: admin@demo.com / password123")
        print("   - Adviser: adviser@example.com / password123")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    reset_database()