"""
Enhanced Retirement Calculator with Risk Profile Integration
Provides risk-adjusted retirement projections based on client risk assessments
"""
from typing import Dict, List, Optional, Tuple
from datetime import datetime, date
from dateutil.relativedelta import relativedelta
import numpy_financial as npf
from sqlalchemy.orm import Session

from app.models import (
    Client, FamilyMember, IncomeStream, ExpenseCategory,
    KiwiSaverAccount, RiskProfile, ClientRiskAssessment,
    RiskProfileEnum
)
from app.services.risk_service import RiskCalculationService


class RetirementCalculator:
    """Enhanced retirement calculator with risk profile integration"""
    
    def __init__(self, db: Session):
        self.db = db
        self.risk_service = RiskCalculationService(db)
        self.govt_super_single = 25811  # NZ Super annual rate (single)
        self.govt_super_couple = 39599  # NZ Super annual rate (couple)
        
    def calculate_retirement_projection(self, 
                                      client_id: int,
                                      years_to_project: int = 30,
                                      inflation_rate: float = 2.5) -> Dict:
        """Calculate comprehensive retirement projection with risk adjustments"""
        
        client = self.db.query(Client).filter(Client.id == client_id).first()
        if not client:
            raise ValueError("Client not found")
        
        # Get client's current age and retirement age
        current_age = client.get_age() or 30
        retirement_age = client.expected_retirement_age or 65
        years_to_retirement = max(0, retirement_age - current_age)
        
        # Get client's risk profile
        risk_profile_enum = self._get_client_risk_profile(client)
        
        # Initialize projection data
        projection = {
            "client_info": {
                "name": client.full_name,
                "current_age": current_age,
                "retirement_age": retirement_age,
                "years_to_retirement": years_to_retirement,
                "risk_profile": risk_profile_enum,
                "life_expectancy": 85  # Default
            },
            "scenarios": {},
            "summary": {},
            "assumptions": {
                "inflation_rate": inflation_rate,
                "risk_profile": risk_profile_enum
            }
        }
        
        # Calculate projections for different scenarios
        scenarios = ["low", "target", "high"]
        for scenario in scenarios:
            projection["scenarios"][scenario] = self._calculate_scenario(
                client, risk_profile_enum, scenario, years_to_project, inflation_rate
            )
        
        # Calculate summary metrics
        projection["summary"] = self._calculate_summary(projection["scenarios"])
        
        return projection
    
    def _get_client_risk_profile(self, client: Client) -> str:
        """Get client's risk profile from latest assessment or use default"""
        
        # Check for completed risk assessments
        latest_assessment = self.db.query(ClientRiskAssessment).filter(
            ClientRiskAssessment.client_id == client.id,
            ClientRiskAssessment.is_completed == True
        ).order_by(ClientRiskAssessment.completed_at.desc()).first()
        
        if latest_assessment and latest_assessment.final_risk_profile:
            # Map the risk profile name to enum
            profile_mapping = {
                "Conservative": RiskProfileEnum.CONSERVATIVE.value,
                "Moderate Conservative": RiskProfileEnum.MODERATE_CONSERVATIVE.value,
                "Balanced": RiskProfileEnum.BALANCED.value,
                "Moderate Growth": RiskProfileEnum.MODERATE_GROWTH.value,
                "Growth": RiskProfileEnum.GROWTH.value,
                "Aggressive Growth": RiskProfileEnum.AGGRESSIVE_GROWTH.value
            }
            return profile_mapping.get(
                latest_assessment.final_risk_profile,
                client.initial_risk_profile.value if client.initial_risk_profile else RiskProfileEnum.BALANCED.value
            )
        
        # Fall back to client's set risk profile
        return client.initial_risk_profile.value if client.initial_risk_profile else RiskProfileEnum.BALANCED.value
    
    def _calculate_scenario(self, 
                          client: Client,
                          risk_profile_enum: str,
                          scenario: str,
                          years_to_project: int,
                          inflation_rate: float) -> Dict:
        """Calculate a specific scenario projection"""
        
        current_age = client.get_age() or 30
        retirement_age = client.expected_retirement_age or 65
        
        # Get return rate based on risk profile and scenario
        annual_return = self.risk_service.get_return_rate_for_profile(risk_profile_enum, scenario) / 100
        
        # Initialize yearly projections
        yearly_data = []
        
        # Calculate current financial position
        current_assets = self._calculate_current_assets(client)
        current_income = self._calculate_annual_income(client)
        current_expenses = self._calculate_annual_expenses(client)
        
        # Project year by year
        total_assets = current_assets
        
        for year in range(years_to_project):
            age = current_age + year
            is_retired = age >= retirement_age
            
            # Adjust risk profile if approaching/in retirement
            if is_retired or (retirement_age - age <= 5):
                # Switch to retirement risk profile
                adjusted_risk_profile = client.retired_risk_profile.value if client.retired_risk_profile else RiskProfileEnum.CONSERVATIVE.value
                annual_return = self.risk_service.get_return_rate_for_profile(adjusted_risk_profile, scenario) / 100
            
            # Calculate income for the year
            if is_retired:
                annual_income = self._calculate_retirement_income(client, age, inflation_rate, year)
            else:
                annual_income = current_income * ((1 + inflation_rate/100) ** year)
            
            # Calculate expenses for the year
            annual_expenses = current_expenses * ((1 + inflation_rate/100) ** year)
            
            # Calculate investment returns
            investment_returns = total_assets * annual_return
            
            # Calculate net cashflow
            net_cashflow = annual_income - annual_expenses
            
            # Update total assets
            total_assets = total_assets + investment_returns + net_cashflow
            
            # Skip KiwiSaver contributions for now due to schema issues
            # TODO: Fix KiwiSaver schema and re-enable
            # if not is_retired:
            #     kiwisaver_contribution = self._calculate_kiwisaver_contributions(client, annual_income)
            #     total_assets += kiwisaver_contribution
            
            yearly_data.append({
                "year": year + 1,
                "age": age,
                "is_retired": is_retired,
                "annual_income": round(annual_income, 2),
                "annual_expenses": round(annual_expenses, 2),
                "net_cashflow": round(net_cashflow, 2),
                "investment_returns": round(investment_returns, 2),
                "total_assets": round(max(0, total_assets), 2),
                "risk_profile": adjusted_risk_profile if is_retired else risk_profile_enum
            })
            
            # Stop if assets depleted
            if total_assets <= 0:
                break
        
        return {
            "yearly_projections": yearly_data,
            "final_assets": round(max(0, total_assets), 2),
            "years_until_depletion": len(yearly_data) if total_assets > 0 else len([y for y in yearly_data if y["total_assets"] > 0]),
            "total_retirement_income": sum(y["annual_income"] for y in yearly_data if y["is_retired"]),
            "average_return_rate": annual_return * 100
        }
    
    def _calculate_current_assets(self, client: Client) -> float:
        """Calculate client's current total assets"""
        
        assets = 0
        
        # Add current net worth
        assets += client.current_net_worth or 0
        
        # Skip KiwiSaver for now due to schema issues
        # TODO: Fix KiwiSaver schema and re-enable
        
        # Add lump sums
        try:
            lump_sums = self.db.query(LumpSum).filter(
                LumpSum.client_id == client.id
            ).all()
            
            for lump_sum in lump_sums:
                if lump_sum.amount:
                    assets += lump_sum.amount
        except:
            pass  # Skip if lump_sums table has issues
        
        return assets
    
    def _calculate_annual_income(self, client: Client) -> float:
        """Calculate client's current annual income"""
        
        total_income = 0
        
        # Get all income streams
        income_streams = self.db.query(IncomeStream).filter(
            IncomeStream.client_id == client.id
        ).all()
        
        for income in income_streams:
            # Convert to annual amount based on frequency
            annual_amount = self._convert_to_annual(income.current_amount, income.frequency.value)
            total_income += annual_amount
        
        # Add family member income if applicable
        family_members = self.db.query(FamilyMember).filter(
            FamilyMember.client_id == client.id
        ).all()
        
        for member in family_members:
            member_income = self.db.query(IncomeStream).filter(
                IncomeStream.family_member_id == member.id
            ).all()
            for income in member_income:
                annual_amount = self._convert_to_annual(income.current_amount, income.frequency.value)
                total_income += annual_amount
        
        return total_income
    
    def _calculate_annual_expenses(self, client: Client) -> float:
        """Calculate client's current annual expenses"""
        
        total_expenses = 0
        
        # Get all expense categories
        expense_categories = self.db.query(ExpenseCategory).filter(
            ExpenseCategory.client_id == client.id
        ).all()
        
        for expense in expense_categories:
            # Convert to annual amount based on frequency
            annual_amount = self._convert_to_annual(expense.current_amount, expense.frequency.value)
            total_expenses += annual_amount
        
        return total_expenses
    
    def _calculate_retirement_income(self, client: Client, age: int, inflation_rate: float, years_from_now: int) -> float:
        """Calculate retirement income including government superannuation"""
        
        income = 0
        
        # Add government superannuation (adjusted for inflation)
        if client.marital_status in ["married", "partnered"]:
            govt_super = self.govt_super_couple
        else:
            govt_super = self.govt_super_single
        
        income += govt_super * ((1 + inflation_rate/100) ** years_from_now)
        
        # Add any pension income streams
        income_streams = self.db.query(IncomeStream).filter(
            IncomeStream.client_id == client.id,
            IncomeStream.income_type.in_(["PENSION", "INVESTMENT"])
        ).all()
        
        for income_stream in income_streams:
            if income_stream.retired_amount:
                annual_amount = self._convert_to_annual(income_stream.retired_amount, income_stream.frequency.value)
                income += annual_amount * ((1 + inflation_rate/100) ** years_from_now)
        
        return income
    
    def _calculate_kiwisaver_contributions(self, client: Client, annual_income: float) -> float:
        """Calculate annual KiwiSaver contributions"""
        
        contributions = 0
        
        kiwisaver_accounts = self.db.query(KiwiSaverAccount).filter(
            KiwiSaverAccount.client_id == client.id
        ).all()
        
        for account in kiwisaver_accounts:
            # Employee contribution
            employee_contribution = annual_income * (account.contribution_rate / 100)
            
            # Employer contribution (max 3% for most cases)
            employer_contribution = annual_income * (min(account.employer_contribution_rate, 3) / 100)
            
            # Government contribution (max $521.43 per year)
            govt_contribution = min(employee_contribution * 0.5, 521.43)
            
            # Voluntary contributions
            voluntary = account.voluntary_contributions or 0
            
            contributions += employee_contribution + employer_contribution + govt_contribution + voluntary
        
        return contributions
    
    def _convert_to_annual(self, amount: float, frequency: str) -> float:
        """Convert amount to annual based on frequency"""
        
        frequency_multipliers = {
            "weekly": 52,
            "fortnightly": 26,
            "monthly": 12,
            "quarterly": 4,
            "annually": 1
        }
        
        return amount * frequency_multipliers.get(frequency, 1)
    
    def _calculate_summary(self, scenarios: Dict) -> Dict:
        """Calculate summary metrics across scenarios"""
        
        target_scenario = scenarios.get("target", {})
        yearly_projections = target_scenario.get("yearly_projections", [])
        
        # Find key metrics
        retirement_years = [y for y in yearly_projections if y["is_retired"]]
        if retirement_years:
            first_retirement_year = retirement_years[0]
            retirement_assets = first_retirement_year["total_assets"]
            retirement_income = first_retirement_year["annual_income"]
            retirement_expenses = first_retirement_year["annual_expenses"]
        else:
            retirement_assets = 0
            retirement_income = 0
            retirement_expenses = 0
        
        return {
            "retirement_assets": {
                "low": scenarios["low"]["yearly_projections"][0]["total_assets"] if scenarios["low"]["yearly_projections"] else 0,
                "target": retirement_assets,
                "high": scenarios["high"]["yearly_projections"][0]["total_assets"] if scenarios["high"]["yearly_projections"] else 0
            },
            "years_funds_last": {
                "low": scenarios["low"]["years_until_depletion"],
                "target": scenarios["target"]["years_until_depletion"],
                "high": scenarios["high"]["years_until_depletion"]
            },
            "retirement_income_adequacy": {
                "annual_income": retirement_income,
                "annual_expenses": retirement_expenses,
                "surplus_deficit": retirement_income - retirement_expenses,
                "coverage_ratio": (retirement_income / retirement_expenses * 100) if retirement_expenses > 0 else 100
            },
            "risk_adjusted_returns": {
                "low": scenarios["low"]["average_return_rate"],
                "target": scenarios["target"]["average_return_rate"],
                "high": scenarios["high"]["average_return_rate"]
            }
        }


