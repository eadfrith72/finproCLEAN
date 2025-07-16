#!/usr/bin/env python3
"""
Update existing client expenses to use the new template structure
"""

import sys
import os
from datetime import datetime

# Add the parent directory to the Python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models import ExpenseCategory, ExpenseGroup, ExpenseTemplate, Client


def update_client_expenses():
    """Update all client expenses to use the new template structure"""
    db = SessionLocal()
    
    try:
        # Get all clients
        clients = db.query(Client).filter(Client.is_active == True).all()
        
        for client in clients:
            print(f"Updating expenses for client: {client.full_name}")
            
            # Delete existing expenses for this client
            db.query(ExpenseCategory).filter(ExpenseCategory.client_id == client.id).delete()
            
            # Get all expense groups for this client's firm
            expense_groups = db.query(ExpenseGroup).filter(
                ExpenseGroup.firm_id == client.firm_id,
                ExpenseGroup.is_active == True
            ).order_by(ExpenseGroup.display_order).all()
            
            # Map group names to expense types
            expense_type_mapping = {
                "Accommodation Spending": "ACCOMMODATION",
                "Living Spending": "LIVING",
                "Education Costs": "EDUCATION",
                "Financial Spending": "FINANCIAL",
                "Discretionary Spending": "DISCRETIONARY"
            }
            
            total_expenses_added = 0
            
            for group in expense_groups:
                # Get all templates for this group
                templates = db.query(ExpenseTemplate).filter(
                    ExpenseTemplate.expense_group_id == group.id,
                    ExpenseTemplate.is_active == True
                ).order_by(ExpenseTemplate.display_order).all()
                
                expense_type = expense_type_mapping.get(group.name, "OTHER")
                
                # Create expense category for each template
                for template in templates:
                    # Map frequency strings to enum values
                    frequency_mapping = {
                        "weekly": "WEEKLY",
                        "fortnightly": "FORTNIGHTLY", 
                        "monthly": "MONTHLY",
                        "quarterly": "QUARTERLY",
                        "annually": "ANNUALLY"
                    }
                    
                    frequency = frequency_mapping.get(template.suggested_frequency, "MONTHLY")
                    
                    # Create expense category
                    expense_category = ExpenseCategory(
                        client_id=client.id,
                        expense_group_id=group.id,
                        template_id=template.id,
                        description=template.name,
                        expense_type=expense_type,
                        frequency=frequency,
                        current_amount=0.0,
                        future_amount=0.0, 
                        retired_amount=0.0,
                        inflation_adjusted='yes',
                        created_at=datetime.utcnow(),
                        updated_at=datetime.utcnow()
                    )
                    db.add(expense_category)
                    total_expenses_added += 1
                
                print(f"  Added {len(templates)} expenses for {group.name}")
            
            print(f"  Total expenses added: {total_expenses_added}")
        
        db.commit()
        print("✅ Successfully updated all client expenses with new template structure")
        
    except Exception as e:
        print(f"❌ Error updating client expenses: {e}")
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    update_client_expenses()