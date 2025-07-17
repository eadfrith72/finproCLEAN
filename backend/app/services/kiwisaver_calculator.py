"""
KiwiSaver Calculator Service
Based on original FinPro Django calculation logic
"""
import numpy as np
import numpy_financial as npf
from typing import Dict, List, Tuple, Optional
from datetime import date, datetime
from sqlalchemy.orm import Session
from app.models.financial import KiwiSaverAccount, RiskProfile
from app.models.client import FamilyMember
from app.models.firm import FirmSettings


class KiwiSaverCalculator:
    """
    KiwiSaver projection calculator replicating original FinPro logic
    """
    
    # KiwiSaver configuration constants (from original property_types.csv)
    KS_MAX_WORKPLACE_RATE = 3.0  # Maximum workplace contribution rate (%)
    KS_KICK_START = 1000.0  # Initial government kickstart ($)
    KS_TC_ANNUAL = 521.43  # Annual tax credit maximum ($) - updated for 2024
    KS_TC_PERCENT = 50.0  # Tax credit percentage (%)
    KS_AGE_SUBSIDIES = 18  # Age when subsidies start
    KS_AGE_ENTITLEMENT = 65  # Age when funds can be withdrawn
    KS_MATURE_AGE = 65  # KiwiSaver maturity age
    
    def __init__(self, db: Optional[Session] = None):
        self.results = []
        self.db = db
        self._firm_settings = None
    
    def calculate_age(self, date_of_birth: date, as_of_date: Optional[date] = None) -> int:
        """Calculate current age from date of birth"""
        if as_of_date is None:
            as_of_date = date.today()
        
        age = as_of_date.year - date_of_birth.year
        if (as_of_date.month, as_of_date.day) < (date_of_birth.month, date_of_birth.day):
            age -= 1
        return age
    
    def calculate_tax_credit(self, member_contribution: float, tax_rate: float = 0.0, firm_id: Optional[int] = None) -> float:
        """
        Calculate government tax credit based on member contributions
        50% of member contributions up to maximum annual amount
        """
        # Get firm-specific settings
        settings = self.get_kiwisaver_settings(firm_id)
        
        # Tax credit is percentage of member contributions, up to maximum
        eligible_contribution = member_contribution
        tax_credit = min(eligible_contribution * settings['tax_credit_percent'], settings['tax_credit_annual'])
        return max(0, tax_credit)
    
    def calculate_employer_contribution(self, income: float, employer_rate: float, tax_rate: float) -> float:
        """Calculate employer contribution after tax"""
        gross_employer_contribution = income * (employer_rate / 100)
        # Employer contributions are subject to ESCT (Employer Superannuation Contribution Tax)
        net_employer_contribution = gross_employer_contribution * (1 - tax_rate / 100)
        return net_employer_contribution
    
    def get_end_target(self, real_target: float, vol_sav: float, working_savings: float, 
                      employer_additions: float, start_target: float, tax_credit: float) -> float:
        """
        Calculate end balance for target scenario using numpy fv function
        Uses monthly compounding as per original logic
        Tax credit is assumed to be paid mid-year (month 6)
        """
        if real_target <= 0:
            return start_target + vol_sav + working_savings + employer_additions + tax_credit
        
        monthly_rate = real_target / 100 / 12
        monthly_payment = (vol_sav + working_savings + employer_additions) / 12
        
        # Calculate balance at mid-year (before tax credit)
        mid_year_balance = npf.fv(monthly_rate, 6, -monthly_payment, -start_target)
        
        # Add tax credit at mid-year and compound for remaining 6 months
        end_balance = npf.fv(monthly_rate, 6, -monthly_payment, -(mid_year_balance + tax_credit))
        
        # Ensure we return a valid number
        if np.isnan(end_balance) or np.isinf(end_balance):
            # Fallback to simple calculation if npf.fv fails
            return start_target + vol_sav + working_savings + employer_additions + tax_credit
        
        return float(end_balance)
    
    def get_end_low(self, real_low: float, vol_sav: float, working_savings: float,
                   employer_additions: float, start_low: float, tax_credit: float) -> float:
        """
        Calculate end balance for low scenario using numpy fv function
        Uses monthly compounding as per original logic
        Tax credit is assumed to be paid mid-year (month 6)
        """
        if real_low <= 0:
            return start_low + vol_sav + working_savings + employer_additions + tax_credit
        
        monthly_rate = real_low / 100 / 12
        monthly_payment = (vol_sav + working_savings + employer_additions) / 12
        
        # Calculate balance at mid-year (before tax credit)
        mid_year_balance = npf.fv(monthly_rate, 6, -monthly_payment, -start_low)
        
        # Add tax credit at mid-year and compound for remaining 6 months
        end_balance = npf.fv(monthly_rate, 6, -monthly_payment, -(mid_year_balance + tax_credit))
        
        # Ensure we return a valid number
        if np.isnan(end_balance) or np.isinf(end_balance):
            # Fallback to simple calculation if npf.fv fails
            return start_low + vol_sav + working_savings + employer_additions + tax_credit
        
        return float(end_balance)
    
    def generate_projection(self, kiwisaver_account: KiwiSaverAccount, 
                          family_member: FamilyMember, risk_profile: RiskProfile,
                          employment_income: float = 0, marginal_tax_rate: float = 30.0,
                          voluntary_savings: float = 0, use_current_balance: bool = True,
                          post_retirement_spending: float = 0, life_expectancy: int = 85) -> Dict:
        """
        Generate KiwiSaver projection replicating original FinPro logic
        """
        # Calculate current age and years to maturity
        current_age = self.calculate_age(family_member.date_of_birth) if family_member.date_of_birth else 25
        maturity_age = kiwisaver_account.maturity_age or self.KS_MATURE_AGE
        years_to_maturity = max(0, maturity_age - current_age)
        
        if years_to_maturity <= 0:
            return {
                'projections': [],
                'final_target': kiwisaver_account.current_balance,
                'final_low': kiwisaver_account.current_balance,
                'total_contributions': 0,
                'total_employer': 0,
                'total_tax_credits': 0
            }
        
        # Initialize starting balances
        start_target = kiwisaver_account.current_balance if use_current_balance else 0.0
        start_low = kiwisaver_account.current_balance if use_current_balance else 0.0
        
        # Get return rates from risk profile
        target_return = risk_profile.target_returns / 100 if risk_profile else 0.065
        low_return = risk_profile.low_returns / 100 if risk_profile else 0.03
        
        # Initialize tracking variables
        total_member_contributions = 0
        total_employer_contributions = 0
        total_tax_credits = 0
        
        projections = []
        
        # Generate year-by-year projections
        for year in range(years_to_maturity):
            age = current_age + year
            
            # Calculate working savings (member contribution)
            working_rate = kiwisaver_account.contribution_rate or 3.0
            working_savings = employment_income * (working_rate / 100) if employment_income > 0 else 0
            
            # Calculate employer contribution
            employer_rate = kiwisaver_account.employer_contribution_rate or 3.0
            employer_additions = self.calculate_employer_contribution(
                employment_income, employer_rate, marginal_tax_rate
            ) if employment_income > 0 else 0
            
            # Calculate tax credit based on member contribution (only if age 18+)
            tax_credit = 0
            # Get firm_id safely
            firm_id = None
            if hasattr(family_member, 'client') and family_member.client:
                firm_id = family_member.client.firm_id
            
            settings = self.get_kiwisaver_settings(firm_id)
            if age >= settings['age_subsidies']:
                tax_credit = self.calculate_tax_credit(working_savings, marginal_tax_rate, firm_id)
            
            # Use voluntary contributions
            vol_sav = voluntary_savings or kiwisaver_account.voluntary_contributions or 0
            
            # Calculate end balances for both scenarios
            end_target = self.get_end_target(
                target_return * 100, vol_sav, working_savings, 
                employer_additions, start_target, tax_credit
            )
            
            end_low = self.get_end_low(
                low_return * 100, vol_sav, working_savings,
                employer_additions, start_low, tax_credit
            )
            
            # Store projection for this year
            projection = {
                'year': year + 1,
                'age': age + 1,  # Age at end of year
                'working_income': employment_income,
                'working_rate': working_rate,
                'working_savings': working_savings,
                'employer_additions': employer_additions,
                'voluntary_savings': vol_sav,
                'tax_credit': tax_credit,
                'start_target': start_target,
                'end_target': end_target,
                'start_low': start_low,
                'end_low': end_low,
                'target_return': target_return * 100,
                'low_return': low_return * 100
            }
            
            projections.append(projection)
            
            # Update running totals
            total_member_contributions += working_savings + vol_sav
            total_employer_contributions += employer_additions
            total_tax_credits += tax_credit
            
            # Set starting balance for next year
            start_target = end_target
            start_low = end_low
        
        # Calculate post-retirement analysis if spending amount provided
        post_retirement_analysis = None
        if post_retirement_spending > 0:
            post_retirement_analysis = self.calculate_fund_longevity(
                final_balance=start_target,
                annual_spending=post_retirement_spending,
                maturity_age=maturity_age,
                life_expectancy=life_expectancy,
                inflation_rate=2.5  # Assume 2.5% inflation for spending increases
            )

        result = {
            'projections': projections,
            'final_target': start_target,
            'final_low': start_low,
            'total_member_contributions': total_member_contributions,
            'total_employer_contributions': total_employer_contributions,
            'total_tax_credits': total_tax_credits,
            'years_to_maturity': years_to_maturity,
            'current_age': current_age,
            'maturity_age': maturity_age
        }
        
        # Add post-retirement analysis if available
        if post_retirement_analysis:
            result['post_retirement_analysis'] = post_retirement_analysis
            
        return result
    
    def calculate_fund_longevity(self, final_balance: float, annual_spending: float, 
                               maturity_age: int, life_expectancy: int, 
                               inflation_rate: float = 2.5) -> Dict:
        """
        Calculate how long KiwiSaver funds will last in retirement
        """
        years_in_retirement = life_expectancy - maturity_age
        remaining_balance = final_balance
        annual_spending_current = annual_spending
        fund_depletion_data = []
        years_funds_last = 0
        
        # Simulate year by year spending in retirement
        for year in range(years_in_retirement + 5):  # Add buffer years to see depletion
            age = maturity_age + year
            
            # Apply inflation to spending
            if year > 0:
                annual_spending_current *= (1 + inflation_rate / 100)
            
            # Deduct annual spending from remaining balance
            remaining_balance -= annual_spending_current
            
            fund_depletion_data.append({
                'age': age,
                'year_in_retirement': year + 1,
                'annual_spending': round(annual_spending_current, 0),
                'remaining_balance': max(0, round(remaining_balance, 0))
            })
            
            # Track when funds run out
            if remaining_balance > 0 and years_funds_last == 0:
                years_funds_last = year + 1
            elif remaining_balance <= 0 and years_funds_last == 0:
                years_funds_last = year
                break
        
        # Calculate shortfall if funds run out before life expectancy
        shortfall_years = max(0, years_in_retirement - years_funds_last)
        funds_last_until_age = maturity_age + years_funds_last
        
        # Calculate sustainable spending amounts
        sustainable_spending = self.calculate_sustainable_spending(
            final_balance, years_in_retirement, inflation_rate
        )
        
        return {
            'years_funds_last': years_funds_last,
            'funds_last_until_age': funds_last_until_age,
            'shortfall_years': shortfall_years,
            'life_expectancy': life_expectancy,
            'years_in_retirement': years_in_retirement,
            'fund_sufficient': years_funds_last >= years_in_retirement,
            'fund_depletion_data': fund_depletion_data[:min(len(fund_depletion_data), years_in_retirement + 2)],
            'sustainable_spending': sustainable_spending
        }
    
    def calculate_sustainable_spending(self, final_balance: float, years_in_retirement: int, 
                                     inflation_rate: float = 2.5) -> Dict:
        """
        Calculate the sustainable annual and weekly spending amounts that will last exactly 
        until life expectancy, accounting for inflation.
        
        This is essentially a present value of annuity calculation where we solve for the payment.
        """
        if years_in_retirement <= 0 or final_balance <= 0:
            return {
                'annual_amount': 0,
                'weekly_amount': 0,
                'monthly_amount': 0,
                'calculation_method': 'insufficient_data'
            }
        
        # Convert inflation rate to decimal
        inflation_decimal = inflation_rate / 100
        
        if inflation_decimal == 0:
            # Simple case: no inflation
            annual_amount = final_balance / years_in_retirement
        else:
            # Complex case: account for inflation
            # Present value of growing annuity formula: PMT = PV / [((1 - (1+g)^n * (1+r)^-n) / (r-g))]
            # Where: PV = present value (final_balance), n = years, r = discount rate, g = growth rate
            # For retirement spending, we assume no real return (discount rate = inflation rate)
            # This simplifies to: PMT = PV * r / (1 - (1+r)^-n)
            
            # Calculate the annual payment for an inflation-adjusted annuity
            # Using the present value of growing annuity formula
            r = inflation_decimal  # Real discount rate (assuming no real return in retirement)
            n = years_in_retirement
            
            if abs(r) < 0.0001:  # Essentially zero inflation
                annual_amount = final_balance / n
            else:
                # Present value of growing annuity where payments grow at inflation rate
                # PMT = PV * r / (1 - (1+r)^-n)
                pv_factor = (1 - (1 + r) ** -n) / r
                annual_amount = final_balance / pv_factor
        
        # Calculate weekly and monthly amounts
        weekly_amount = annual_amount / 52
        monthly_amount = annual_amount / 12
        
        return {
            'annual_amount': round(annual_amount, 0),
            'weekly_amount': round(weekly_amount, 0),
            'monthly_amount': round(monthly_amount, 0),
            'calculation_method': 'inflation_adjusted_annuity',
            'years_in_retirement': years_in_retirement,
            'inflation_rate': inflation_rate
        }
    
    def calculate_today_value(self, future_value: float, years: int, inflation_rate: float = 2.5) -> float:
        """
        Calculate today's purchasing power value of future amount
        """
        if years <= 0:
            return future_value
        
        return future_value / ((1 + inflation_rate / 100) ** years)
    
    def _get_firm_settings(self, firm_id: int) -> Optional[FirmSettings]:
        """Get firm settings or use defaults"""
        if not self.db:
            return None
            
        if not self._firm_settings:
            self._firm_settings = self.db.query(FirmSettings).filter(
                FirmSettings.firm_id == firm_id
            ).first()
        
        return self._firm_settings
    
    def get_kiwisaver_settings(self, firm_id: Optional[int] = None) -> Dict:
        """Get KiwiSaver settings from firm or use defaults"""
        settings = {
            'max_workplace_rate': self.KS_MAX_WORKPLACE_RATE,
            'kick_start': self.KS_KICK_START,
            'tax_credit_annual': self.KS_TC_ANNUAL,
            'tax_credit_percent': self.KS_TC_PERCENT,
            'age_subsidies': self.KS_AGE_SUBSIDIES,
            'age_entitlement': self.KS_AGE_ENTITLEMENT,
            'mature_age': self.KS_MATURE_AGE
        }
        
        if firm_id and self.db:
            firm_settings = self._get_firm_settings(firm_id)
            if firm_settings:
                # Override with firm-specific settings
                settings['max_workplace_rate'] = (firm_settings.kiwisaver_max_workplace_contribution_rate or 1000) / 100
                settings['tax_credit_annual'] = firm_settings.kiwisaver_tax_credit_amount or self.KS_TC_ANNUAL
                settings['tax_credit_percent'] = (firm_settings.kiwisaver_tax_credit_rate or 50) / 100
                settings['age_subsidies'] = firm_settings.kiwisaver_age_eligibility or self.KS_AGE_SUBSIDIES
                settings['age_entitlement'] = firm_settings.kiwisaver_expected_age_entitlement or self.KS_AGE_ENTITLEMENT
                settings['mature_age'] = firm_settings.default_kiwisaver_maturity_age or self.KS_MATURE_AGE
        
        return settings
    
    def generate_chart_data(self, projections: List[Dict]) -> Dict:
        """
        Generate chart data in format suitable for frontend charting
        """
        chart_data = {
            'labels': [],
            'target_values': [],
            'low_values': [],
            'own_contributions': []
        }
        
        own_contribution_total = 0
        
        for proj in projections:
            # Ensure all values are valid numbers before adding to chart data
            age = proj.get('age', 0)
            end_target = proj.get('end_target', 0)
            end_low = proj.get('end_low', 0)
            working_savings = proj.get('working_savings', 0)
            voluntary_savings = proj.get('voluntary_savings', 0)
            
            # Skip if any value is NaN or infinite
            if (np.isnan(end_target) or np.isinf(end_target) or 
                np.isnan(end_low) or np.isinf(end_low)):
                continue
            
            chart_data['labels'].append(int(age))
            chart_data['target_values'].append(round(float(end_target), 0))
            chart_data['low_values'].append(round(float(end_low), 0))
            
            # Calculate cumulative own contributions (member + voluntary)
            own_contribution_total += float(working_savings) + float(voluntary_savings)
            chart_data['own_contributions'].append(round(own_contribution_total, 0))
        
        return chart_data