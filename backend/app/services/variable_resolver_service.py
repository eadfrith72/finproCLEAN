"""
Variable resolver service for smart document data population.
"""
import logging
from typing import Dict, Any, Optional, List, Union
from datetime import datetime, date
from decimal import Decimal
import re

from sqlalchemy.orm import Session
from sqlalchemy import inspect, or_

from app.models import (
    Client, FamilyMember, Firm, User, Address,
    IncomeStream, ExpenseCategory, KiwiSaverAccount,
    RiskProfile, ClientRiskAssessment,
    PersonalTaxRate, FirmSettings
)
from app.models.document import DocumentVariable

logger = logging.getLogger(__name__)


class VariableResolverService:
    """Service for resolving template variables to actual data."""
    
    def __init__(self):
        # Define model mappings for variable resolution
        self.model_map = {
            'client': Client,
            'firm': Firm,
            'adviser': User,
            'family_members': FamilyMember,
            'income_streams': IncomeStream,
            'expenses': ExpenseCategory,
            'kiwisaver_accounts': KiwiSaverAccount,
            'addresses': Address,
            'risk_profile': RiskProfile,
            'risk_assessment': ClientRiskAssessment,
            'tax_rates': PersonalTaxRate,
            'firm_settings': FirmSettings
        }
        
        # Define formatters for different data types
        self.formatters = {
            'currency': self._format_currency,
            'percentage': self._format_percentage,
            'date': self._format_date,
            'number': self._format_number,
            'text': self._format_text,
            'boolean': self._format_boolean
        }
    
    def resolve_variables(
        self,
        db: Session,
        template_content: str,
        context: Dict[str, Any],
        firm_id: int
    ) -> Dict[str, Any]:
        """
        Resolve all variables in template content to actual values.
        
        Args:
            db: Database session
            template_content: Template content with variables
            context: Context containing primary objects (client, user, etc.)
            firm_id: Firm ID for filtering
            
        Returns:
            Dictionary of resolved variables
        """
        # Extract all variables from template
        variables = self._extract_variables(template_content)
        
        # Get available variable definitions
        variable_defs = self._get_variable_definitions(db, firm_id)
        
        # Resolve each variable
        resolved = {}
        for var_path in variables:
            try:
                value = self._resolve_single_variable(
                    db, var_path, context, firm_id, variable_defs
                )
                resolved[var_path] = value
            except Exception as e:
                logger.warning(f"Failed to resolve variable {var_path}: {e}")
                resolved[var_path] = f"[Error: {var_path}]"
        
        return resolved
    
    def _extract_variables(self, template_content: str) -> List[str]:
        """Extract all variable paths from template content."""
        # Match patterns like {{ variable.path }} or {% variable.path %}
        pattern = r'\{\{?\s*(\w+(?:\.\w+|\[\d+\])*)\s*\}?\}'
        matches = re.findall(pattern, template_content)
        return list(set(matches))  # Remove duplicates
    
    def _get_variable_definitions(
        self,
        db: Session,
        firm_id: int
    ) -> Dict[str, DocumentVariable]:
        """Get all available variable definitions."""
        variables = db.query(DocumentVariable).filter(
            DocumentVariable.is_active == True
        ).filter(
            (DocumentVariable.firm_id == firm_id) |
            (DocumentVariable.firm_id.is_(None))
        ).all()
        
        return {var.path: var for var in variables}
    
    def _resolve_single_variable(
        self,
        db: Session,
        var_path: str,
        context: Dict[str, Any],
        firm_id: int,
        variable_defs: Dict[str, DocumentVariable]
    ) -> Any:
        """Resolve a single variable path to its value."""
        # Parse the variable path
        parts = self._parse_variable_path(var_path)
        if not parts:
            return None
        
        # Start with the root object
        root = parts[0]['name']
        current_value = None
        
        # Check if root is in context
        if root in context:
            current_value = context[root]
        # Otherwise, try to load from database
        elif root in self.model_map:
            current_value = self._load_from_database(
                db, root, context, firm_id
            )
        
        # Traverse the path
        for i, part in enumerate(parts[1:], 1):
            if current_value is None:
                break
            
            if part['type'] == 'attribute':
                # Handle regular attribute access
                if hasattr(current_value, part['name']):
                    current_value = getattr(current_value, part['name'])
                elif isinstance(current_value, dict):
                    current_value = current_value.get(part['name'])
                else:
                    current_value = None
            
            elif part['type'] == 'index':
                # Handle array/list access
                if isinstance(current_value, (list, tuple)):
                    idx = part['index']
                    if 0 <= idx < len(current_value):
                        current_value = current_value[idx]
                    else:
                        current_value = None
                else:
                    current_value = None
        
        # Format the value if variable definition exists
        if var_path in variable_defs:
            var_def = variable_defs[var_path]
            if var_def.data_type in self.formatters:
                current_value = self.formatters[var_def.data_type](
                    current_value,
                    var_def.format_template
                )
        
        return current_value
    
    def _parse_variable_path(self, path: str) -> List[Dict[str, Any]]:
        """
        Parse a variable path into components.
        
        Examples:
            'client.full_name' -> [{'type': 'attribute', 'name': 'client'}, 
                                  {'type': 'attribute', 'name': 'full_name'}]
            'family_members[0].first_name' -> [{'type': 'attribute', 'name': 'family_members'},
                                              {'type': 'index', 'index': 0},
                                              {'type': 'attribute', 'name': 'first_name'}]
        """
        parts = []
        current = ''
        
        i = 0
        while i < len(path):
            char = path[i]
            
            if char == '.':
                if current:
                    parts.append({'type': 'attribute', 'name': current})
                    current = ''
            elif char == '[':
                if current:
                    parts.append({'type': 'attribute', 'name': current})
                    current = ''
                # Parse index
                j = i + 1
                while j < len(path) and path[j] != ']':
                    j += 1
                if j < len(path):
                    index_str = path[i+1:j]
                    if index_str.isdigit():
                        parts.append({'type': 'index', 'index': int(index_str)})
                    i = j
            else:
                current += char
            
            i += 1
        
        if current:
            parts.append({'type': 'attribute', 'name': current})
        
        return parts
    
    def _load_from_database(
        self,
        db: Session,
        model_name: str,
        context: Dict[str, Any],
        firm_id: int
    ) -> Any:
        """Load data from database based on model name and context."""
        model_class = self.model_map.get(model_name)
        if not model_class:
            return None
        
        # Special handling for different models
        if model_name == 'client' and 'client_id' in context:
            return db.query(Client).filter(
                Client.id == context['client_id'],
                Client.firm_id == firm_id
            ).first()
        
        elif model_name == 'firm':
            return db.query(Firm).filter(
                Firm.id == firm_id
            ).first()
        
        elif model_name == 'adviser' and 'user_id' in context:
            return db.query(User).filter(
                User.id == context['user_id'],
                User.firm_id == firm_id
            ).first()
        
        elif model_name == 'family_members' and 'client_id' in context:
            return db.query(FamilyMember).filter(
                FamilyMember.client_id == context['client_id']
            ).order_by(FamilyMember.date_of_birth).all()
        
        elif model_name == 'income_streams' and 'client_id' in context:
            return db.query(IncomeStream).filter(
                IncomeStream.client_id == context['client_id']
            ).all()
        
        elif model_name == 'expenses' and 'client_id' in context:
            return db.query(ExpenseCategory).filter(
                ExpenseCategory.client_id == context['client_id']
            ).all()
        
        elif model_name == 'kiwisaver_accounts' and 'client_id' in context:
            return db.query(KiwiSaverAccount).filter(
                KiwiSaverAccount.client_id == context['client_id']
            ).all()
        
        elif model_name == 'addresses' and 'client_id' in context:
            return db.query(Address).filter(
                Address.client_id == context['client_id']
            ).all()
        
        elif model_name == 'risk_assessment' and 'client_id' in context:
            return db.query(ClientRiskAssessment).filter(
                ClientRiskAssessment.client_id == context['client_id'],
                ClientRiskAssessment.is_current == True
            ).first()
        
        elif model_name == 'firm_settings':
            return db.query(FirmSettings).filter(
                FirmSettings.firm_id == firm_id
            ).first()
        
        return None
    
    # Formatting functions
    
    def _format_currency(self, value: Any, template: Optional[str] = None) -> str:
        """Format value as currency."""
        if value is None:
            return ""
        
        try:
            # Convert to float
            if isinstance(value, (int, float, Decimal)):
                amount = float(value)
            else:
                amount = float(str(value))
            
            # Use template or default format
            if template:
                return template.format(amount=amount)
            else:
                return f"${amount:,.2f}"
                
        except (ValueError, TypeError):
            return str(value)
    
    def _format_percentage(self, value: Any, template: Optional[str] = None) -> str:
        """Format value as percentage."""
        if value is None:
            return ""
        
        try:
            # Convert to float
            if isinstance(value, (int, float, Decimal)):
                pct = float(value)
            else:
                pct = float(str(value))
            
            # Check if value is in basis points
            if pct > 10:  # Likely basis points
                pct = pct / 100
            
            # Use template or default format
            if template:
                return template.format(percentage=pct)
            else:
                return f"{pct:.1f}%"
                
        except (ValueError, TypeError):
            return str(value)
    
    def _format_date(self, value: Any, template: Optional[str] = None) -> str:
        """Format value as date."""
        if value is None:
            return ""
        
        try:
            # Convert to date object if needed
            if isinstance(value, datetime):
                date_obj = value.date()
            elif isinstance(value, date):
                date_obj = value
            elif isinstance(value, str):
                date_obj = datetime.fromisoformat(value).date()
            else:
                return str(value)
            
            # Use template or default format
            if template:
                return date_obj.strftime(template)
            else:
                return date_obj.strftime("%d %B %Y")
                
        except (ValueError, TypeError):
            return str(value)
    
    def _format_number(self, value: Any, template: Optional[str] = None) -> str:
        """Format value as number."""
        if value is None:
            return ""
        
        try:
            # Convert to float
            if isinstance(value, (int, float, Decimal)):
                num = float(value)
            else:
                num = float(str(value))
            
            # Use template or default format
            if template:
                return template.format(number=num)
            else:
                # Format with thousand separators
                if num.is_integer():
                    return f"{int(num):,}"
                else:
                    return f"{num:,.2f}"
                    
        except (ValueError, TypeError):
            return str(value)
    
    def _format_text(self, value: Any, template: Optional[str] = None) -> str:
        """Format value as text."""
        if value is None:
            return ""
        
        text = str(value)
        
        # Apply template if provided
        if template:
            return template.format(text=text)
        
        return text
    
    def _format_boolean(self, value: Any, template: Optional[str] = None) -> str:
        """Format value as boolean."""
        if value is None:
            return ""
        
        # Convert to boolean
        bool_val = bool(value)
        
        # Use template or default format
        if template:
            return template.format(value="Yes" if bool_val else "No")
        else:
            return "Yes" if bool_val else "No"
    
    def list_variables(
        self,
        db: Session,
        firm_id: Optional[int] = None,
        category: Optional[str] = None,
        search: Optional[str] = None
    ) -> List[DocumentVariable]:
        """List available document variables."""
        query = db.query(DocumentVariable).filter(DocumentVariable.is_active == True)
        
        # Filter by firm or system variables
        if firm_id:
            query = query.filter(
                or_(
                    DocumentVariable.firm_id == firm_id,
                    DocumentVariable.firm_id.is_(None)
                )
            )
        else:
            query = query.filter(DocumentVariable.firm_id.is_(None))
        
        # Filter by category
        if category:
            query = query.filter(DocumentVariable.category == category)
        
        # Search in path, display_name, or description
        if search:
            search_term = f"%{search}%"
            query = query.filter(
                or_(
                    DocumentVariable.path.ilike(search_term),
                    DocumentVariable.display_name.ilike(search_term),
                    DocumentVariable.description.ilike(search_term)
                )
            )
        
        return query.order_by(DocumentVariable.category, DocumentVariable.path).all()

    def create_standard_variables(self, db: Session) -> None:
        """Create standard document variables in the database."""
        standard_vars = [
            # Client variables
            {
                'category': 'client',
                'path': 'client.full_name',
                'display_name': 'Client Full Name',
                'description': 'Full name of the client',
                'data_type': 'text',
                'example_value': 'John Smith'
            },
            {
                'category': 'client',
                'path': 'client.first_name',
                'display_name': 'Client First Name',
                'description': 'First name of the client',
                'data_type': 'text',
                'example_value': 'John'
            },
            {
                'category': 'client',
                'path': 'client.last_name',
                'display_name': 'Client Last Name',
                'description': 'Last name of the client',
                'data_type': 'text',
                'example_value': 'Smith'
            },
            {
                'category': 'client',
                'path': 'client.date_of_birth',
                'display_name': 'Client Date of Birth',
                'description': 'Date of birth of the client',
                'data_type': 'date',
                'format_template': '%d/%m/%Y',
                'example_value': '15/03/1980'
            },
            {
                'category': 'client',
                'path': 'client.email',
                'display_name': 'Client Email',
                'description': 'Email address of the client',
                'data_type': 'text',
                'example_value': 'john.smith@example.com'
            },
            {
                'category': 'client',
                'path': 'client.annual_income',
                'display_name': 'Client Annual Income',
                'description': 'Gross annual income of the client',
                'data_type': 'currency',
                'example_value': '$85,000.00'
            },
            
            # Family member variables
            {
                'category': 'family',
                'path': 'family_members[0].full_name',
                'display_name': 'Spouse/Partner Name',
                'description': 'Full name of the first family member (usually spouse)',
                'data_type': 'text',
                'example_value': 'Jane Smith',
                'is_array': True
            },
            
            # Firm variables
            {
                'category': 'firm',
                'path': 'firm.name',
                'display_name': 'Firm Name',
                'description': 'Name of the financial advisory firm',
                'data_type': 'text',
                'example_value': 'ABC Financial Advisers'
            },
            {
                'category': 'firm',
                'path': 'firm.abn',
                'display_name': 'Firm ABN',
                'description': 'Australian Business Number',
                'data_type': 'text',
                'example_value': '12 345 678 901'
            },
            {
                'category': 'firm',
                'path': 'firm.afsl_number',
                'display_name': 'AFSL Number',
                'description': 'Australian Financial Services License number',
                'data_type': 'text',
                'example_value': '123456'
            },
            
            # Adviser variables
            {
                'category': 'adviser',
                'path': 'adviser.full_name',
                'display_name': 'Adviser Name',
                'description': 'Full name of the financial adviser',
                'data_type': 'text',
                'example_value': 'Michael Johnson'
            },
            {
                'category': 'adviser',
                'path': 'adviser.email',
                'display_name': 'Adviser Email',
                'description': 'Email address of the adviser',
                'data_type': 'text',
                'example_value': 'michael.johnson@abcfinancial.com.au'
            },
            {
                'category': 'adviser',
                'path': 'adviser.phone',
                'display_name': 'Adviser Phone',
                'description': 'Phone number of the adviser',
                'data_type': 'text',
                'example_value': '(02) 1234 5678'
            },
            
            # Financial variables
            {
                'category': 'financial',
                'path': 'total_income',
                'display_name': 'Total Annual Income',
                'description': 'Total household annual income',
                'data_type': 'currency',
                'is_computed': True,
                'computation_formula': 'sum(income_streams.annual_amount)'
            },
            {
                'category': 'financial',
                'path': 'total_expenses',
                'display_name': 'Total Annual Expenses',
                'description': 'Total household annual expenses',
                'data_type': 'currency',
                'is_computed': True,
                'computation_formula': 'sum(expenses.annual_amount)'
            },
            {
                'category': 'financial',
                'path': 'net_surplus',
                'display_name': 'Annual Net Surplus',
                'description': 'Annual income minus expenses',
                'data_type': 'currency',
                'is_computed': True,
                'computation_formula': 'total_income - total_expenses'
            },
            
            # Date variables
            {
                'category': 'system',
                'path': 'current_date',
                'display_name': 'Current Date',
                'description': 'Today\'s date',
                'data_type': 'date',
                'format_template': '%d %B %Y',
                'is_computed': True
            },
            {
                'category': 'system',
                'path': 'document_date',
                'display_name': 'Document Date',
                'description': 'Date the document was generated',
                'data_type': 'date',
                'format_template': '%d %B %Y',
                'is_computed': True
            }
        ]
        
        # Check and create variables if they don't exist
        for var_data in standard_vars:
            existing = db.query(DocumentVariable).filter(
                DocumentVariable.path == var_data['path']
            ).first()
            
            if not existing:
                var = DocumentVariable(**var_data)
                db.add(var)
        
        try:
            db.commit()
            logger.info("Standard document variables created successfully")
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to create standard variables: {e}")
            raise


# Create singleton instance
variable_resolver_service = VariableResolverService()