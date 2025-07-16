"""
Risk Assessment Service
Provides risk profiling and scoring functionality
"""
from typing import List, Dict, Optional, Tuple
from sqlalchemy.orm import Session
from app.models import (
    Firm, RiskProfile, RiskQuestionnaire, ClientRiskAssessment,
    RiskProfileMapping, RiskProfileEnum
)
import json


class RiskAssessmentEngine:
    """Main engine for risk assessment calculations and profiling"""
    
    def __init__(self, db: Session):
        self.db = db
    
    def calculate_assessment_score(self, assessment: ClientRiskAssessment) -> Dict[str, float]:
        """Calculate comprehensive risk assessment scores"""
        
        scores = {
            'total_score': 0.0,
            'risk_tolerance': 0.0,
            'risk_capacity': 0.0,
            'time_horizon': 0.0,
            'knowledge': 0.0,
            'goals': 0.0,
            'circumstances': 0.0
        }
        
        factor_weights = {
            'risk_tolerance': 0.0,
            'risk_capacity': 0.0, 
            'time_horizon': 0.0,
            'knowledge': 0.0,
            'goals': 0.0,
            'circumstances': 0.0
        }
        
        # Calculate weighted scores by risk factor
        for response in assessment.responses:
            if not response.question:
                continue
                
            question = response.question
            factor = question.risk_factor.value
            weight = question.weight
            
            # Get response score
            response_score = 0.0
            if response.selected_option:
                response_score = response.selected_option.score
            elif response.numerical_value is not None:
                # Scale numerical values to 0-10 range
                if question.min_value is not None and question.max_value is not None:
                    # Map numerical value to 0-10 scale
                    min_val = question.min_value
                    max_val = question.max_value
                    value = max(min_val, min(max_val, response.numerical_value))  # Clamp to range
                    response_score = ((value - min_val) / (max_val - min_val)) * 10.0
                else:
                    # If no range specified, use raw value (assume already 0-10)
                    response_score = response.numerical_value
            elif response.boolean_value is not None:
                response_score = 10.0 if response.boolean_value else 0.0
            
            # Add to factor totals
            if factor in scores:
                scores[factor] += response_score * weight
                factor_weights[factor] += weight
        
        # Normalize factor scores
        for factor in scores:
            if factor != 'total_score' and factor_weights[factor] > 0:
                scores[factor] = scores[factor] / factor_weights[factor]
        
        # Calculate total score (weighted average of all factors)
        total_weight = sum(factor_weights.values())
        if total_weight > 0:
            scores['total_score'] = sum(
                scores[factor] * factor_weights[factor] 
                for factor in factor_weights
            ) / total_weight
        
        return scores
    
    def determine_risk_profile(self, assessment: ClientRiskAssessment, scores: Dict[str, float]) -> Tuple[str, str]:
        """Determine risk profile based on assessment scores and firm mappings"""
        
        # Look for firm-specific mappings first
        mappings = self.db.query(RiskProfileMapping).filter(
            RiskProfileMapping.firm_id == assessment.firm_id,
            RiskProfileMapping.questionnaire_id == assessment.questionnaire_id,
            RiskProfileMapping.min_score <= scores['total_score'],
            RiskProfileMapping.max_score >= scores['total_score']
        ).order_by(RiskProfileMapping.min_score).all()
        
        if mappings:
            mapping = mappings[0]
            # Check capacity vs tolerance constraints if specified
            if mapping.min_risk_capacity_score and scores['risk_capacity'] < mapping.min_risk_capacity_score:
                # Capacity too low, fallback to conservative approach
                return self._get_capacity_constrained_profile(scores['risk_capacity'])
            return mapping.risk_profile_name, mapping.risk_profile_enum or "balanced"
        
        # Fall back to modern capacity vs tolerance approach
        return self._get_modern_risk_profile(scores)
    
    def _get_modern_risk_profile(self, scores: Dict[str, float]) -> Tuple[str, str]:
        """Modern risk profile determination using capacity vs tolerance matrix"""
        tolerance = scores.get('risk_tolerance', 0)
        capacity = scores.get('risk_capacity', 0)
        
        # Capacity always constrains - you can't take more risk than you can afford
        effective_risk_level = min(tolerance, capacity)
        
        # Use the effective risk level to determine profile
        if effective_risk_level >= 8.0:
            return "Aggressive Growth", RiskProfileEnum.AGGRESSIVE_GROWTH.value
        elif effective_risk_level >= 6.5:
            return "Growth", RiskProfileEnum.GROWTH.value
        elif effective_risk_level >= 5.0:
            return "Moderate Growth", RiskProfileEnum.MODERATE_GROWTH.value
        elif effective_risk_level >= 3.5:
            return "Balanced", RiskProfileEnum.BALANCED.value
        elif effective_risk_level >= 2.0:
            return "Moderate Conservative", RiskProfileEnum.MODERATE_CONSERVATIVE.value
        else:
            return "Conservative", RiskProfileEnum.CONSERVATIVE.value
    
    def _get_capacity_constrained_profile(self, capacity_score: float) -> Tuple[str, str]:
        """Get conservative profile when capacity is the limiting factor"""
        if capacity_score >= 5.0:
            return "Balanced", RiskProfileEnum.BALANCED.value
        elif capacity_score >= 3.0:
            return "Moderate Conservative", RiskProfileEnum.MODERATE_CONSERVATIVE.value
        else:
            return "Conservative", RiskProfileEnum.CONSERVATIVE.value
    
    def _get_default_risk_profile(self, total_score: float) -> Tuple[str, str]:
        """Get default risk profile based on total score (legacy fallback)"""
        if total_score >= 85:
            return "Aggressive Growth", RiskProfileEnum.AGGRESSIVE_GROWTH.value
        elif total_score >= 70:
            return "Growth", RiskProfileEnum.GROWTH.value
        elif total_score >= 55:
            return "Moderate Growth", RiskProfileEnum.MODERATE_GROWTH.value
        elif total_score >= 40:
            return "Balanced", RiskProfileEnum.BALANCED.value
        elif total_score >= 25:
            return "Moderate Conservative", RiskProfileEnum.MODERATE_CONSERVATIVE.value
        else:
            return "Conservative", RiskProfileEnum.CONSERVATIVE.value
    
    def get_asset_allocation(self, risk_profile_enum: str) -> Dict[str, float]:
        """Get recommended asset allocation for risk profile"""
        
        allocations = {
            RiskProfileEnum.CONSERVATIVE.value: {
                "cash": 20.0,
                "bonds": 60.0,
                "property": 10.0,
                "equities": 10.0
            },
            RiskProfileEnum.MODERATE_CONSERVATIVE.value: {
                "cash": 15.0,
                "bonds": 50.0,
                "property": 15.0,
                "equities": 20.0
            },
            RiskProfileEnum.BALANCED.value: {
                "cash": 10.0,
                "bonds": 40.0,
                "property": 20.0,
                "equities": 30.0
            },
            RiskProfileEnum.MODERATE_GROWTH.value: {
                "cash": 5.0,
                "bonds": 30.0,
                "property": 25.0,
                "equities": 40.0
            },
            RiskProfileEnum.GROWTH.value: {
                "cash": 5.0,
                "bonds": 20.0,
                "property": 25.0,
                "equities": 50.0
            },
            RiskProfileEnum.AGGRESSIVE_GROWTH.value: {
                "cash": 0.0,
                "bonds": 10.0,
                "property": 20.0,
                "equities": 70.0
            }
        }
        
        return allocations.get(risk_profile_enum, allocations[RiskProfileEnum.BALANCED.value])
    
    def validate_assessment_completeness(self, assessment: ClientRiskAssessment) -> Dict[str, any]:
        """Validate if assessment is complete and ready for scoring"""
        
        questionnaire = assessment.questionnaire
        required_questions = [q for q in questionnaire.questions if q.is_required]
        answered_question_ids = set(r.question_id for r in assessment.responses if r.get_score() > 0)
        
        missing_questions = [
            q for q in required_questions 
            if q.id not in answered_question_ids
        ]
        
        completeness_score = len(answered_question_ids) / len(required_questions) if required_questions else 1.0
        
        return {
            "is_complete": len(missing_questions) == 0,
            "completeness_percentage": completeness_score * 100,
            "missing_questions": [
                {
                    "id": q.id,
                    "question_text": q.question_text,
                    "risk_factor": q.risk_factor.value
                }
                for q in missing_questions
            ],
            "total_questions": len(required_questions),
            "answered_questions": len(answered_question_ids)
        }


