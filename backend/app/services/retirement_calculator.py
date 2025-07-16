"""
Enhanced Retirement Calculator with Risk Profile Integration
Provides risk-adjusted retirement projections based on client risk assessments
"""
from typing import Dict, List, Optional, Tuple
from datetime import datetime, date
from dateutil.relativedelta import relativedelta
import numpy_financial as npf
import numpy as np
from sqlalchemy.orm import Session

from app.models import (
    Client, FamilyMember, IncomeStream, ExpenseCategory,
    KiwiSaverAccount, RiskProfile, ClientRiskAssessment,
    RiskProfileEnum, PersonalTaxRate, FirmSettings, LumpSum
)
from app.services.risk_service import RiskCalculationService


class RetirementCalculator:
    """Enhanced retirement calculator with risk profile integration"""
    
    def __init__(self, db: Session):
        self.db = db
        self.risk_service = RiskCalculationService(db)
        self.govt_super_single = 25811  # NZ Super annual rate (single)
        self.govt_super_couple = 39599  # NZ Super annual rate (couple)
        self._firm_settings = None
        self._tax_rate = None
        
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
        
        # Calculate life expectancy to determine projection length
        life_expectancy = self._calculate_life_expectancy(client)
        # Always project at least until retirement + 20 years, matching old FinPro logic
        min_years_to_project = max(30, (retirement_age - current_age) + 20)
        years_to_project = max(min_years_to_project, min(years_to_project, life_expectancy - current_age + 5))
        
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
                "life_expectancy": self._calculate_life_expectancy(client)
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
    
    def calculate_retirement_projection_with_parameters(self, 
                                                      client_id: int,
                                                      years_to_project: int = 30,
                                                      inflation_rate: float = 2.5,
                                                      current_investments: float = 0,
                                                      annual_contributions: float = 0,
                                                      annual_withdrawals: float = 0,
                                                      pre_retirement_risk: str = 'balanced',
                                                      retired_risk: str = 'conservative',
                                                      retirement_age: int = 65) -> Dict:
        """Calculate retirement projection with custom parameters - matching old FinPro"""
        
        client = self.db.query(Client).filter(Client.id == client_id).first()
        if not client:
            raise ValueError("Client not found")
        
        # Use custom parameters instead of client data
        current_age = client.get_age() or 30
        years_to_retirement = max(0, retirement_age - current_age)
        
        # Calculate life expectancy to determine projection length
        life_expectancy = self._calculate_life_expectancy(client)
        # Always project at least until retirement + 20 years, matching old FinPro logic
        min_years_to_project = max(30, (retirement_age - current_age) + 20)
        years_to_project = max(min_years_to_project, min(years_to_project, life_expectancy - current_age + 5))
        
        # Initialize projection data with custom parameters
        projection = {
            "client_info": {
                "name": client.full_name,
                "current_age": current_age,
                "retirement_age": retirement_age,
                "years_to_retirement": years_to_retirement,
                "risk_profile": pre_retirement_risk,
                "life_expectancy": life_expectancy
            },
            "scenarios": {},
            "summary": {},
            "assumptions": {
                "inflation_rate": inflation_rate,
                "risk_profile": pre_retirement_risk
            }
        }
        
        # Calculate projections for different scenarios using custom parameters
        scenarios = ["low", "target", "high"]
        for scenario in scenarios:
            projection["scenarios"][scenario] = self._calculate_scenario_with_parameters(
                client, scenario, years_to_project, inflation_rate,
                current_investments, annual_contributions, annual_withdrawals,
                pre_retirement_risk, retired_risk, retirement_age
            )
        
        # Calculate summary metrics
        projection["summary"] = self._calculate_summary(projection["scenarios"])
        
        return projection
    
    def _calculate_scenario_with_parameters(self, 
                                          client: Client,
                                          scenario: str,
                                          years_to_project: int,
                                          inflation_rate: float,
                                          current_investments: float,
                                          annual_contributions: float,
                                          annual_withdrawals: float,
                                          pre_retirement_risk: str,
                                          retired_risk: str,
                                          retirement_age: int) -> Dict:
        """Calculate scenario with custom parameters"""
        
        current_age = client.get_age() or 30
        
        # Get return rate based on custom risk profile and scenario
        annual_return = self._get_risk_adjusted_return(client, pre_retirement_risk, scenario)
        
        # Initialize yearly projections
        yearly_data = []
        
        # Old FinPro calculation - EXACT reproduction using FV formula
        start_balance = current_investments
        
        print(f"\n>>> CRITICAL: Starting calculation with initial investment: ${start_balance:,.2f}")
        print(f">>> This should be $424,400 based on your input!")
        
        # Old FinPro separate income model for display only
        base_salary = 50000  
        current_income = base_salary
        current_expenses = base_salary * 0.8
        
        # Project year by year using OLD FINPRO FV FORMULA
        for year in range(years_to_project):
            age = current_age + year
            is_retired = age >= retirement_age
            
            # Get risk profile and return rate for this year
            if is_retired:
                annual_return = self._get_risk_adjusted_return(client, retired_risk, scenario)
            else:
                annual_return = self._get_risk_adjusted_return(client, pre_retirement_risk, scenario)
            
            # OLD FINPRO: Get month_end_per_annum_regular (contributions/withdrawals)
            # CRITICAL: Old finpro stores withdrawals as NEGATIVE in the database
            # e.g., withdraw_pa_during_retirement = -21641
            if not is_retired:
                # Before retirement: positive contributions
                month_end_per_annum_regular = annual_contributions
            else:
                # During retirement: withdrawals should be negative
                # Old finpro stores them as negative, but we receive positive values
                month_end_per_annum_regular = -1 * abs(annual_withdrawals)
            
            # Calculate year end lump sum for this projection year
            year_end_lump_sum = self._calculate_year_end_lump_sum(client, year, inflation_rate)
            
            # OLD FINPRO FV CALCULATION - EXACT REPRODUCTION
            # end_balance = fv(rate/12, 12, -pmt/12, -pv)
            # Where: rate = annual return, pmt = regular payments, pv = start + lump sums
            
            if year == 0:
                # First year: use initial investment as start
                start_this_year = start_balance
            else:
                # Subsequent years: use previous year's end balance
                start_this_year = yearly_data[year-1]["total_assets"]
            
            # OLD FINPRO EXACT CODE - from get_end_target() and get_end_low()
            try:
                # Debug retirement transition and first few retirement years
                if (year < 3) or (age >= retirement_age and age <= retirement_age + 2):
                    print(f"\n=== YEAR {year+1} (Age {age}) FV CALCULATION ===")
                    print(f"Is Retired: {is_retired}")
                    print(f"Start balance: ${start_this_year:,.2f}")
                    print(f"Annual return: {annual_return}%")
                    print(f"Monthly rate: {float(annual_return/100)/12}")
                    print(f"Annual contribution/withdrawal: ${month_end_per_annum_regular:,.2f}")
                    print(f"Monthly payment: ${-1 * float(month_end_per_annum_regular) / 12:,.2f}")
                    print(f"PV parameter: ${(-1 * float(year_end_lump_sum)) - float(start_this_year):,.2f}")
                
                # Old FinPro formula from models.py line 371-373:
                # end_target = fv(float(target_return/100)/12, 12, -1 * (float(month_end_per_annum_regular) /12),
                #     (-1 * float(year_end_lump_sum)) - float(start_target))
                
                end_balance = npf.fv(
                    float(annual_return/100)/12,  # rate
                    12,  # nper
                    -1 * (float(month_end_per_annum_regular) / 12),  # pmt
                    (-1 * float(year_end_lump_sum)) - float(start_this_year)  # pv
                )
                
                if (year < 3) or (age >= retirement_age and age <= retirement_age + 2):
                    print(f"End balance: ${end_balance:,.2f}")
                    print(f"============================")
                
                # Old FinPro: Graph must not go below y axis
                if end_balance < 0:
                    end_balance = 0
                    
            except (ValueError, ZeroDivisionError) as e:
                # Fallback if FV calculation fails
                print(f"FV calculation failed in year {year+1}: {e}")
                end_balance = start_this_year
            
            # Calculate display values for income/expenses (separate from FV calculation)
            if is_retired:
                gross_income = self._calculate_retirement_income(client, age, inflation_rate, year)
            else:
                gross_income = current_income * ((1 + inflation_rate/100) ** year)
            
            net_income = self._calculate_net_income(client, gross_income)
            annual_expenses = current_expenses * ((1 + inflation_rate/100) ** year)
            net_cashflow = net_income - annual_expenses
            
            # Calculate investment returns for display (not used in FV calculation)
            investment_returns = start_this_year * (annual_return/100) if start_this_year > 0 else 0
            
            yearly_data.append({
                "year": year + 1,
                "age": age,
                "is_retired": is_retired,
                "gross_income": round(gross_income, 2),
                "net_income": round(net_income, 2),
                "annual_income": round(net_income, 2),  # Keep for backward compatibility
                "annual_expenses": round(annual_expenses, 2),
                "net_cashflow": round(net_cashflow, 2),
                "investment_returns": round(investment_returns, 2),
                "contributions": round(max(0, month_end_per_annum_regular), 2),  # Positive contributions
                "withdrawals": round(max(0, -month_end_per_annum_regular), 2),  # Positive withdrawals
                "lump_sum": round(year_end_lump_sum, 2),
                "total_assets": round(end_balance, 2),  # Use FV calculation result
                "risk_profile": retired_risk if is_retired else pre_retirement_risk,
                "tax_paid": round(gross_income - net_income, 2),
                # Old FinPro debugging fields
                "start_balance": round(start_this_year, 2),
                "month_end_per_annum_regular": round(month_end_per_annum_regular, 2),
                "annual_return_rate": round(annual_return, 2)
            })
        
        # Calculate final values
        final_assets = yearly_data[-1]["total_assets"] if yearly_data else 0
        
        return {
            "yearly_projections": yearly_data,
            "final_assets": round(final_assets, 2),
            "years_until_depletion": len([y for y in yearly_data if y["total_assets"] > 0]) if any(y["total_assets"] <= 0 for y in yearly_data) else len(yearly_data),
            "total_retirement_income": sum(y["annual_income"] for y in yearly_data if y["is_retired"]),
            "average_return_rate": annual_return
        }
    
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
        annual_return = self._get_risk_adjusted_return(client, risk_profile_enum, scenario) / 100
        
        # Initialize yearly projections
        yearly_data = []
        
        # Calculate current financial position - use defaults if no data like old FinPro
        current_assets = self._calculate_current_assets(client)
        current_income = self._calculate_annual_income(client)
        current_expenses = self._calculate_annual_expenses(client)
        
        # Apply old FinPro defaults if data is missing
        if current_income == 0:
            current_income = 50000  # Default $50k income like old FinPro
        if current_expenses == 0:
            current_expenses = current_income * 0.8  # Default 80% of income as expenses
        if current_assets == 0:
            current_assets = 10000  # Default starting assets
        
        # Project year by year
        total_assets = current_assets
        
        for year in range(years_to_project):
            age = current_age + year
            is_retired = age >= retirement_age
            
            # Adjust risk profile if approaching/in retirement
            if is_retired or (retirement_age - age <= 5):
                # Switch to retirement risk profile
                adjusted_risk_profile = client.retired_risk_profile.value if client.retired_risk_profile else RiskProfileEnum.CONSERVATIVE.value
                annual_return = self._get_risk_adjusted_return(client, adjusted_risk_profile, scenario) / 100
            
            # Calculate income for the year
            if is_retired:
                gross_income = self._calculate_retirement_income(client, age, inflation_rate, year)
            else:
                gross_income = current_income * ((1 + inflation_rate/100) ** year)
            
            # Calculate net income after tax
            net_income = self._calculate_net_income(client, gross_income)
            
            # Calculate expenses for the year
            annual_expenses = current_expenses * ((1 + inflation_rate/100) ** year)
            
            # Calculate net cashflow
            net_cashflow = net_income - annual_expenses
            
            # Add lump sum impact for this year
            year_lump_sum = self._calculate_year_end_lump_sum(client, year, inflation_rate)
            net_cashflow += year_lump_sum
            
            # OLD FINPRO FV CALCULATION - EXACT REPRODUCTION
            # Formula from old finpro models.py line 371-373:
            # end_target = fv(float(target_return/100)/12, 12, -1 * (float(month_end_per_annum_regular) /12),
            #     (-1 * float(year_end_lump_sum)) - float(start_target))
            # 
            # Where:
            # - rate = annual return rate / 12 (monthly rate)
            # - nper = 12 (months)
            # - pmt = monthly regular payment (negative for withdrawals)
            # - pv = -(lump sum + starting balance)
            
            # Calculate using numpy financial FV formula with monthly compounding
            total_assets = npf.fv(
                annual_return / 12,  # Monthly rate
                12,  # 12 months
                -net_cashflow / 12,  # Monthly payment (negative for FV convention)
                -total_assets  # Present value (negative for FV convention)
            )
            
            # Old FinPro: Graph must not go below y axis (set to 0 if negative)
            if total_assets < 0:
                total_assets = 0
            
            # Skip KiwiSaver contributions for now due to schema issues
            # TODO: Fix KiwiSaver schema and re-enable
            # if not is_retired:
            #     kiwisaver_contribution = self._calculate_kiwisaver_contributions(client, annual_income)
            #     total_assets += kiwisaver_contribution
            
            # Calculate investment returns for display (not used in FV calculation)
            investment_returns = total_assets * annual_return if total_assets > 0 else 0
            
            yearly_data.append({
                "year": year + 1,
                "age": age,
                "is_retired": is_retired,
                "gross_income": round(gross_income, 2),
                "net_income": round(net_income, 2),
                "annual_income": round(net_income, 2),  # Keep for backward compatibility
                "annual_expenses": round(annual_expenses, 2),
                "net_cashflow": round(net_cashflow, 2),
                "investment_returns": round(investment_returns, 2),
                "total_assets": round(total_assets, 2),
                "lump_sum": round(year_lump_sum, 2),
                "risk_profile": adjusted_risk_profile if is_retired else risk_profile_enum,
                "tax_paid": round(gross_income - net_income, 2)
            })
            
            # Don't stop projections early like old FinPro - continue even if assets negative
            # This matches old FinPro behavior which showed full projections
        
        return {
            "yearly_projections": yearly_data,
            "final_assets": round(total_assets, 2),
            "years_until_depletion": len([y for y in yearly_data if y["total_assets"] > 0]) if any(y["total_assets"] <= 0 for y in yearly_data) else len(yearly_data),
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
            "WEEKLY": 52,
            "FORTNIGHTLY": 26,
            "MONTHLY": 12,
            "QUARTERLY": 4,
            "ANNUALLY": 1
        }
        
        frequency_key = frequency.value if hasattr(frequency, 'value') else frequency
        return amount * frequency_multipliers.get(frequency_key, 1)
    
    def _calculate_year_end_lump_sum(self, client: Client, current_year: int, inflation_rate: float) -> float:
        """Calculate total lump sum impact for a specific year"""
        
        total_lump_sum = 0
        
        try:
            lump_sums = self.db.query(LumpSum).filter(
                LumpSum.client_id == client.id
            ).all()
            
            current_date = datetime.now()
            current_year_date = current_date.replace(year=current_date.year + current_year)
            
            for lump_sum in lump_sums:
                if lump_sum.target_date and lump_sum.amount:
                    target_date = lump_sum.target_date
                    
                    # Check if this lump sum occurs in the current projection year
                    # We consider it applies if target date falls within the projection year
                    if target_date.year == current_year_date.year:
                        amount = lump_sum.amount
                        
                        # Apply inflation adjustment if specified
                        if lump_sum.inflation_adjusted == 'yes':
                            years_to_target = current_year
                            amount = amount * ((1 + inflation_rate/100) ** years_to_target)
                        
                        # Income lump sums are positive, expense lump sums are negative
                        if lump_sum.lump_sum_type == 'income':
                            total_lump_sum += amount
                        elif lump_sum.lump_sum_type == 'expense':
                            total_lump_sum -= amount
                            
        except Exception as e:
            # Skip if there are any issues with lump sums table
            print(f"Warning: Could not process lump sums for year {current_year}: {e}")
            pass
        
        return total_lump_sum
    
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
        
        # Find retirement assets for all scenarios at the same retirement age
        retirement_assets_low = 0
        retirement_assets_high = 0
        
        # Get the retirement year index from target scenario
        retirement_year_index = next((i for i, y in enumerate(yearly_projections) if y["is_retired"]), -1)
        
        if retirement_year_index >= 0:
            # Get assets at retirement for each scenario
            low_projections = scenarios.get("low", {}).get("yearly_projections", [])
            if retirement_year_index < len(low_projections):
                retirement_assets_low = low_projections[retirement_year_index]["total_assets"]
            
            high_projections = scenarios.get("high", {}).get("yearly_projections", [])
            if retirement_year_index < len(high_projections):
                retirement_assets_high = high_projections[retirement_year_index]["total_assets"]
        
        return {
            "retirement_assets": {
                "low": retirement_assets_low,
                "target": retirement_assets,
                "high": retirement_assets_high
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
    
    def _get_firm_settings(self, client: Client) -> FirmSettings:
        """Get firm settings for the client's firm"""
        if not self._firm_settings:
            self._firm_settings = self.db.query(FirmSettings).filter(
                FirmSettings.firm_id == client.firm_id
            ).first()
            if not self._firm_settings:
                # Create default settings if none exist
                self._firm_settings = FirmSettings(firm_id=client.firm_id)
                self.db.add(self._firm_settings)
                self.db.commit()
        return self._firm_settings
    
    def _get_active_tax_rate(self, client: Client) -> Optional[PersonalTaxRate]:
        """Get the active personal tax rate for the client's firm"""
        if not self._tax_rate:
            # First try to get the default tax rate
            self._tax_rate = self.db.query(PersonalTaxRate).filter(
                PersonalTaxRate.firm_id == client.firm_id,
                PersonalTaxRate.is_active == True,
                PersonalTaxRate.is_default == True
            ).first()
            
            # If no default, get any active tax rate
            if not self._tax_rate:
                self._tax_rate = self.db.query(PersonalTaxRate).filter(
                    PersonalTaxRate.firm_id == client.firm_id,
                    PersonalTaxRate.is_active == True
                ).order_by(PersonalTaxRate.tax_year.desc()).first()
        
        return self._tax_rate
    
    def _calculate_life_expectancy(self, client: Client) -> int:
        """Calculate life expectancy based on gender and health factors"""
        firm_settings = self._get_firm_settings(client)
        
        # Start with gender-specific life expectancy
        base_life_expectancy = getattr(firm_settings, 'default_life_expectancy', 85) or 85
        
        # Check if we have gender-specific data
        if hasattr(client, 'gender') and client.gender:
            gender_lower = client.gender.lower()
            if gender_lower == 'male':
                base_life_expectancy = getattr(firm_settings, 'default_life_expectancy_male', 84) or 84
            elif gender_lower == 'female':
                base_life_expectancy = getattr(firm_settings, 'default_life_expectancy_female', 86) or 86
        
        # Note: health_status and is_smoker are not part of the Client model
        # These would need to be added to the model if health adjustments are needed
        
        return int(base_life_expectancy)
    
    def _get_risk_adjusted_return(self, client: Client, risk_profile_enum: str, scenario: str) -> float:
        """Get risk-adjusted return rate using firm settings and risk profile"""
        firm_settings = self._get_firm_settings(client)
        
        # First check if the risk profile has custom return rates
        risk_profile_name = risk_profile_enum.replace('_', ' ').title()
        risk_profile = self.db.query(RiskProfile).filter(
            RiskProfile.firm_id == client.firm_id,
            RiskProfile.name == risk_profile_name
        ).first()
        
        if risk_profile:
            # Use risk profile specific returns
            if scenario == "low":
                return getattr(risk_profile, 'low_returns', 3.0)
            elif scenario == "high":
                return getattr(risk_profile, 'high_returns', 9.0) or getattr(risk_profile, 'target_returns', 6.0) * 1.3
            else:  # target
                return getattr(risk_profile, 'target_returns', 6.0)
        
        # Fall back to firm settings default returns
        base_rate = 6.0  # Default 6%
        
        if risk_profile_enum == RiskProfileEnum.CONSERVATIVE.value:
            base_rate = getattr(firm_settings, 'conservative_return_rate', 3.0) or 3.0
        elif risk_profile_enum in [RiskProfileEnum.BALANCED.value, RiskProfileEnum.MODERATE_CONSERVATIVE.value]:
            base_rate = getattr(firm_settings, 'balanced_return_rate', 5.0) or 5.0
        elif risk_profile_enum in [RiskProfileEnum.GROWTH.value, RiskProfileEnum.MODERATE_GROWTH.value, RiskProfileEnum.AGGRESSIVE_GROWTH.value]:
            base_rate = getattr(firm_settings, 'growth_return_rate', 7.0) or 7.0
        
        # Adjust for scenario
        if scenario == "low":
            return base_rate * 0.7  # 70% of base
        elif scenario == "high":
            return base_rate * 1.3  # 130% of base
        else:  # target
            return base_rate
    
    def _calculate_net_income(self, client: Client, gross_income: float) -> float:
        """Calculate net income after tax using firm's tax rates"""
        tax_rate = self._get_active_tax_rate(client)
        
        if tax_rate and hasattr(tax_rate, 'calculate_tax'):
            tax_calc = tax_rate.calculate_tax(gross_income)
            return tax_calc.get("net_income", gross_income * 0.7)
        
        # Fallback to simple calculation if no tax rate configured
        # Assume 30% effective tax rate
        return gross_income * 0.7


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
    
    def generate_projection_report_with_parameters(self, client_id: int, parameters: Dict) -> Dict:
        """Generate projection report with custom parameters"""
        
        # Extract parameters with defaults - convert strings to numbers
        years_to_project = int(parameters.get('years_to_project', 30))
        inflation_rate = float(parameters.get('inflationRate', 2.5))
        current_investments = float(parameters.get('currentInvestments', 0))
        annual_contributions = float(parameters.get('annualContributions', 0))
        annual_withdrawals = float(parameters.get('annualWithdrawals', 0))
        pre_retirement_risk = parameters.get('preRetirementRiskProfile', 'balanced')
        retired_risk = parameters.get('retiredRiskProfile', 'conservative')
        retirement_age = int(parameters.get('retirementAge', 65))
        
        # Log the parameters being used
        print(f"\n=== Retirement Calculation Parameters ===")
        print(f"Current Investments: ${current_investments:,.2f}")
        print(f"Annual Contributions: ${annual_contributions:,.2f}")
        print(f"Annual Withdrawals: ${annual_withdrawals:,.2f}")
        print(f"Pre-retirement Risk: {pre_retirement_risk}")
        print(f"Retirement Risk: {retired_risk}")
        print(f"Retirement Age: {retirement_age}")
        print(f"Inflation Rate: {inflation_rate}%")
        print(f"Raw parameters received: {parameters}")
        print(f"=====================================\n")
        
        # Use custom calculator with parameters
        projection = self.calculator.calculate_retirement_projection_with_parameters(
            client_id=client_id,
            years_to_project=years_to_project,
            inflation_rate=inflation_rate,
            current_investments=current_investments,
            annual_contributions=annual_contributions,
            annual_withdrawals=annual_withdrawals,
            pre_retirement_risk=pre_retirement_risk,
            retired_risk=retired_risk,
            retirement_age=retirement_age
        )
        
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
    
