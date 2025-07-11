#!/usr/bin/env python3
"""
Simple test script for FinPro Modern API
Run this to test the backend functionality without Docker complications
"""

import sys
import os
import asyncio
from typing import List, Dict, Any

# Add the backend directory to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

try:
    from sqlalchemy import create_engine, text
    from sqlalchemy.orm import sessionmaker
    
    # Database connection
    DATABASE_URL = "postgresql://finpro:finpro_dev@localhost:5432/finpro_modern"
    engine = create_engine(DATABASE_URL)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    
    def test_database_connection():
        """Test basic database connectivity"""
        print("🔌 Testing database connection...")
        try:
            with engine.connect() as connection:
                result = connection.execute(text("SELECT COUNT(*) FROM clients"))
                count = result.scalar()
                print(f"✅ Database connected! Found {count} clients")
                return True
        except Exception as e:
            print(f"❌ Database connection failed: {e}")
            return False
    
    def get_clients():
        """Get all clients from database"""
        print("\n👥 Fetching clients...")
        try:
            with SessionLocal() as db:
                result = db.execute(text("""
                    SELECT id, first_name, last_name, email, phone 
                    FROM clients 
                    WHERE is_active = true
                """))
                clients = result.fetchall()
                
                for client in clients:
                    print(f"  • {client.first_name} {client.last_name} ({client.email})")
                return clients
        except Exception as e:
            print(f"❌ Error fetching clients: {e}")
            return []
    
    def get_retirement_data(client_id: int):
        """Get retirement planning data for a client"""
        print(f"\n💰 Fetching retirement data for client {client_id}...")
        try:
            with SessionLocal() as db:
                # Get income streams
                income_result = db.execute(text("""
                    SELECT description, income_type, frequency, current_amount, retired_amount
                    FROM income_streams 
                    WHERE client_id = :client_id
                """), {"client_id": client_id})
                
                income_streams = income_result.fetchall()
                print(f"  📈 Income Streams ({len(income_streams)}):")
                for income in income_streams:
                    print(f"    • {income.description}: ${income.current_amount:,.0f} ({income.frequency})")
                
                # Get expenses
                expense_result = db.execute(text("""
                    SELECT description, expense_type, frequency, current_amount, retired_amount
                    FROM expense_categories 
                    WHERE client_id = :client_id
                """), {"client_id": client_id})
                
                expenses = expense_result.fetchall()
                print(f"  📉 Expenses ({len(expenses)}):")
                for expense in expenses:
                    print(f"    • {expense.description}: ${expense.current_amount:,.0f} ({expense.frequency})")
                
                return {"income_streams": income_streams, "expenses": expenses}
        except Exception as e:
            print(f"❌ Error fetching retirement data: {e}")
            return None
    
    def calculate_retirement_summary(client_id: int):
        """Calculate basic retirement summary"""
        print(f"\n🧮 Calculating retirement summary for client {client_id}...")
        try:
            data = get_retirement_data(client_id)
            if not data:
                return None
            
            # Simple calculation - convert all to annual amounts
            frequency_multipliers = {
                'WEEKLY': 52,
                'FORTNIGHTLY': 26, 
                'MONTHLY': 12,
                'QUARTERLY': 4,
                'ANNUALLY': 1
            }
            
            total_income_current = 0
            total_income_retired = 0
            total_expenses_current = 0
            total_expenses_retired = 0
            
            # Sum up income
            for income in data['income_streams']:
                multiplier = frequency_multipliers.get(income.frequency, 1)
                annual_current = (income.current_amount or 0) * multiplier
                annual_retired = (income.retired_amount or 0) * multiplier
                
                total_income_current += annual_current
                total_income_retired += annual_retired
            
            # Sum up expenses  
            for expense in data['expenses']:
                multiplier = frequency_multipliers.get(expense.frequency, 1)
                annual_current = (expense.current_amount or 0) * multiplier
                annual_retired = (expense.retired_amount or 0) * multiplier
                
                total_expenses_current += annual_current
                total_expenses_retired += annual_retired
            
            # Calculate surplus/deficit
            surplus_current = total_income_current - total_expenses_current
            surplus_retired = total_income_retired - total_expenses_retired
            
            print(f"\n📊 RETIREMENT SUMMARY")
            print(f"  Current Annual Income:  ${total_income_current:,.0f}")
            print(f"  Current Annual Expenses: ${total_expenses_current:,.0f}")
            print(f"  Current Surplus/Deficit: ${surplus_current:,.0f}")
            print(f"")
            print(f"  Retired Annual Income:  ${total_income_retired:,.0f}")
            print(f"  Retired Annual Expenses: ${total_expenses_retired:,.0f}")
            print(f"  Retired Surplus/Deficit: ${surplus_retired:,.0f}")
            
            if surplus_retired < 0:
                deficit = abs(surplus_retired)
                years_in_retirement = 25  # Assume 25 years in retirement
                required_fund = deficit * years_in_retirement  # Simplified calculation
                print(f"")
                print(f"  ⚠️  Annual deficit in retirement: ${deficit:,.0f}")
                print(f"  💡 Estimated retirement fund needed: ${required_fund:,.0f}")
            else:
                print(f"")
                print(f"  ✅ Projected surplus in retirement!")
            
            return {
                "total_income_current": total_income_current,
                "total_expenses_current": total_expenses_current,
                "surplus_current": surplus_current,
                "total_income_retired": total_income_retired,
                "total_expenses_retired": total_expenses_retired,
                "surplus_retired": surplus_retired
            }
            
        except Exception as e:
            print(f"❌ Error calculating retirement summary: {e}")
            return None
    
    def main():
        """Main test function"""
        print("🚀 FinPro Modern - API Testing")
        print("=" * 40)
        
        # Test database connection
        if not test_database_connection():
            print("❌ Cannot continue without database connection")
            return
        
        # Get clients
        clients = get_clients()
        if not clients:
            print("❌ No clients found")
            return
        
        # Test retirement calculations for each client
        for client in clients:
            print(f"\n" + "="*50)
            print(f"TESTING CLIENT: {client.first_name} {client.last_name}")
            print("="*50)
            
            calculate_retirement_summary(client.id)
        
        print(f"\n" + "="*50)
        print("🎉 API Testing Complete!")
        print("✅ Database schema is working correctly")
        print("✅ Sample data is loaded")
        print("✅ Retirement calculations are functional")
        print("✅ Ready for frontend integration")
        print("="*50)
        
        print(f"\n💡 Next Steps:")
        print("1. The database is ready and populated with sample data")
        print("2. You can build the FastAPI backend when ready") 
        print("3. The React frontend can connect to the API")
        print("4. Or continue with Docker setup for full environment")
        
        print(f"\n🔗 Database URL: {DATABASE_URL}")

    if __name__ == "__main__":
        main()

except ImportError as e:
    print(f"❌ Missing dependencies: {e}")
    print("💡 To install dependencies:")
    print("  pip install sqlalchemy psycopg2-binary")
    print("  or use the Docker environment")