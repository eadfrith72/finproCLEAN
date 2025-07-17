"""
Mortgage Calculator Service
Handles mortgage repayment calculations for current vs advised scenarios
"""
import numpy as np
import numpy_financial as npf
from typing import Dict, Optional
from app.models.financial import FrequencyEnum


class MortgageCalculator:
    """Calculate mortgage repayments and comparisons"""
    
    def __init__(self):
        self.frequency_multipliers = {
            FrequencyEnum.WEEKLY: 52,
            FrequencyEnum.FORTNIGHTLY: 26,
            FrequencyEnum.MONTHLY: 12,
            FrequencyEnum.QUARTERLY: 4,
            FrequencyEnum.ANNUALLY: 1
        }
    
    def calculate_mortgage(
        self,
        principal: float,
        interest_rate: float,
        years: int,
        payment_frequency: FrequencyEnum = FrequencyEnum.MONTHLY,
        extra_payment: float = 0,
        offset_balance: float = 0
    ) -> Dict:
        """
        Calculate mortgage repayment details
        
        Args:
            principal: Loan amount
            interest_rate: Annual interest rate (as percentage, e.g., 5.5 for 5.5%)
            years: Loan term in years
            payment_frequency: Payment frequency (weekly, fortnightly, monthly, etc.)
            extra_payment: Additional payment amount per period
            offset_balance: Offset account balance (reduces interest calculation)
            
        Returns:
            Dict containing payment details and loan metrics
        """
        if principal <= 0 or years <= 0:
            return {
                "regular_payment": 0,
                "total_payment_with_extra": 0,
                "total_interest": 0,
                "total_paid": 0,
                "years_to_payoff": 0,
                "months_saved": 0,
                "payments_per_year": 0
            }
        
        # Get number of payments per year
        payments_per_year = self.frequency_multipliers[payment_frequency]
        
        # Calculate period interest rate
        period_rate = (interest_rate / 100) / payments_per_year
        
        # Total number of payments
        total_payments = years * payments_per_year
        
        # Calculate effective principal (accounting for offset)
        effective_principal = max(0, principal - offset_balance)
        
        # Calculate regular payment using numpy financial
        if period_rate > 0:
            regular_payment = npf.pmt(period_rate, total_payments, -effective_principal)
        else:
            # If interest rate is 0, simple division
            regular_payment = effective_principal / total_payments
        
        # Calculate with extra payments
        total_payment = regular_payment + extra_payment
        
        # Calculate time to payoff with extra payments
        if extra_payment > 0 and period_rate > 0:
            # Calculate number of payments needed with extra payment
            payments_needed = npf.nper(period_rate, -total_payment, effective_principal)
            years_to_payoff = payments_needed / payments_per_year
        else:
            payments_needed = total_payments
            years_to_payoff = years
        
        # Calculate total interest
        if extra_payment > 0:
            total_paid = total_payment * payments_needed
        else:
            total_paid = regular_payment * total_payments
        
        total_interest = total_paid - effective_principal
        
        # Calculate time saved
        months_saved = (years - years_to_payoff) * 12
        
        return {
            "regular_payment": round(regular_payment, 2),
            "total_payment_with_extra": round(total_payment, 2),
            "total_interest": round(total_interest, 2),
            "total_paid": round(total_paid, 2),
            "years_to_payoff": round(years_to_payoff, 1),
            "months_saved": round(months_saved, 0),
            "payments_per_year": payments_per_year,
            "effective_principal": effective_principal,
            "offset_benefit": principal - effective_principal
        }
    
    def calculate_payment_breakdown(
        self,
        principal: float,
        interest_rate: float,
        years: int,
        payment_frequency: FrequencyEnum = FrequencyEnum.MONTHLY
    ) -> Dict:
        """
        Calculate year-by-year payment breakdown showing principal vs interest
        """
        if principal <= 0 or years <= 0:
            return {"yearly_breakdown": []}
        
        payments_per_year = self.frequency_multipliers[payment_frequency]
        period_rate = (interest_rate / 100) / payments_per_year
        total_payments = years * payments_per_year
        
        # Calculate regular payment
        if period_rate > 0:
            payment = npf.pmt(period_rate, total_payments, -principal)
        else:
            payment = principal / total_payments
        
        # Track year by year
        balance = principal
        yearly_breakdown = []
        
        for year in range(1, years + 1):
            year_interest = 0
            year_principal = 0
            
            for period in range(payments_per_year):
                if balance <= 0:
                    break
                    
                # Calculate interest for this period
                period_interest = balance * period_rate
                
                # Calculate principal payment
                period_principal = payment - period_interest
                
                # Ensure we don't pay more than remaining balance
                if period_principal > balance:
                    period_principal = balance
                
                year_interest += period_interest
                year_principal += period_principal
                balance -= period_principal
            
            yearly_breakdown.append({
                "year": year,
                "principal_paid": round(year_principal, 2),
                "interest_paid": round(year_interest, 2),
                "total_paid": round(year_principal + year_interest, 2),
                "remaining_balance": round(max(0, balance), 2)
            })
            
            if balance <= 0:
                break
        
        return {"yearly_breakdown": yearly_breakdown}