class RiskProfileService:
    """Service for managing risk profiles"""
    
    def __init__(self, db: Session):
        self.db = db
    
    def create_default_risk_profiles(self, firm_id: int, created_by_user_id: int) -> List[RiskProfile]:
        """Create default risk profiles for a new firm"""
        
        default_profiles = [
            {
                "name": "Conservative",
                "description": "Low risk, capital preservation focused portfolio",
                "risk_profile_enum": RiskProfileEnum.CONSERVATIVE.value,
                "low_returns": 2.5,
                "target_returns": 4.0,
                "high_returns": 5.5,
                "volatility_rating": 2,
                "max_drawdown": 5.0,
                "min_score": 0.0,
                "max_score": 24.9,
                "asset_allocation": {
                    "cash": 20.0,
                    "bonds": 60.0,
                    "property": 10.0,
                    "equities": 10.0
                },
                "suitable_for_retirement": True,
                "suitable_for_pre_retirement": False,
                "color_code": "#ef4444"
            },
            {
                "name": "Moderate Conservative",
                "description": "Low to moderate risk with some growth potential",
                "risk_profile_enum": RiskProfileEnum.MODERATE_CONSERVATIVE.value,
                "low_returns": 3.5,
                "target_returns": 5.0,
                "high_returns": 6.5,
                "volatility_rating": 3,
                "max_drawdown": 8.0,
                "min_score": 25.0,
                "max_score": 39.9,
                "asset_allocation": {
                    "cash": 15.0,
                    "bonds": 50.0,
                    "property": 15.0,
                    "equities": 20.0
                },
                "suitable_for_retirement": True,
                "suitable_for_pre_retirement": True,
                "color_code": "#f97316"
            },
            {
                "name": "Balanced",
                "description": "Balanced approach between growth and capital preservation",
                "risk_profile_enum": RiskProfileEnum.BALANCED.value,
                "low_returns": 4.5,
                "target_returns": 6.0,
                "high_returns": 7.5,
                "volatility_rating": 5,
                "max_drawdown": 12.0,
                "min_score": 40.0,
                "max_score": 54.9,
                "asset_allocation": {
                    "cash": 10.0,
                    "bonds": 40.0,
                    "property": 20.0,
                    "equities": 30.0
                },
                "suitable_for_retirement": True,
                "suitable_for_pre_retirement": True,
                "color_code": "#eab308",
                "is_default": True
            },
            {
                "name": "Moderate Growth",
                "description": "Growth focused with moderate risk tolerance",
                "risk_profile_enum": RiskProfileEnum.MODERATE_GROWTH.value,
                "low_returns": 5.5,
                "target_returns": 7.0,
                "high_returns": 8.5,
                "volatility_rating": 6,
                "max_drawdown": 15.0,
                "min_score": 55.0,
                "max_score": 69.9,
                "asset_allocation": {
                    "cash": 5.0,
                    "bonds": 30.0,
                    "property": 25.0,
                    "equities": 40.0
                },
                "suitable_for_retirement": False,
                "suitable_for_pre_retirement": True,
                "color_code": "#84cc16"
            },
            {
                "name": "Growth",
                "description": "High growth potential with higher volatility",
                "risk_profile_enum": RiskProfileEnum.GROWTH.value,
                "low_returns": 6.5,
                "target_returns": 8.0,
                "high_returns": 9.5,
                "volatility_rating": 7,
                "max_drawdown": 20.0,
                "min_score": 70.0,
                "max_score": 84.9,
                "asset_allocation": {
                    "cash": 5.0,
                    "bonds": 20.0,
                    "property": 25.0,
                    "equities": 50.0
                },
                "suitable_for_retirement": False,
                "suitable_for_pre_retirement": True,
                "color_code": "#22c55e"
            },
            {
                "name": "Aggressive Growth",
                "description": "Maximum growth potential for long-term investors",
                "risk_profile_enum": RiskProfileEnum.AGGRESSIVE_GROWTH.value,
                "low_returns": 7.5,
                "target_returns": 9.0,
                "high_returns": 11.0,
                "volatility_rating": 9,
                "max_drawdown": 30.0,
                "min_score": 85.0,
                "max_score": 100.0,
                "asset_allocation": {
                    "cash": 0.0,
                    "bonds": 10.0,
                    "property": 20.0,
                    "equities": 70.0
                },
                "suitable_for_retirement": False,
                "suitable_for_pre_retirement": True,
                "color_code": "#06b6d4"
            }
        ]
        
        created_profiles = []
        
        for profile_data in default_profiles:
            profile = RiskProfile(
                firm_id=firm_id,
                name=profile_data["name"],
                description=profile_data["description"],
                risk_profile_enum=profile_data["risk_profile_enum"],
                low_returns=profile_data["low_returns"],
                target_returns=profile_data["target_returns"],
                high_returns=profile_data["high_returns"],
                volatility_rating=profile_data["volatility_rating"],
                max_drawdown=profile_data["max_drawdown"],
                min_score=profile_data["min_score"],
                max_score=profile_data["max_score"],
                asset_allocation=profile_data["asset_allocation"],
                suitable_for_retirement=profile_data["suitable_for_retirement"],
                suitable_for_pre_retirement=profile_data["suitable_for_pre_retirement"],
                color_code=profile_data["color_code"],
                is_default=profile_data.get("is_default", False),
                is_active=True,
                created_by_user_id=created_by_user_id
            )
            
            self.db.add(profile)
            created_profiles.append(profile)
        
        self.db.commit()
        return created_profiles
    
    def get_firm_risk_profiles(self, firm_id: int, include_inactive: bool = False) -> List[RiskProfile]:
        """Get all risk profiles for a firm"""
        query = self.db.query(RiskProfile).filter(RiskProfile.firm_id == firm_id)
        
        if not include_inactive:
            query = query.filter(RiskProfile.is_active == True)
        
        return query.order_by(RiskProfile.min_score).all()
    
    def get_profile_for_score(self, firm_id: int, score: float) -> Optional[RiskProfile]:
        """Get appropriate risk profile for a given score"""
        profile = self.db.query(RiskProfile).filter(
            RiskProfile.firm_id == firm_id,
            RiskProfile.is_active == True,
            RiskProfile.min_score <= score,
            RiskProfile.max_score >= score
        ).first()
        
        return profile
    
    def update_profile_mappings(self, firm_id: int, questionnaire_id: int, mappings: List[Dict]) -> List[RiskProfileMapping]:
        """Update risk profile mappings for a questionnaire"""
        
        # Remove existing mappings
        self.db.query(RiskProfileMapping).filter(
            RiskProfileMapping.firm_id == firm_id,
            RiskProfileMapping.questionnaire_id == questionnaire_id
        ).delete()
        
        # Create new mappings
        new_mappings = []
        for mapping_data in mappings:
            mapping = RiskProfileMapping(
                firm_id=firm_id,
                questionnaire_id=questionnaire_id,
                risk_profile_name=mapping_data["risk_profile_name"],
                risk_profile_enum=mapping_data.get("risk_profile_enum"),
                min_score=mapping_data["min_score"],
                max_score=mapping_data["max_score"],
                min_time_horizon_years=mapping_data.get("min_time_horizon_years"),
                min_risk_capacity_score=mapping_data.get("min_risk_capacity_score"),
                conservative_allocation=mapping_data.get("conservative_allocation", 0.0),
                balanced_allocation=mapping_data.get("balanced_allocation", 0.0),
                growth_allocation=mapping_data.get("growth_allocation", 0.0),
                description=mapping_data.get("description"),
                investment_recommendations=mapping_data.get("investment_recommendations")
            )
            
            self.db.add(mapping)
            new_mappings.append(mapping)
        
        self.db.commit()
        return new_mappings


