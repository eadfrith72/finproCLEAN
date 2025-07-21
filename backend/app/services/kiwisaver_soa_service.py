"""
KiwiSaver Statement of Advice (SOA) document generation service.
Leverages existing KiwiSaver calculations and chart generation.
"""
import logging
from typing import Dict, Any, Optional, List, Tuple
from datetime import datetime, date
from decimal import Decimal
import json
import base64
from io import BytesIO

from sqlalchemy.orm import Session
from sqlalchemy import and_

from app.models import (
    Client, FamilyMember, Firm, User,
    KiwiSaverAccount, RiskProfile,
    IncomeStream, ExpenseCategory
)
from app.models.document import DocumentVariable
from app.services.kiwisaver_calculator import KiwiSaverCalculator

logger = logging.getLogger(__name__)


class KiwiSaverSOAService:
    """Service for generating KiwiSaver Statement of Advice documents."""
    
    def __init__(self):
        self.kiwisaver_calculator = KiwiSaverCalculator()
        
    def get_kiwisaver_soa_variables(self, db: Session, firm_id: int) -> List[Dict[str, Any]]:
        """
        Get all available KiwiSaver SOA variables for template building.
        
        Returns categorized list of variables with descriptions and example values.
        """
        variables = [
            # Client Information
            {
                "category": "Client Details",
                "variables": [
                    {"path": "client.full_name", "description": "Client's full name", "example": "John Smith"},
                    {"path": "client.first_name", "description": "Client's first name", "example": "John"},
                    {"path": "client.last_name", "description": "Client's last name", "example": "Smith"},
                    {"path": "client.date_of_birth", "description": "Date of birth", "example": "15 March 1985"},
                    {"path": "client.age", "description": "Current age", "example": "38"},
                    {"path": "client.email", "description": "Email address", "example": "john.smith@email.com"},
                    {"path": "client.phone", "description": "Phone number", "example": "021 123 4567"},
                    {"path": "client.address", "description": "Full address", "example": "123 Main St, Auckland"},
                ]
            },
            # KiwiSaver Account Details
            {
                "category": "KiwiSaver Account",
                "variables": [
                    {"path": "kiwisaver.provider", "description": "KiwiSaver provider name", "example": "ANZ"},
                    {"path": "kiwisaver.scheme_name", "description": "Scheme name", "example": "ANZ Growth Fund"},
                    {"path": "kiwisaver.current_balance", "description": "Current balance", "example": "$45,000"},
                    {"path": "kiwisaver.contribution_rate", "description": "Member contribution rate", "example": "3%"},
                    {"path": "kiwisaver.employer_rate", "description": "Employer contribution rate", "example": "3%"},
                    {"path": "kiwisaver.voluntary_amount", "description": "Voluntary contributions", "example": "$100"},
                    {"path": "kiwisaver.risk_profile", "description": "Investment risk profile", "example": "Balanced"},
                    {"path": "kiwisaver.years_to_retirement", "description": "Years until retirement", "example": "27"},
                ]
            },
            # Projections
            {
                "category": "Retirement Projections",
                "variables": [
                    {"path": "projection.retirement_age", "description": "Planned retirement age", "example": "65"},
                    {"path": "projection.balance_low", "description": "Conservative projection", "example": "$450,000"},
                    {"path": "projection.balance_target", "description": "Target projection", "example": "$750,000"},
                    {"path": "projection.balance_high", "description": "Optimistic projection", "example": "$950,000"},
                    {"path": "projection.total_contributions", "description": "Total contributions", "example": "$285,000"},
                    {"path": "projection.total_returns", "description": "Investment returns", "example": "$465,000"},
                    {"path": "projection.total_tax_credits", "description": "Government contributions", "example": "$14,310"},
                ]
            },
            # Post-Retirement Analysis
            {
                "category": "Post-Retirement",
                "variables": [
                    {"path": "retirement.life_expectancy", "description": "Life expectancy age", "example": "90"},
                    {"path": "retirement.years_in_retirement", "description": "Years in retirement", "example": "25"},
                    {"path": "retirement.weekly_spending", "description": "Sustainable weekly spending", "example": "$850"},
                    {"path": "retirement.monthly_spending", "description": "Sustainable monthly spending", "example": "$3,683"},
                    {"path": "retirement.annual_spending", "description": "Sustainable annual spending", "example": "$44,200"},
                    {"path": "retirement.fund_depletion_age", "description": "Age when funds depleted", "example": "90"},
                    {"path": "retirement.spending_rate", "description": "Safe withdrawal rate", "example": "4.5%"},
                ]
            },
            # Income & Expenses
            {
                "category": "Financial Summary",
                "variables": [
                    {"path": "income.annual_salary", "description": "Annual employment income", "example": "$85,000"},
                    {"path": "income.total_annual", "description": "Total annual income", "example": "$95,000"},
                    {"path": "expenses.total_annual", "description": "Total annual expenses", "example": "$65,000"},
                    {"path": "surplus.annual", "description": "Annual surplus", "example": "$30,000"},
                    {"path": "surplus.monthly", "description": "Monthly surplus", "example": "$2,500"},
                ]
            },
            # Recommendations
            {
                "category": "Recommendations",
                "variables": [
                    {"path": "recommendation.contribution_change", "description": "Recommended contribution rate", "example": "4%"},
                    {"path": "recommendation.voluntary_amount", "description": "Recommended voluntary contribution", "example": "$200"},
                    {"path": "recommendation.fund_switch", "description": "Recommended fund type", "example": "Growth"},
                    {"path": "recommendation.additional_savings", "description": "Additional savings needed", "example": "$150/month"},
                    {"path": "recommendation.review_date", "description": "Next review date", "example": "1 July 2024"},
                ]
            },
            # Document Metadata
            {
                "category": "Document",
                "variables": [
                    {"path": "document.date", "description": "Document date", "example": "21 July 2025"},
                    {"path": "document.adviser_name", "description": "Adviser name", "example": "Sarah Johnson"},
                    {"path": "document.adviser_title", "description": "Adviser title", "example": "Financial Adviser"},
                    {"path": "document.firm_name", "description": "Firm name", "example": "ABC Financial Services"},
                    {"path": "document.reference", "description": "Document reference", "example": "KS-SOA-2025-001"},
                ]
            },
            # Charts (generated from existing KiwiSaver calculations)
            {
                "category": "Charts",
                "variables": [
                    {"path": "chart.growth_projection_svg", "description": "KiwiSaver growth projection chart (SVG)", "example": "<svg>...</svg>"},
                    {"path": "chart.growth_projection_base64", "description": "KiwiSaver growth projection chart (Base64)", "example": "data:image/svg+xml;base64,..."},
                ]
            }
        ]
        
        return variables
    
    def gather_kiwisaver_soa_data(
        self,
        db: Session,
        client_id: int,
        family_member_id: Optional[int] = None,
        adviser_id: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        Gather all data needed for KiwiSaver SOA document generation.
        
        Args:
            db: Database session
            client_id: Client ID
            family_member_id: Optional family member ID (defaults to primary)
            adviser_id: Adviser generating the document
            
        Returns:
            Dictionary with all resolved data for document generation
        """
        # Get client
        client = db.query(Client).filter(Client.id == client_id).first()
        if not client:
            raise ValueError("Client not found")
        
        # Get family member
        if family_member_id:
            family_member = db.query(FamilyMember).filter(
                FamilyMember.id == family_member_id,
                FamilyMember.client_id == client_id
            ).first()
        else:
            # Get first family member (usually the primary)
            family_member = db.query(FamilyMember).filter(
                FamilyMember.client_id == client_id
            ).first()
        
        if not family_member:
            raise ValueError("Family member not found")
        
        # Get KiwiSaver account
        kiwisaver = db.query(KiwiSaverAccount).filter(
            KiwiSaverAccount.family_member_id == family_member.id
        ).first()
        
        if not kiwisaver:
            # Return empty data structure when no KiwiSaver account exists
            return {
                "client": {
                    "full_name": f"{client.first_name} {client.last_name}",
                    "first_name": client.first_name,
                    "last_name": client.last_name,
                    "date_of_birth": self._format_date(family_member.date_of_birth) if family_member.date_of_birth else "Not provided",
                    "age": self._calculate_age(family_member.date_of_birth) if family_member.date_of_birth else 0,
                    "email": client.email or "Not provided",
                    "phone": client.phone or "Not provided",
                    "address": self._format_address(client),
                },
                "kiwisaver": None,
                "projection": None,
                "retirement": None,
                "error": "No KiwiSaver account found for this member"
            }
        
        # Get risk profile - try multiple approaches
        risk_profile = None
        risk_profile_value = kiwisaver.risk_profile.value if hasattr(kiwisaver.risk_profile, 'value') else str(kiwisaver.risk_profile)
        # Convert to lowercase for matching
        risk_profile_value_lower = risk_profile_value.lower()
        
        logger.debug(f"Looking for risk profile: {risk_profile_value} (lowercase: {risk_profile_value_lower}) for firm_id: {client.firm_id}")
        
        # First try to match by risk_profile_enum field (case-insensitive)
        risk_profile = db.query(RiskProfile).filter(
            RiskProfile.firm_id == client.firm_id,
            RiskProfile.risk_profile_enum == risk_profile_value_lower
        ).first()
        
        # If not found, try to match by name (with capitalization variations)
        if not risk_profile:
            # Try exact match
            risk_profile = db.query(RiskProfile).filter(
                RiskProfile.firm_id == client.firm_id,
                RiskProfile.name == risk_profile_value
            ).first()
            
        # If still not found, try case-insensitive match
        if not risk_profile:
            risk_profile = db.query(RiskProfile).filter(
                RiskProfile.firm_id == client.firm_id,
                RiskProfile.name.ilike(f"%{risk_profile_value}%")
            ).first()
        
        # If still not found, log warning and use default
        if not risk_profile:
            logger.warning(f"Risk profile not found for value: {risk_profile_value}, firm_id: {client.firm_id}")
            # Try to get a default profile
            risk_profile = db.query(RiskProfile).filter(
                RiskProfile.firm_id == client.firm_id,
                RiskProfile.is_default == True
            ).first()
            
        # Calculate age
        current_age = self._calculate_age(family_member.date_of_birth) if family_member.date_of_birth else 30
        retirement_age = kiwisaver.maturity_age or 65
        years_to_retirement = max(0, retirement_age - current_age)
        
        # Get income
        income_streams = db.query(IncomeStream).filter(
            IncomeStream.client_id == client_id,
            IncomeStream.family_member_id == family_member.id
        ).all()
        
        annual_income = sum(self._annualize_amount(inc.current_amount, inc.frequency) for inc in income_streams)
        
        # Calculate KiwiSaver projections using the calculator
        calculator = KiwiSaverCalculator(db)
        
        try:
            # Calculate projections
            projection_result = calculator.generate_projection(
                kiwisaver_account=kiwisaver,
                family_member=family_member,
                risk_profile=risk_profile,
                employment_income=annual_income,
                marginal_tax_rate=30.0,  # Default tax rate
                voluntary_savings=float(kiwisaver.voluntary_contributions or 0),
                use_current_balance=True,
                post_retirement_spending=annual_income * 0.7,
                life_expectancy=90
            )
        except Exception as e:
            logger.error(f"Error generating KiwiSaver projection: {str(e)}")
            # Return minimal data structure on error
            projection_result = {
                'projections': [],
                'final_target': float(kiwisaver.current_balance or 0),
                'final_low': float(kiwisaver.current_balance or 0),
                'total_contributions': 0,
                'total_employer_contributions': 0,
                'total_tax_credits': 0,
                'post_retirement_analysis': {
                    'life_expectancy': 90,
                    'years_in_retirement': 25,
                    'fund_depletion_age': 90,
                    'sustainable_spending': {
                        'weekly_amount': 0,
                        'monthly_amount': 0,
                        'annual_amount': 0,
                        'withdrawal_rate': 4.0
                    }
                }
            }
        
        # Extract projection data
        projection = projection_result
        
        # Get post-retirement analysis if available
        post_retirement = projection.get('post_retirement_analysis', {})
        sustainable_spending = post_retirement.get('sustainable_spending', {})
        
        # Get adviser info
        adviser = None
        if adviser_id:
            adviser = db.query(User).filter(User.id == adviser_id).first()
        
        # Get firm info
        firm = db.query(Firm).filter(Firm.id == client.firm_id).first()
        
        # Build comprehensive data dictionary
        data = {
            # Client Details
            "client": {
                "full_name": f"{client.first_name} {client.last_name}",
                "first_name": client.first_name,
                "last_name": client.last_name,
                "date_of_birth": self._format_date(family_member.date_of_birth) if family_member.date_of_birth else "Not provided",
                "age": current_age,
                "email": client.email or "Not provided",
                "phone": client.phone or "Not provided",
                "address": self._format_address(client),
            },
            
            # KiwiSaver Account
            "kiwisaver": {
                "provider": kiwisaver.provider_name or "Not specified",
                "scheme_name": kiwisaver.scheme_name or "Not specified",
                "current_balance": self._format_currency(float(kiwisaver.current_balance or 0)),
                "contribution_rate": f"{kiwisaver.contribution_rate}%",
                "employer_rate": f"{kiwisaver.employer_contribution_rate}%",
                "voluntary_amount": self._format_currency(float(kiwisaver.voluntary_contributions or 0)),
                "risk_profile": kiwisaver.risk_profile.value if hasattr(kiwisaver.risk_profile, 'value') else str(kiwisaver.risk_profile),
                "years_to_retirement": years_to_retirement,
            },
            
            # Projections
            "projection": {
                "retirement_age": retirement_age,
                "balance_low": self._format_currency(projection.get('final_low', 0)),
                "balance_target": self._format_currency(projection.get('final_target', 0)),
                "balance_high": self._format_currency(projection.get('final_target', 0) * 1.3),  # High scenario
                "total_contributions": self._format_currency(projection.get('total_contributions', 0)),
                "total_returns": self._format_currency(
                    projection.get('final_target', 0) - projection.get('total_contributions', 0)
                ),
                "total_tax_credits": self._format_currency(projection.get('total_tax_credits', 0)),
            },
            
            # Post-Retirement
            "retirement": {
                "life_expectancy": post_retirement.get('life_expectancy', 90),
                "years_in_retirement": post_retirement.get('years_in_retirement', 25),
                "weekly_spending": self._format_currency(sustainable_spending.get('weekly_amount', 0)),
                "monthly_spending": self._format_currency(sustainable_spending.get('monthly_amount', 0)),
                "annual_spending": self._format_currency(sustainable_spending.get('annual_amount', 0)),
                "fund_depletion_age": post_retirement.get('fund_depletion_age', 90),
                "spending_rate": f"{sustainable_spending.get('withdrawal_rate', 4.0):.1f}%",
            },
            
            # Income & Expenses
            "income": {
                "annual_salary": self._format_currency(annual_income),
                "total_annual": self._format_currency(annual_income),  # Add other income if available
            },
            
            # Expenses (simplified for now)
            "expenses": {
                "total_annual": self._format_currency(annual_income * 0.7),  # Estimate
            },
            
            # Surplus
            "surplus": {
                "annual": self._format_currency(annual_income * 0.3),
                "monthly": self._format_currency(annual_income * 0.3 / 12),
            },
            
            # Recommendations (sample - would be calculated based on analysis)
            "recommendation": {
                "contribution_change": "4%" if kiwisaver.contribution_rate < 4 else f"{kiwisaver.contribution_rate}%",
                "voluntary_amount": "$200" if (kiwisaver.voluntary_contributions or 0) < 200 else self._format_currency(float(kiwisaver.voluntary_contributions or 0)),
                "fund_switch": "Growth" if current_age < 45 else (kiwisaver.risk_profile.value if hasattr(kiwisaver.risk_profile, 'value') else str(kiwisaver.risk_profile)),
                "additional_savings": "$150/month",
                "review_date": self._format_date(datetime.now().replace(year=datetime.now().year + 1)),
            },
            
            # Document metadata
            "document": {
                "date": self._format_date(datetime.now()),
                "adviser_name": f"{adviser.first_name} {adviser.last_name}" if adviser else "Financial Adviser",
                "adviser_title": "Financial Adviser",
                "firm_name": firm.name if firm else "Financial Services",
                "reference": f"KS-SOA-{datetime.now().year}-{client_id:03d}",
            },
            
            # Raw data for advanced templates (removed to avoid serialization issues)
            # "_raw": {
            #     "projection": projection,
            #     "kiwisaver_account": kiwisaver,
            #     "family_member": family_member,
            #     "client": client,
            # }
        }
        
        # Generate chart SVG if projection data includes chart data
        try:
            if 'chart_data' in projection:
                chart_svg = self.generate_kiwisaver_chart_svg(projection)
                # Convert SVG to base64 for embedding in documents
                chart_base64 = base64.b64encode(chart_svg.encode('utf-8')).decode('utf-8')
                data['chart'] = {
                    'growth_projection_svg': chart_svg,
                    'growth_projection_base64': f"data:image/svg+xml;base64,{chart_base64}"
                }
        except Exception as e:
            logger.error(f"Error generating chart: {str(e)}")
            # Continue without chart data
        
        return data
    
    def _calculate_age(self, date_of_birth: date) -> int:
        """Calculate age from date of birth."""
        if not date_of_birth:
            return 0
        today = date.today()
        age = today.year - date_of_birth.year
        if today.month < date_of_birth.month or (today.month == date_of_birth.month and today.day < date_of_birth.day):
            age -= 1
        return age
    
    def _format_currency(self, amount: float) -> str:
        """Format amount as currency."""
        if amount < 0:
            return f"-${abs(amount):,.0f}"
        return f"${amount:,.0f}"
    
    def _format_date(self, date_value: Any) -> str:
        """Format date for display."""
        if isinstance(date_value, (date, datetime)):
            return date_value.strftime("%-d %B %Y")
        return str(date_value)
    
    def _format_address(self, client: Client) -> str:
        """Format client address."""
        # This would need to be implemented based on your address model
        return "Address not available"
    
    def _annualize_amount(self, amount: float, frequency: str) -> float:
        """Convert amount to annual based on frequency."""
        frequency_map = {
            'weekly': 52,
            'fortnightly': 26,
            'monthly': 12,
            'quarterly': 4,
            'annually': 1
        }
        return amount * frequency_map.get(frequency, 1)
    
    def generate_kiwisaver_chart_svg(self, projection_data: Dict[str, Any]) -> str:
        """
        Generate SVG chart similar to the frontend KiwiSaverPrint component.
        Returns SVG string that can be embedded in documents.
        """
        if not projection_data or 'chart_data' not in projection_data:
            return ""
        
        chart_data = projection_data['chart_data']
        labels = chart_data.get('labels', [])
        target_values = chart_data.get('target_values', [])
        low_values = chart_data.get('low_values', [])
        own_contributions = chart_data.get('own_contributions', [])
        
        # Chart dimensions
        width = 700
        height = 350
        padding = 60
        
        # Find max value for scaling
        all_values = target_values + low_values + own_contributions
        max_value = max(all_values) if all_values else 1000
        
        # Generate SVG
        svg_parts = [f'<svg width="{width}" height="{height}" xmlns="http://www.w3.org/2000/svg">']
        
        # Background
        svg_parts.append(f'<rect width="{width}" height="{height}" fill="white"/>')
        
        # Grid lines
        for ratio in [0.2, 0.4, 0.6, 0.8, 1.0]:
            y = height - padding - ratio * (height - 2 * padding)
            svg_parts.append(f'<line x1="{padding}" y1="{y}" x2="{width - padding}" y2="{y}" stroke="#e5e7eb" stroke-width="1"/>')
        
        # Create path for each line
        def create_path(values):
            if not values:
                return ""
            points = []
            for i, value in enumerate(values):
                x = padding + (i / max(len(values) - 1, 1)) * (width - 2 * padding)
                y = height - padding - (value / max_value) * (height - 2 * padding)
                points.append(f"{x},{y}")
            return f"M {' L '.join(points)}"
        
        # Draw lines
        svg_parts.append(f'<path d="{create_path(target_values)}" fill="none" stroke="#2563eb" stroke-width="2.5"/>')
        svg_parts.append(f'<path d="{create_path(low_values)}" fill="none" stroke="#dc2626" stroke-width="2.5"/>')
        svg_parts.append(f'<path d="{create_path(own_contributions)}" fill="none" stroke="#f59e0b" stroke-width="2.5"/>')
        
        # Y-axis labels
        for ratio in [0, 0.2, 0.4, 0.6, 0.8, 1.0]:
            y = height - padding - ratio * (height - 2 * padding)
            value = int(max_value * ratio / 1000)
            svg_parts.append(f'<text x="{padding - 10}" y="{y + 4}" text-anchor="end" font-size="12" fill="#6b7280">${value}k</text>')
        
        # X-axis labels (sample every few years)
        step = max(1, len(labels) // 5)
        for i in range(0, len(labels), step):
            x = padding + (i / max(len(labels) - 1, 1)) * (width - 2 * padding)
            svg_parts.append(f'<text x="{x}" y="{height - padding + 20}" text-anchor="middle" font-size="12" fill="#6b7280">Age {labels[i]}</text>')
        
        svg_parts.append('</svg>')
        
        return '\n'.join(svg_parts)