#!/usr/bin/env python3
"""
Seed script for default expense groups and templates
Based on old FinPro categorization structure
"""

import sys
import os

# Add the parent directory to the Python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models import ExpenseGroup, ExpenseTemplate, Firm


def seed_expense_groups_and_templates():
    """Seed default expense groups and templates for firms"""
    db = SessionLocal()
    
    try:
        # Define the expense groups and their templates based on old FinPro
        expense_groups_data = [
            {
                "name": "Accommodation Spending",
                "description": "Housing-related expenses including mortgage, rent, rates, and utilities",
                "display_order": 1,
                "icon": "🏠",
                "templates": [
                    {"name": "Mortgage", "description": "Monthly mortgage payments", "frequency": "monthly", "amount": 0},
                    {"name": "Rent", "description": "Monthly rental payments", "frequency": "monthly", "amount": 0},
                    {"name": "Rates and water", "description": "Council rates and water charges", "frequency": "annually", "amount": 0},
                    {"name": "House insurance", "description": "House insurance premiums", "frequency": "annually", "amount": 0},
                    {"name": "Contents insurance", "description": "Contents insurance premiums", "frequency": "annually", "amount": 0},
                    {"name": "Furniture and appliances", "description": "Furniture, appliances, household items", "frequency": "annually", "amount": 0},
                    {"name": "Gardens", "description": "Garden maintenance and supplies", "frequency": "annually", "amount": 0},
                ]
            },
            {
                "name": "Living Spending",
                "description": "Day-to-day living expenses including food, transport, and personal care",
                "display_order": 2,
                "icon": "🛒",
                "templates": [
                    {"name": "Education", "description": "School fees and education costs", "frequency": "annually", "amount": 0},
                    {"name": "Food", "description": "Groceries and food shopping", "frequency": "weekly", "amount": 0},
                    {"name": "Clothes", "description": "Clothing and footwear", "frequency": "annually", "amount": 0},
                    {"name": "Phone and internet", "description": "Mobile phone and internet bills", "frequency": "monthly", "amount": 0},
                    {"name": "Electricity", "description": "Electricity bills", "frequency": "monthly", "amount": 0},
                    {"name": "Gas and wood", "description": "Gas heating and wood for heating", "frequency": "monthly", "amount": 0},
                    {"name": "Vehicle running", "description": "Petrol, registration, WOF, maintenance", "frequency": "monthly", "amount": 0},
                    {"name": "Vehicle insurance", "description": "Vehicle insurance premiums", "frequency": "annually", "amount": 0},
                    {"name": "Other transport", "description": "Public transport, taxis, other transport", "frequency": "monthly", "amount": 0},
                    {"name": "Medical", "description": "Doctor visits, pharmacy, medical costs", "frequency": "monthly", "amount": 0},
                    {"name": "Housekeeper / nanny", "description": "Domestic help and childcare", "frequency": "monthly", "amount": 0},
                    {"name": "Child support", "description": "Child support payments", "frequency": "monthly", "amount": 0},
                ]
            },
            {
                "name": "Education Costs",
                "description": "Education-related expenses for family members",
                "display_order": 3,
                "icon": "📚",
                "templates": [
                    {"name": "Pre-school", "description": "Pre-school and early childhood education", "frequency": "annually", "amount": 0},
                    {"name": "Before/after school care", "description": "Before or after school care", "frequency": "annually", "amount": 0},
                    {"name": "School activities", "description": "School activities and sports", "frequency": "annually", "amount": 0},
                    {"name": "Tertiary education", "description": "Tertiary education costs", "frequency": "annually", "amount": 0},
                ]
            },
            {
                "name": "Financial Spending",
                "description": "Insurance, debt payments, and investment contributions",
                "display_order": 4,
                "icon": "💰",
                "templates": [
                    {"name": "KiwiSaver - Voluntary Savings", "description": "Voluntary KiwiSaver contributions", "frequency": "monthly", "amount": 0},
                    {"name": "LTTI", "description": "Long Term Term Insurance", "frequency": "annually", "amount": 0},
                    {"name": "Health insurance", "description": "Health insurance premiums", "frequency": "annually", "amount": 0},
                    {"name": "Bank fees", "description": "Bank account fees and charges", "frequency": "monthly", "amount": 0},
                    {"name": "Overdraft / HP interest", "description": "Overdraft and hire purchase interest", "frequency": "monthly", "amount": 0},
                    {"name": "Special savings", "description": "Special purpose savings", "frequency": "monthly", "amount": 0},
                    {"name": "Committed savings", "description": "Committed regular savings", "frequency": "monthly", "amount": 0},
                ]
            },
            {
                "name": "Discretionary Spending",
                "description": "Entertainment, travel, and lifestyle expenses",
                "display_order": 5,
                "icon": "🎬",
                "templates": [
                    {"name": "Holidays", "description": "Annual holidays and travel expenses", "frequency": "annually", "amount": 0},
                    {"name": "Eating out", "description": "Restaurants and takeaways", "frequency": "weekly", "amount": 0},
                    {"name": "Charities", "description": "Charitable donations and gifts", "frequency": "annually", "amount": 0},
                    {"name": "Sports & hobbies", "description": "Sports activities and hobbies", "frequency": "monthly", "amount": 0},
                    {"name": "Sky, magazine & paper subscriptions", "description": "TV, magazine and newspaper subscriptions", "frequency": "monthly", "amount": 0},
                    {"name": "Personal", "description": "Personal discretionary spending", "frequency": "monthly", "amount": 0},
                ]
            }
        ]
        
        # Get all firms to seed with default templates
        firms = db.query(Firm).all()
        
        for firm in firms:
            print(f"Seeding expense groups for firm: {firm.name}")
            
            # Check if firm already has expense groups
            existing_groups = db.query(ExpenseGroup).filter(ExpenseGroup.firm_id == firm.id).count()
            if existing_groups > 0:
                print(f"  Firm already has {existing_groups} expense groups, skipping")
                continue
                
            for group_data in expense_groups_data:
                # Create expense group
                expense_group = ExpenseGroup(
                    firm_id=firm.id,
                    name=group_data["name"],
                    description=group_data["description"],
                    display_order=group_data["display_order"],
                    icon=group_data["icon"],
                    is_active=True
                )
                db.add(expense_group)
                db.flush()  # Get the ID
                
                print(f"  Created group: {group_data['name']}")
                
                # Create expense templates for this group
                for i, template_data in enumerate(group_data["templates"]):
                    expense_template = ExpenseTemplate(
                        firm_id=firm.id,
                        expense_group_id=expense_group.id,
                        name=template_data["name"],
                        description=template_data["description"],
                        suggested_frequency=template_data["frequency"],
                        suggested_amount=template_data["amount"],
                        display_order=i + 1,
                        is_active=True
                    )
                    db.add(expense_template)
                    
                print(f"    Added {len(group_data['templates'])} templates")
        
        db.commit()
        print("✅ Successfully seeded expense groups and templates")
        
    except Exception as e:
        print(f"❌ Error seeding expense groups: {e}")
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_expense_groups_and_templates()