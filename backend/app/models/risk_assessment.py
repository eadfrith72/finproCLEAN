"""
Risk Assessment and Questionnaire Models
Comprehensive risk profiling system for financial advisors
"""
from sqlalchemy import Column, Integer, String, Boolean, Text, Float, ForeignKey, DateTime, JSON, Enum as SQLEnum
from sqlalchemy.orm import relationship
from datetime import datetime
from enum import Enum as PyEnum
from .base import BaseModel


class QuestionTypeEnum(PyEnum):
    """Types of questions that can be asked"""
    MULTIPLE_CHOICE = "multiple_choice"
    SCALE = "scale"  # 1-10 scale
    YES_NO = "yes_no"
    NUMERICAL = "numerical"
    TEXT = "text"


class RiskFactorEnum(PyEnum):
    """Categories of risk factors being assessed"""
    RISK_TOLERANCE = "risk_tolerance"  # Willingness to take risk
    RISK_CAPACITY = "risk_capacity"    # Ability to take risk
    TIME_HORIZON = "time_horizon"      # Investment timeframe
    KNOWLEDGE = "knowledge"            # Financial knowledge/experience
    GOALS = "goals"                    # Financial objectives
    CIRCUMSTANCES = "circumstances"    # Personal/financial situation


class RiskQuestionnaire(BaseModel):
    """Firm-configurable risk assessment questionnaires"""
    __tablename__ = "risk_questionnaires"
    
    # Multi-tenant support
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    
    # Questionnaire Details
    name = Column(String(200), nullable=False)
    description = Column(Text)
    version = Column(String(20), default="1.0")
    
    # Configuration
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    
    # Scoring Configuration
    max_score = Column(Integer, default=100)
    min_score = Column(Integer, default=0)
    
    # Instructions and Help
    instructions = Column(Text)
    completion_message = Column(Text)
    
    # Metadata
    created_by_user_id = Column(Integer, ForeignKey("users.id"))
    updated_by_user_id = Column(Integer, ForeignKey("users.id"))
    
    # Relationships
    firm = relationship("Firm", back_populates="risk_questionnaires")
    questions = relationship("RiskQuestion", back_populates="questionnaire", cascade="all, delete-orphan")
    assessments = relationship("ClientRiskAssessment", back_populates="questionnaire")
    created_by = relationship("User", foreign_keys=[created_by_user_id])
    updated_by = relationship("User", foreign_keys=[updated_by_user_id])
    
    def __str__(self):
        return f"{self.name} v{self.version}"


class RiskQuestion(BaseModel):
    """Individual questions within a risk questionnaire"""
    __tablename__ = "risk_questions"
    
    questionnaire_id = Column(Integer, ForeignKey("risk_questionnaires.id"), nullable=False)
    
    # Question Details
    question_text = Column(Text, nullable=False)
    question_type = Column(SQLEnum(QuestionTypeEnum), nullable=False)
    risk_factor = Column(SQLEnum(RiskFactorEnum), nullable=False)
    
    # Ordering and Grouping
    order_index = Column(Integer, default=0)
    section_name = Column(String(100))  # Optional grouping
    
    # Validation and Constraints
    is_required = Column(Boolean, default=True)
    min_value = Column(Float)  # For numerical/scale questions
    max_value = Column(Float)  # For numerical/scale questions
    
    # Weighting
    weight = Column(Float, default=1.0)  # How much this question contributes to final score
    
    # Help and Context
    help_text = Column(Text)
    context_info = Column(Text)
    
    # Relationships
    questionnaire = relationship("RiskQuestionnaire", back_populates="questions")
    options = relationship("RiskQuestionOption", back_populates="question", cascade="all, delete-orphan")
    responses = relationship("RiskAssessmentResponse", back_populates="question")
    
    def __str__(self):
        return f"Q{self.order_index}: {self.question_text[:50]}..."


class RiskQuestionOption(BaseModel):
    """Answer options for multiple choice questions"""
    __tablename__ = "risk_question_options"
    
    question_id = Column(Integer, ForeignKey("risk_questions.id"), nullable=False)
    
    # Option Details
    option_text = Column(String(500), nullable=False)
    option_value = Column(String(100))  # For storing specific values
    
    # Scoring
    score = Column(Float, default=0.0)  # Points awarded for this option
    
    # Ordering
    order_index = Column(Integer, default=0)
    
    # Relationships
    question = relationship("RiskQuestion", back_populates="options")
    responses = relationship("RiskAssessmentResponse", back_populates="selected_option")
    
    def __str__(self):
        return f"{self.option_text} (Score: {self.score})"