class RiskCalculationService:
    """Service for risk-based financial calculations"""
    
    def __init__(self, db: Session):
        self.db = db
        self.risk_engine = RiskAssessmentEngine(db)
    
    def get_return_rate_for_profile(self, risk_profile_enum: str, scenario: str = "target") -> float:
        """Get return rate for a risk profile and scenario"""
        
        return_rates = {
            RiskProfileEnum.CONSERVATIVE.value: {"low": 2.5, "target": 4.0, "high": 5.5},
            RiskProfileEnum.MODERATE_CONSERVATIVE.value: {"low": 3.5, "target": 5.0, "high": 6.5},
            RiskProfileEnum.BALANCED.value: {"low": 4.5, "target": 6.0, "high": 7.5},
            RiskProfileEnum.MODERATE_GROWTH.value: {"low": 5.5, "target": 7.0, "high": 8.5},
            RiskProfileEnum.GROWTH.value: {"low": 6.5, "target": 8.0, "high": 9.5},
            RiskProfileEnum.AGGRESSIVE_GROWTH.value: {"low": 7.5, "target": 9.0, "high": 11.0}
        }
        
        profile_rates = return_rates.get(risk_profile_enum, return_rates[RiskProfileEnum.BALANCED.value])
        return profile_rates.get(scenario, profile_rates["target"])
    
    def calculate_risk_adjusted_projection(self, 
                                         initial_amount: float,
                                         annual_contribution: float,
                                         years: int,
                                         risk_profile_enum: str) -> Dict[str, float]:
        """Calculate risk-adjusted investment projections"""
        
        scenarios = ["low", "target", "high"]
        projections = {}
        
        for scenario in scenarios:
            annual_return = self.get_return_rate_for_profile(risk_profile_enum, scenario) / 100
            
            # Calculate future value with annual contributions
            future_value = initial_amount * (1 + annual_return) ** years
            
            if annual_contribution > 0:
                # Future value of annuity
                annuity_fv = annual_contribution * (((1 + annual_return) ** years - 1) / annual_return)
                future_value += annuity_fv
            
            projections[f"{scenario}_projection"] = round(future_value, 2)
        
        return projections
    
    def get_lifecycle_risk_profile(self, 
                                 current_age: int, 
                                 retirement_age: int,
                                 current_profile: str,
                                 firm_id: int) -> str:
        """Get appropriate risk profile based on lifecycle stage"""
        
        years_to_retirement = retirement_age - current_age
        
        # Get firm's risk profiles
        risk_service = RiskProfileService(self.db)
        profiles = risk_service.get_firm_risk_profiles(firm_id)
        
        if years_to_retirement <= 5:
            # Near retirement - should be conservative
            conservative_profiles = [p for p in profiles if p.suitable_for_retirement]
            if conservative_profiles:
                return conservative_profiles[0].risk_profile_enum
        elif years_to_retirement <= 10:
            # Approaching retirement - moderate risk
            moderate_profiles = [p for p in profiles if "moderate" in p.name.lower()]
            if moderate_profiles:
                return moderate_profiles[0].risk_profile_enum
        
        # Long time horizon - can maintain growth profile
        return current_profile