"""add_default_expenses_to_clients

Revision ID: add_default_expenses_to_clients
Revises: f188acf47054
Create Date: 2025-07-16

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.sql import text
from datetime import datetime

# revision identifiers, used by Alembic.
revision: str = 'add_default_expenses_to_clients'
down_revision: Union[str, None] = 'f188acf47054'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Populate each client with default expenses based on expense templates"""
    
    conn = op.get_bind()
    
    # Get all clients with their firm_id
    clients = conn.execute(
        text("SELECT id, firm_id FROM clients WHERE is_active = true")
    ).fetchall()
    
    for client in clients:
        client_id = client.id
        firm_id = client.firm_id
        
        # Check if client already has expenses
        existing_expenses = conn.execute(
            text("SELECT COUNT(*) FROM expense_categories WHERE client_id = :client_id"),
            {"client_id": client_id}
        ).scalar()
        
        if existing_expenses > 0:
            continue  # Skip clients that already have expenses
            
        # Get all expense templates for this firm
        templates = conn.execute(
            text("""
                SELECT 
                    et.id as template_id,
                    et.expense_group_id,
                    et.name,
                    et.description,
                    et.suggested_frequency,
                    eg.name as group_name
                FROM expense_templates et
                JOIN expense_groups eg ON et.expense_group_id = eg.id
                WHERE et.firm_id = :firm_id AND et.is_active = true
                ORDER BY eg.display_order, et.display_order
            """),
            {"firm_id": firm_id}
        ).fetchall()
        
        # Map group names to expense types
        expense_type_mapping = {
            "Accommodation Spending": "ACCOMMODATION",
            "Living Spending": "LIVING",
            "Education Costs": "EDUCATION",
            "Financial Spending": "FINANCIAL",
            "Discretionary Spending": "DISCRETIONARY"
        }
        
        # Create expense entries for each template
        for template in templates:
            expense_type = expense_type_mapping.get(template.group_name, "OTHER")
            
            # Map frequency strings to enum values
            frequency_mapping = {
                "weekly": "weekly",
                "fortnightly": "fortnightly",
                "monthly": "monthly",
                "quarterly": "quarterly",
                "annually": "annually"
            }
            
            frequency = frequency_mapping.get(template.suggested_frequency, "monthly")
            
            # Insert expense category
            conn.execute(
                text("""
                    INSERT INTO expense_categories (
                        client_id,
                        expense_group_id,
                        template_id,
                        description,
                        expense_type,
                        frequency,
                        current_amount,
                        future_amount,
                        retired_amount,
                        inflation_adjusted,
                        created_at,
                        updated_at
                    ) VALUES (
                        :client_id,
                        :expense_group_id,
                        :template_id,
                        :description,
                        :expense_type,
                        :frequency,
                        0.0,
                        0.0,
                        0.0,
                        'yes',
                        :created_at,
                        :updated_at
                    )
                """),
                {
                    "client_id": client_id,
                    "expense_group_id": template.expense_group_id,
                    "template_id": template.template_id,
                    "description": template.name,
                    "expense_type": expense_type,
                    "frequency": frequency,
                    "created_at": datetime.utcnow(),
                    "updated_at": datetime.utcnow()
                }
            )


def downgrade() -> None:
    """Remove expenses that were created from templates"""
    
    conn = op.get_bind()
    
    # Delete only expense categories that have a template_id
    # This preserves any manually created expenses
    conn.execute(
        text("DELETE FROM expense_categories WHERE template_id IS NOT NULL")
    )