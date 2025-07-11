"""
KiwiSaver Calculator Service
Based on original FinPro Django calculation logic
"""
import numpy as np
import numpy_financial as npf
from typing import Dict, List, Tuple, Optional
from datetime import date, datetime
from app.models.financial import KiwiSaverAccount, RiskProfile
from app.models.client import FamilyMember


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
    
    def __init__(self):
        self.results = []
    
    def calculate_age(self, date_of_birth: date, as_of_date: Optional[date] = None) -> int:
        """Calculate current age from date of birth"""
        if as_of_date is None:
            as_of_date = date.today()
        
        age = as_of_date.year - date_of_birth.year
        if (as_of_date.month, as_of_date.day) < (date_of_birth.month, date_of_birth.day):
            age -= 1
        return age
    
    def calculate_tax_credit(self, member_contribution: float, tax_rate: float = 0.0) -> float:
        """
        Calculate government tax credit based on member contributions
        50% of member contributions up to maximum annual amount
        """
        # Tax credit is 50% of member contributions, up to maximum
        eligible_contribution = member_contribution
        tax_credit = min(eligible_contribution * (self.KS_TC_PERCENT / 100), self.KS_TC_ANNUAL)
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
        """
        if real_target <= 0:
            return start_target + vol_sav + working_savings + employer_additions + tax_credit
        
        monthly_rate = real_target / 100 / 12
        monthly_payment = (vol_sav + working_savings + employer_additions) / 12
        
        # Using numpy_financial fv: fv(rate, nper, pmt, pv)
        end_balance = npf.fv(monthly_rate, 12, -monthly_payment, -start_target)
        return end_balance + tax_credit
    
    def get_end_low(self, real_low: float, vol_sav: float, working_savings: float,
                   employer_additions: float, start_low: float, tax_credit: float) -> float:
        """
        Calculate end balance for low scenario using numpy fv function
        Uses monthly compounding as per original logic
        """
        if real_low <= 0:
            return start_low + vol_sav + working_savings + employer_additions + tax_credit
        
        monthly_rate = real_low / 100 / 12
        monthly_payment = (vol_sav + working_savings + employer_additions) / 12
        
        # Using numpy_financial fv: fv(rate, nper, pmt, pv)
        end_balance = npf.fv(monthly_rate, 12, -monthly_payment, -start_low)
        return end_balance + tax_credit
    
    def generate_projection(self, kiwisaver_account: KiwiSaverAccount, 
                          family_member: FamilyMember, risk_profile: RiskProfile,
                          employment_income: float = 0, marginal_tax_rate: float = 30.0,
                          voluntary_savings: float = 0, use_current_balance: bool = True) -> Dict:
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
            
            # Calculate tax credit based on member contribution
            tax_credit = self.calculate_tax_credit(working_savings, marginal_tax_rate)
            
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
        
        return {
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
    
    def calculate_today_value(self, future_value: float, years: int, inflation_rate: float = 2.5) -> float:
        """
        Calculate today's purchasing power value of future amount
        """
        if years <= 0:
            return future_value
        
        return future_value / ((1 + inflation_rate / 100) ** years)
    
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
            chart_data['labels'].append(proj['age'])
            chart_data['target_values'].append(round(proj['end_target'], 0))
            chart_data['low_values'].append(round(proj['end_low'], 0))
            
            # Calculate cumulative own contributions (member + voluntary)
            own_contribution_total += proj['working_savings'] + proj['voluntary_savings']
            chart_data['own_contributions'].append(round(own_contribution_total, 0))
        
        return chart_data