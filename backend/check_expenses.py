#!/usr/bin/env python3
"""
Check database for expenses and migration status
"""

import os
import sys
from datetime import datetime

# Add the backend directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.core.database import SessionLocal
from sqlalchemy import text

def check_expenses():
    """Check for expenses in the database"""
    db = SessionLocal()
    
    try:
        print("🔍 Checking database for expenses...")
        print("=" * 60)
        
        # Check alembic version to see if migration ran
        print("\n1. Checking Alembic migration status:")
        try:
            result = db.execute(text("SELECT version_num FROM alembic_version"))
            versions = result.fetchall()
            if versions:
                print(f"   Current migration version: {versions[0][0]}")
            else:
                print("   No migration version found in alembic_version table")
        except Exception as e:
            print(f"   Error checking alembic version: {e}")
        
        # Check expense_groups table
        print("\n2. Checking expense_groups table:")
        try:
            result = db.execute(text("SELECT COUNT(*) FROM expense_groups"))
            count = result.scalar()
            print(f"   Total expense groups: {count}")
            
            # Show some expense groups
            result = db.execute(text("SELECT id, name, firm_id FROM expense_groups LIMIT 5"))
            groups = result.fetchall()
            if groups:
                print("   Sample expense groups:")
                for group in groups:
                    print(f"     - {group[1]} (firm_id: {group[2]})")
        except Exception as e:
            print(f"   Error checking expense_groups: {e}")
        
        # Check expense_templates table
        print("\n3. Checking expense_templates table:")
        try:
            result = db.execute(text("SELECT COUNT(*) FROM expense_templates"))
            count = result.scalar()
            print(f"   Total expense templates: {count}")
            
            # Show some templates
            result = db.execute(text("""
                SELECT et.name, eg.name as group_name, et.firm_id 
                FROM expense_templates et
                JOIN expense_groups eg ON et.expense_group_id = eg.id
                LIMIT 5
            """))
            templates = result.fetchall()
            if templates:
                print("   Sample expense templates:")
                for template in templates:
                    print(f"     - {template[0]} (Group: {template[1]}, firm_id: {template[2]})")
        except Exception as e:
            print(f"   Error checking expense_templates: {e}")
        
        # Check expense_categories table (client expenses)
        print("\n4. Checking expense_categories table (client expenses):")
        try:
            result = db.execute(text("SELECT COUNT(*) FROM expense_categories"))
            total_count = result.scalar()
            print(f"   Total expense categories: {total_count}")
            
            # Count expenses by client
            result = db.execute(text("""
                SELECT c.id, c.first_name, c.last_name, COUNT(ec.id) as expense_count
                FROM clients c
                LEFT JOIN expense_categories ec ON c.id = ec.client_id
                WHERE c.is_active = true
                GROUP BY c.id, c.first_name, c.last_name
                ORDER BY c.id
            """))
            client_expenses = result.fetchall()
            
            print(f"\n   Expenses per client:")
            for client in client_expenses:
                print(f"     - Client {client[0]}: {client[1]} {client[2]} - {client[3]} expenses")
            
            # Show some sample expenses
            result = db.execute(text("""
                SELECT ec.description, ec.expense_type, ec.frequency, 
                       ec.current_amount, c.first_name, c.last_name,
                       ec.template_id, ec.expense_group_id
                FROM expense_categories ec
                JOIN clients c ON ec.client_id = c.id
                LIMIT 10
            """))
            expenses = result.fetchall()
            if expenses:
                print("\n   Sample client expenses:")
                for expense in expenses:
                    print(f"     - {expense[0]} ({expense[1]}, {expense[2]}): ${expense[3]:.2f}")
                    print(f"       Client: {expense[4]} {expense[5]}")
                    print(f"       Template ID: {expense[6]}, Group ID: {expense[7]}")
        except Exception as e:
            print(f"   Error checking expense_categories: {e}")
        
        # Check clients without expenses
        print("\n5. Checking for clients without expenses:")
        try:
            result = db.execute(text("""
                SELECT c.id, c.first_name, c.last_name, c.firm_id
                FROM clients c
                LEFT JOIN expense_categories ec ON c.id = ec.client_id
                WHERE c.is_active = true AND ec.id IS NULL
            """))
            clients_without_expenses = result.fetchall()
            
            if clients_without_expenses:
                print(f"   Found {len(clients_without_expenses)} clients without expenses:")
                for client in clients_without_expenses:
                    print(f"     - Client {client[0]}: {client[1]} {client[2]} (firm_id: {client[3]})")
            else:
                print("   All active clients have expenses!")
        except Exception as e:
            print(f"   Error checking clients without expenses: {e}")
        
        print("\n" + "=" * 60)
        
    except Exception as e:
        print(f"\n❌ Error checking database: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    check_expenses()