class RiskAdjustedProjections:
    """Service for creating risk-adjusted financial projections"""
    
    def __init__(self, db: Session):
        self.db = db
        self.calculator = RetirementCalculator(db)
        
    def generate_projection_report(self, client_id: int) -> Dict:
        """Generate comprehensive projection report with risk adjustments"""
        
        projection = self.calculator.calculate_retirement_projection(client_id)
        
        # Add risk profile details
        client = self.db.query(Client).filter(Client.id == client_id).first()
        risk_assessment = self.db.query(ClientRiskAssessment).filter(
            ClientRiskAssessment.client_id == client_id,
            ClientRiskAssessment.is_completed == True
        ).order_by(ClientRiskAssessment.completed_at.desc()).first()
        
        if risk_assessment:
            projection["risk_assessment"] = {
                "assessment_date": risk_assessment.completed_at,
                "risk_profile": risk_assessment.final_risk_profile,
                "total_score": risk_assessment.total_score,
                "asset_allocation": risk_assessment.asset_allocation
            }
        
        return projection
    
    def compare_risk_scenarios(self, client_id: int) -> Dict:
        """Compare retirement outcomes across different risk profiles"""
        
        comparisons = {}
        risk_profiles = [
            RiskProfileEnum.CONSERVATIVE.value,
            RiskProfileEnum.BALANCED.value,
            RiskProfileEnum.GROWTH.value
        ]
        
        client = self.db.query(Client).filter(Client.id == client_id).first()
        original_profile = client.initial_risk_profile
        
        for profile in risk_profiles:
            # Temporarily set the risk profile
            client.initial_risk_profile = RiskProfileEnum(profile)
            
            # Calculate projection
            projection = self.calculator.calculate_retirement_projection(client_id)
            
            comparisons[profile] = {
                "final_assets": projection["scenarios"]["target"]["final_assets"],
                "years_funds_last": projection["scenarios"]["target"]["years_until_depletion"],
                "average_return": projection["scenarios"]["target"]["average_return_rate"]
            }
        
        # Restore original profile
        client.initial_risk_profile = original_profile
        
        return comparisons