class ClientRiskAssessment(BaseModel):
    """Completed risk assessments for clients"""
    __tablename__ = "client_risk_assessments"
    
    # Client and Firm
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=True, index=True)
    
    # Assessment Details
    questionnaire_id = Column(Integer, ForeignKey("risk_questionnaires.id"), nullable=False)
    conducted_by_user_id = Column(Integer, ForeignKey("users.id"))
    
    # Completion Status
    is_completed = Column(Boolean, default=False)
    completed_at = Column(DateTime)
    
    # Scoring Results
    total_score = Column(Float, default=0.0)
    risk_tolerance_score = Column(Float, default=0.0)
    risk_capacity_score = Column(Float, default=0.0)
    time_horizon_score = Column(Float, default=0.0)
    knowledge_score = Column(Float, default=0.0)
    
    # Results
    calculated_risk_profile = Column(String(50))  # Based on score
    final_risk_profile = Column(String(50))       # After adviser review
    adviser_override = Column(Boolean, default=False)
    override_reason = Column(Text)
    
    # Recommendations
    asset_allocation = Column(JSON)  # Recommended asset allocation
    investment_recommendations = Column(Text)
    
    # Review and Compliance
    review_date = Column(DateTime)
    reviewed_by_user_id = Column(Integer, ForeignKey("users.id"))
    compliance_notes = Column(Text)
    
    # Relationships
    client = relationship("Client", back_populates="risk_assessments")
    family_member = relationship("FamilyMember", back_populates="risk_assessments")
    firm = relationship("Firm")
    questionnaire = relationship("RiskQuestionnaire", back_populates="assessments")
    conducted_by = relationship("User", foreign_keys=[conducted_by_user_id])
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_user_id])
    responses = relationship("RiskAssessmentResponse", back_populates="assessment", cascade="all, delete-orphan")
    
    def calculate_total_score(self):
        """Calculate total weighted score from all responses"""
        total = 0.0
        for response in self.responses:
            if response.selected_option:
                total += response.selected_option.score * response.question.weight
            elif response.numerical_value and response.question.question_type == QuestionTypeEnum.SCALE:
                # For scale questions, normalize score
                total += response.numerical_value * response.question.weight
        self.total_score = total
        return total
    
    def calculate_factor_scores(self):
        """Calculate scores for each risk factor category"""
        factor_scores = {}
        factor_weights = {}
        
        for response in self.responses:
            factor = response.question.risk_factor.value
            if factor not in factor_scores:
                factor_scores[factor] = 0.0
                factor_weights[factor] = 0.0
            
            if response.selected_option:
                factor_scores[factor] += response.selected_option.score * response.question.weight
            elif response.numerical_value and response.question.question_type == QuestionTypeEnum.SCALE:
                factor_scores[factor] += response.numerical_value * response.question.weight
            
            factor_weights[factor] += response.question.weight
        
        # Normalize scores
        for factor in factor_scores:
            if factor_weights[factor] > 0:
                factor_scores[factor] = factor_scores[factor] / factor_weights[factor]
        
        # Update individual factor scores
        self.risk_tolerance_score = factor_scores.get('risk_tolerance', 0.0)
        self.risk_capacity_score = factor_scores.get('risk_capacity', 0.0)
        self.time_horizon_score = factor_scores.get('time_horizon', 0.0)
        self.knowledge_score = factor_scores.get('knowledge', 0.0)
        
        return factor_scores
    
    def __str__(self):
        return f"Risk Assessment for {self.client.full_name} - Score: {self.total_score}"


class RiskAssessmentResponse(BaseModel):
    """Individual responses to risk assessment questions"""
    __tablename__ = "risk_assessment_responses"
    
    assessment_id = Column(Integer, ForeignKey("client_risk_assessments.id"), nullable=False)
    question_id = Column(Integer, ForeignKey("risk_questions.id"), nullable=False)
    selected_option_id = Column(Integer, ForeignKey("risk_question_options.id"))
    
    # Response Values
    numerical_value = Column(Float)  # For scale/numerical questions
    text_value = Column(Text)        # For text questions
    boolean_value = Column(Boolean)   # For yes/no questions
    
    # Metadata
    response_time_seconds = Column(Integer)  # Time taken to answer
    
    # Relationships
    assessment = relationship("ClientRiskAssessment", back_populates="responses")
    question = relationship("RiskQuestion", back_populates="responses")
    selected_option = relationship("RiskQuestionOption", back_populates="responses")
    
    def get_display_value(self):
        """Get human-readable response value"""
        if self.selected_option:
            return self.selected_option.option_text
        elif self.numerical_value is not None:
            return str(self.numerical_value)
        elif self.text_value:
            return self.text_value
        elif self.boolean_value is not None:
            return "Yes" if self.boolean_value else "No"
        return "No response"
    
    def get_score(self):
        """Get the score for this response"""
        if self.selected_option:
            return self.selected_option.score
        elif self.numerical_value is not None and self.question.question_type == QuestionTypeEnum.SCALE:
            return self.numerical_value
        elif self.boolean_value is not None:
            return 1.0 if self.boolean_value else 0.0
        return 0.0
    
    @property
    def display_value(self):
        """Property for API serialization"""
        return self.get_display_value()
    
    @property
    def score(self):
        """Property for API serialization"""
        return self.get_score()


class RiskProfileMapping(BaseModel):
    """Maps risk assessment scores to risk profiles"""
    __tablename__ = "risk_profile_mappings"
    
    # Multi-tenant support
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    questionnaire_id = Column(Integer, ForeignKey("risk_questionnaires.id"), nullable=False)
    
    # Risk Profile
    risk_profile_name = Column(String(100), nullable=False)
    risk_profile_enum = Column(String(50))  # Maps to RiskProfileEnum
    
    # Score Ranges
    min_score = Column(Float, nullable=False)
    max_score = Column(Float, nullable=False)
    
    # Additional Criteria
    min_time_horizon_years = Column(Integer)
    min_risk_capacity_score = Column(Float)
    
    # Asset Allocation Recommendation
    conservative_allocation = Column(Float, default=0.0)
    balanced_allocation = Column(Float, default=0.0)
    growth_allocation = Column(Float, default=0.0)
    
    # Description and Recommendations
    description = Column(Text)
    investment_recommendations = Column(Text)
    
    # Relationships
    firm = relationship("Firm")
    questionnaire = relationship("RiskQuestionnaire")
    
    def __str__(self):
        return f"{self.risk_profile_name} ({self.min_score}-{self.max_score})"