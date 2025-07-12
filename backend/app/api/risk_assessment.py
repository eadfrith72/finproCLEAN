"""
Risk Assessment API endpoints
Comprehensive risk profiling and questionnaire management
"""
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import json

from app.core.database import get_db
from app.core.auth import get_current_user, get_current_firm_admin, AuthorizationError
from app.models import (
    User, Firm, Client, AuditLog,
    RiskQuestionnaire, RiskQuestion, RiskQuestionOption,
    ClientRiskAssessment, RiskAssessmentResponse, RiskProfileMapping,
    RiskProfile, QuestionTypeEnum, RiskFactorEnum, RiskProfileEnum
)
from app.services.risk_service import RiskAssessmentEngine, RiskProfileService, RiskCalculationService
from pydantic import BaseModel, validator
from enum import Enum

router = APIRouter()


# =====================================
# REQUEST/RESPONSE SCHEMAS
# =====================================

class QuestionOptionRequest(BaseModel):
    """Request schema for question options"""
    option_text: str
    option_value: Optional[str] = None
    score: float = 0.0
    order_index: int = 0


class QuestionRequest(BaseModel):
    """Request schema for questions"""
    question_text: str
    question_type: QuestionTypeEnum
    risk_factor: RiskFactorEnum
    order_index: int = 0
    section_name: Optional[str] = None
    is_required: bool = True
    weight: float = 1.0
    help_text: Optional[str] = None
    min_value: Optional[float] = None
    max_value: Optional[float] = None
    options: List[QuestionOptionRequest] = []


class QuestionnaireRequest(BaseModel):
    """Request schema for questionnaires"""
    name: str
    description: Optional[str] = None
    version: str = "1.0"
    is_active: bool = True
    is_default: bool = False
    max_score: int = 100
    min_score: int = 0
    instructions: Optional[str] = None
    completion_message: Optional[str] = None
    questions: List[QuestionRequest] = []


class AssessmentResponseRequest(BaseModel):
    """Request schema for assessment responses"""
    question_id: int
    selected_option_id: Optional[int] = None
    numerical_value: Optional[float] = None
    text_value: Optional[str] = None
    boolean_value: Optional[bool] = None
    response_time_seconds: Optional[int] = None


class AssessmentRequest(BaseModel):
    """Request schema for risk assessments"""
    client_id: int
    questionnaire_id: int
    responses: List[AssessmentResponseRequest] = []


class RiskProfileMappingRequest(BaseModel):
    """Request schema for risk profile mappings"""
    questionnaire_id: int
    risk_profile_name: str
    risk_profile_enum: Optional[str] = None
    min_score: float
    max_score: float
    min_time_horizon_years: Optional[int] = None
    min_risk_capacity_score: Optional[float] = None
    conservative_allocation: float = 0.0
    balanced_allocation: float = 0.0
    growth_allocation: float = 0.0
    description: Optional[str] = None
    investment_recommendations: Optional[str] = None


# =====================================
# RESPONSE SCHEMAS
# =====================================

class QuestionOptionResponse(BaseModel):
    """Response schema for question options"""
    id: int
    option_text: str
    option_value: Optional[str]
    score: float
    order_index: int
    
    class Config:
        from_attributes = True


class QuestionResponse(BaseModel):
    """Response schema for questions"""
    id: int
    question_text: str
    question_type: QuestionTypeEnum
    risk_factor: RiskFactorEnum
    order_index: int
    section_name: Optional[str]
    is_required: bool
    weight: float
    help_text: Optional[str]
    min_value: Optional[float]
    max_value: Optional[float]
    options: List[QuestionOptionResponse] = []
    
    class Config:
        from_attributes = True


class QuestionnaireResponse(BaseModel):
    """Response schema for questionnaires"""
    id: int
    name: str
    description: Optional[str]
    version: str
    is_active: bool
    is_default: bool
    max_score: int
    min_score: int
    instructions: Optional[str]
    completion_message: Optional[str]
    created_at: datetime
    updated_at: datetime
    questions: List[QuestionResponse] = []
    
    class Config:
        from_attributes = True


class AssessmentResponseResponse(BaseModel):
    """Response schema for assessment responses"""
    id: int
    question_id: int
    selected_option_id: Optional[int]
    numerical_value: Optional[float]
    text_value: Optional[str]
    boolean_value: Optional[bool]
    response_time_seconds: Optional[int]
    display_value: str
    score: float
    
    class Config:
        from_attributes = True


class AssessmentResponse(BaseModel):
    """Response schema for risk assessments"""
    id: int
    client_id: int
    questionnaire_id: int
    conducted_by_user_id: Optional[int]
    is_completed: bool
    completed_at: Optional[datetime]
    total_score: float
    risk_tolerance_score: float
    risk_capacity_score: float
    time_horizon_score: float
    knowledge_score: float
    calculated_risk_profile: Optional[str]
    final_risk_profile: Optional[str]
    adviser_override: bool
    override_reason: Optional[str]
    asset_allocation: Optional[Dict[str, Any]]
    investment_recommendations: Optional[str]
    created_at: datetime
    responses: List[AssessmentResponseResponse] = []
    
    class Config:
        from_attributes = True


# =====================================
# QUESTIONNAIRE ENDPOINTS
# =====================================

@router.post("/questionnaires", response_model=QuestionnaireResponse)
def create_questionnaire(
    request: Request,
    questionnaire_data: QuestionnaireRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Create a new risk questionnaire"""
    try:
        # Create questionnaire
        questionnaire = RiskQuestionnaire(
            firm_id=current_user.firm_id,
            name=questionnaire_data.name,
            description=questionnaire_data.description,
            version=questionnaire_data.version,
            is_active=questionnaire_data.is_active,
            is_default=questionnaire_data.is_default,
            max_score=questionnaire_data.max_score,
            min_score=questionnaire_data.min_score,
            instructions=questionnaire_data.instructions,
            completion_message=questionnaire_data.completion_message,
            created_by_user_id=current_user.id,
            updated_by_user_id=current_user.id
        )
        
        db.add(questionnaire)
        db.flush()  # Get the ID
        
        # Create questions
        for question_data in questionnaire_data.questions:
            question = RiskQuestion(
                questionnaire_id=questionnaire.id,
                question_text=question_data.question_text,
                question_type=question_data.question_type,
                risk_factor=question_data.risk_factor,
                order_index=question_data.order_index,
                section_name=question_data.section_name,
                is_required=question_data.is_required,
                weight=question_data.weight,
                help_text=question_data.help_text,
                min_value=question_data.min_value,
                max_value=question_data.max_value
            )
            
            db.add(question)
            db.flush()  # Get the ID
            
            # Create options
            for option_data in question_data.options:
                option = RiskQuestionOption(
                    question_id=question.id,
                    option_text=option_data.option_text,
                    option_value=option_data.option_value,
                    score=option_data.score,
                    order_index=option_data.order_index
                )
                db.add(option)
        
        db.commit()
        db.refresh(questionnaire)
        
        # Log the creation
        audit_log = AuditLog.log_action(
            user=current_user,
            action="create",
            resource_type="risk_questionnaire",
            resource_id=questionnaire.id,
            description=f"Created risk questionnaire: {questionnaire.name}",
            severity="info",
            category="admin"
        )
        audit_log.ip_address = request.client.host if request.client else None
        audit_log.user_agent = request.headers.get("user-agent", "")
        db.add(audit_log)
        db.commit()
        
        return questionnaire
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create questionnaire: {str(e)}"
        )


@router.get("/questionnaires", response_model=List[QuestionnaireResponse])
def list_questionnaires(
    skip: int = 0,
    limit: int = 100,
    include_questions: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List firm's risk questionnaires"""
    query = db.query(RiskQuestionnaire).filter(
        RiskQuestionnaire.firm_id == current_user.firm_id
    )
    
    query = query.order_by(RiskQuestionnaire.created_at.desc())
    questionnaires = query.offset(skip).limit(limit).all()
    
    return questionnaires


@router.get("/questionnaires/{questionnaire_id}", response_model=QuestionnaireResponse)
def get_questionnaire(
    questionnaire_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get specific questionnaire with questions"""
    questionnaire = db.query(RiskQuestionnaire).filter(
        RiskQuestionnaire.id == questionnaire_id,
        RiskQuestionnaire.firm_id == current_user.firm_id
    ).first()
    
    if not questionnaire:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Questionnaire not found"
        )
    
    return questionnaire


@router.put("/questionnaires/{questionnaire_id}", response_model=QuestionnaireResponse)
def update_questionnaire(
    questionnaire_id: int,
    request: Request,
    questionnaire_data: QuestionnaireRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update questionnaire"""
    questionnaire = db.query(RiskQuestionnaire).filter(
        RiskQuestionnaire.id == questionnaire_id,
        RiskQuestionnaire.firm_id == current_user.firm_id
    ).first()
    
    if not questionnaire:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Questionnaire not found"
        )
    
    # Update questionnaire fields
    questionnaire.name = questionnaire_data.name
    questionnaire.description = questionnaire_data.description
    questionnaire.version = questionnaire_data.version
    questionnaire.is_active = questionnaire_data.is_active
    questionnaire.is_default = questionnaire_data.is_default
    questionnaire.max_score = questionnaire_data.max_score
    questionnaire.min_score = questionnaire_data.min_score
    questionnaire.instructions = questionnaire_data.instructions
    questionnaire.completion_message = questionnaire_data.completion_message
    questionnaire.updated_by_user_id = current_user.id
    
    db.commit()
    db.refresh(questionnaire)
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="risk_questionnaire",
        resource_id=questionnaire.id,
        description=f"Updated risk questionnaire: {questionnaire.name}",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return questionnaire


# =====================================
# ASSESSMENT ENDPOINTS
# =====================================

@router.post("/assessments", response_model=AssessmentResponse)
def create_assessment(
    request: Request,
    assessment_data: AssessmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new risk assessment for a client"""
    
    # Verify client access
    client = db.query(Client).filter(
        Client.id == assessment_data.client_id,
        Client.firm_id == current_user.firm_id
    ).first()
    
    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )
    
    # Verify questionnaire
    questionnaire = db.query(RiskQuestionnaire).filter(
        RiskQuestionnaire.id == assessment_data.questionnaire_id,
        RiskQuestionnaire.firm_id == current_user.firm_id
    ).first()
    
    if not questionnaire:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Questionnaire not found"
        )
    
    try:
        # Create assessment
        assessment = ClientRiskAssessment(
            client_id=assessment_data.client_id,
            firm_id=current_user.firm_id,
            questionnaire_id=assessment_data.questionnaire_id,
            conducted_by_user_id=current_user.id,
            is_completed=False
        )
        
        db.add(assessment)
        db.flush()  # Get the ID
        
        # Add responses
        for response_data in assessment_data.responses:
            response = RiskAssessmentResponse(
                assessment_id=assessment.id,
                question_id=response_data.question_id,
                selected_option_id=response_data.selected_option_id,
                numerical_value=response_data.numerical_value,
                text_value=response_data.text_value,
                boolean_value=response_data.boolean_value,
                response_time_seconds=response_data.response_time_seconds
            )
            db.add(response)
        
        db.commit()
        db.refresh(assessment)
        
        # Calculate scores using the risk engine
        risk_engine = RiskAssessmentEngine(db)
        scores = risk_engine.calculate_assessment_score(assessment)
        
        assessment.total_score = scores['total_score']
        assessment.risk_tolerance_score = scores['risk_tolerance']
        assessment.risk_capacity_score = scores['risk_capacity']
        assessment.time_horizon_score = scores['time_horizon']
        assessment.knowledge_score = scores['knowledge']
        
        # Determine risk profile
        profile_name, profile_enum = risk_engine.determine_risk_profile(assessment, scores)
        assessment.calculated_risk_profile = profile_name
        assessment.final_risk_profile = profile_name
        
        # Get asset allocation recommendation
        asset_allocation = risk_engine.get_asset_allocation(profile_enum)
        assessment.asset_allocation = asset_allocation
        
        # Mark as completed if all required questions answered
        if len(assessment_data.responses) > 0:
            assessment.is_completed = True
            assessment.completed_at = datetime.utcnow()
        
        db.commit()
        
        # Log the assessment
        audit_log = AuditLog.log_action(
            user=current_user,
            action="create",
            resource_type="risk_assessment",
            resource_id=assessment.id,
            description=f"Conducted risk assessment for {client.full_name}",
            severity="info",
            category="compliance"
        )
        audit_log.ip_address = request.client.host if request.client else None
        audit_log.user_agent = request.headers.get("user-agent", "")
        db.add(audit_log)
        db.commit()
        
        return assessment
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create assessment: {str(e)}"
        )


@router.get("/assessments", response_model=List[AssessmentResponse])
def list_assessments(
    client_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List risk assessments"""
    query = db.query(ClientRiskAssessment).filter(
        ClientRiskAssessment.firm_id == current_user.firm_id
    )
    
    if client_id:
        query = query.filter(ClientRiskAssessment.client_id == client_id)
    
    query = query.order_by(ClientRiskAssessment.created_at.desc())
    assessments = query.offset(skip).limit(limit).all()
    
    return assessments


@router.get("/assessments/{assessment_id}", response_model=AssessmentResponse)
def get_assessment(
    assessment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get specific risk assessment"""
    assessment = db.query(ClientRiskAssessment).filter(
        ClientRiskAssessment.id == assessment_id,
        ClientRiskAssessment.firm_id == current_user.firm_id
    ).first()
    
    if not assessment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assessment not found"
        )
    
    return assessment


@router.put("/assessments/{assessment_id}/override")
def override_assessment(
    assessment_id: int,
    request: Request,
    override_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Override risk assessment result"""
    assessment = db.query(ClientRiskAssessment).filter(
        ClientRiskAssessment.id == assessment_id,
        ClientRiskAssessment.firm_id == current_user.firm_id
    ).first()
    
    if not assessment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assessment not found"
        )
    
    # Update override fields
    assessment.final_risk_profile = override_data.get("final_risk_profile")
    assessment.adviser_override = True
    assessment.override_reason = override_data.get("override_reason")
    assessment.reviewed_by_user_id = current_user.id
    assessment.review_date = datetime.utcnow()
    
    db.commit()
    
    # Log the override
    audit_log = AuditLog.log_action(
        user=current_user,
        action="override",
        resource_type="risk_assessment",
        resource_id=assessment.id,
        description=f"Overrode risk assessment result to {assessment.final_risk_profile}",
        severity="warning",
        category="compliance"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {"message": "Assessment overridden successfully"}


# =====================================
# RISK PROFILE MAPPING ENDPOINTS
# =====================================

@router.post("/profile-mappings", response_model=dict)
def create_profile_mapping(
    request: Request,
    mapping_data: RiskProfileMappingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Create risk profile mapping"""
    
    mapping = RiskProfileMapping(
        firm_id=current_user.firm_id,
        questionnaire_id=mapping_data.questionnaire_id,
        risk_profile_name=mapping_data.risk_profile_name,
        risk_profile_enum=mapping_data.risk_profile_enum,
        min_score=mapping_data.min_score,
        max_score=mapping_data.max_score,
        min_time_horizon_years=mapping_data.min_time_horizon_years,
        min_risk_capacity_score=mapping_data.min_risk_capacity_score,
        conservative_allocation=mapping_data.conservative_allocation,
        balanced_allocation=mapping_data.balanced_allocation,
        growth_allocation=mapping_data.growth_allocation,
        description=mapping_data.description,
        investment_recommendations=mapping_data.investment_recommendations
    )
    
    db.add(mapping)
    db.commit()
    
    # Log the creation
    audit_log = AuditLog.log_action(
        user=current_user,
        action="create",
        resource_type="risk_profile_mapping",
        resource_id=mapping.id,
        description=f"Created risk profile mapping: {mapping.risk_profile_name}",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {"message": "Risk profile mapping created successfully", "id": mapping.id}


@router.get("/profile-mappings")
def list_profile_mappings(
    questionnaire_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List risk profile mappings"""
    query = db.query(RiskProfileMapping).filter(
        RiskProfileMapping.firm_id == current_user.firm_id
    )
    
    if questionnaire_id:
        query = query.filter(RiskProfileMapping.questionnaire_id == questionnaire_id)
    
    mappings = query.order_by(RiskProfileMapping.min_score).all()
    
    return [
        {
            "id": mapping.id,
            "questionnaire_id": mapping.questionnaire_id,
            "risk_profile_name": mapping.risk_profile_name,
            "risk_profile_enum": mapping.risk_profile_enum,
            "min_score": mapping.min_score,
            "max_score": mapping.max_score,
            "description": mapping.description,
            "asset_allocation": {
                "conservative": mapping.conservative_allocation,
                "balanced": mapping.balanced_allocation,
                "growth": mapping.growth_allocation
            }
        }
        for mapping in mappings
    ]


# =====================================
# HELPER FUNCTIONS
# =====================================

def determine_risk_profile(assessment: ClientRiskAssessment, db: Session) -> str:
    """Determine risk profile based on assessment score"""
    
    # Look for specific mappings first
    mappings = db.query(RiskProfileMapping).filter(
        RiskProfileMapping.firm_id == assessment.firm_id,
        RiskProfileMapping.questionnaire_id == assessment.questionnaire_id,
        RiskProfileMapping.min_score <= assessment.total_score,
        RiskProfileMapping.max_score >= assessment.total_score
    ).order_by(RiskProfileMapping.min_score).all()
    
    if mappings:
        return mappings[0].risk_profile_name
    
    # Fall back to default mappings based on score percentage
    score_percentage = assessment.total_score / assessment.questionnaire.max_score * 100
    
    if score_percentage >= 80:
        return "Aggressive Growth"
    elif score_percentage >= 65:
        return "Growth"
    elif score_percentage >= 50:
        return "Moderate Growth"
    elif score_percentage >= 35:
        return "Balanced"
    elif score_percentage >= 20:
        return "Moderate Conservative"
    else:
        return "Conservative"


# =====================================
# DEFAULT QUESTIONNAIRE ENDPOINT
# =====================================

@router.post("/questionnaires/create-default")
def create_default_questionnaire(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Create a default risk questionnaire for the firm"""
    
    # Check if default questionnaire already exists
    existing = db.query(RiskQuestionnaire).filter(
        RiskQuestionnaire.firm_id == current_user.firm_id,
        RiskQuestionnaire.is_default == True
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Default questionnaire already exists"
        )
    
    # Create default questionnaire
    questionnaire = RiskQuestionnaire(
        firm_id=current_user.firm_id,
        name="Standard Risk Assessment",
        description="Comprehensive risk profiling questionnaire",
        version="1.0",
        is_active=True,
        is_default=True,
        max_score=100,
        min_score=0,
        instructions="Please answer all questions honestly to help us determine your risk profile.",
        completion_message="Thank you for completing the risk assessment. Your results will be reviewed by your advisor.",
        created_by_user_id=current_user.id,
        updated_by_user_id=current_user.id
    )
    
    db.add(questionnaire)
    db.flush()
    
    # Add default questions
    default_questions = [
        {
            "question_text": "How would you describe your investment experience?",
            "question_type": QuestionTypeEnum.MULTIPLE_CHOICE,
            "risk_factor": RiskFactorEnum.KNOWLEDGE,
            "order_index": 1,
            "weight": 1.0,
            "options": [
                {"option_text": "No experience", "score": 0},
                {"option_text": "Limited experience", "score": 2},
                {"option_text": "Some experience", "score": 5},
                {"option_text": "Extensive experience", "score": 8}
            ]
        },
        {
            "question_text": "What is your investment time horizon?",
            "question_type": QuestionTypeEnum.MULTIPLE_CHOICE,
            "risk_factor": RiskFactorEnum.TIME_HORIZON,
            "order_index": 2,
            "weight": 1.5,
            "options": [
                {"option_text": "Less than 2 years", "score": 0},
                {"option_text": "2-5 years", "score": 3},
                {"option_text": "5-10 years", "score": 6},
                {"option_text": "More than 10 years", "score": 10}
            ]
        },
        {
            "question_text": "On a scale of 1-10, how comfortable are you with investment risk?",
            "question_type": QuestionTypeEnum.SCALE,
            "risk_factor": RiskFactorEnum.RISK_TOLERANCE,
            "order_index": 3,
            "weight": 2.0,
            "min_value": 1,
            "max_value": 10
        },
        {
            "question_text": "What percentage of your income can you afford to lose?",
            "question_type": QuestionTypeEnum.MULTIPLE_CHOICE,
            "risk_factor": RiskFactorEnum.RISK_CAPACITY,
            "order_index": 4,
            "weight": 1.5,
            "options": [
                {"option_text": "None - I cannot afford any losses", "score": 0},
                {"option_text": "Up to 5%", "score": 2},
                {"option_text": "5-10%", "score": 5},
                {"option_text": "10-20%", "score": 8},
                {"option_text": "More than 20%", "score": 10}
            ]
        }
    ]
    
    for question_data in default_questions:
        question = RiskQuestion(
            questionnaire_id=questionnaire.id,
            question_text=question_data["question_text"],
            question_type=question_data["question_type"],
            risk_factor=question_data["risk_factor"],
            order_index=question_data["order_index"],
            weight=question_data["weight"],
            min_value=question_data.get("min_value"),
            max_value=question_data.get("max_value"),
            is_required=True
        )
        
        db.add(question)
        db.flush()
        
        # Add options if any
        if "options" in question_data:
            for i, option_data in enumerate(question_data["options"]):
                option = RiskQuestionOption(
                    question_id=question.id,
                    option_text=option_data["option_text"],
                    score=option_data["score"],
                    order_index=i
                )
                db.add(option)
    
    db.commit()
    
    # Log the creation
    audit_log = AuditLog.log_action(
        user=current_user,
        action="create",
        resource_type="risk_questionnaire",
        resource_id=questionnaire.id,
        description="Created default risk questionnaire",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {"message": "Default questionnaire created successfully", "id": questionnaire.id}


# =====================================
# RISK PROFILE MANAGEMENT ENDPOINTS
# =====================================

@router.get("/profiles")
def list_risk_profiles(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List firm's risk profiles"""
    risk_service = RiskProfileService(db)
    profiles = risk_service.get_firm_risk_profiles(current_user.firm_id, include_inactive)
    
    return [
        {
            "id": profile.id,
            "name": profile.name,
            "description": profile.description,
            "risk_profile_enum": profile.risk_profile_enum,
            "low_returns": profile.low_returns,
            "target_returns": profile.target_returns,
            "high_returns": profile.high_returns,
            "volatility_rating": profile.volatility_rating,
            "max_drawdown": profile.max_drawdown,
            "min_score": profile.min_score,
            "max_score": profile.max_score,
            "asset_allocation": profile.asset_allocation,
            "suitable_for_retirement": profile.suitable_for_retirement,
            "suitable_for_pre_retirement": profile.suitable_for_pre_retirement,
            "is_active": profile.is_active,
            "is_default": profile.is_default,
            "color_code": profile.color_code,
            "created_at": profile.created_at
        }
        for profile in profiles
    ]


@router.post("/profiles/create-defaults")
def create_default_risk_profiles(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Create default risk profiles for the firm"""
    
    # Check if profiles already exist
    existing_profiles = db.query(RiskProfile).filter(
        RiskProfile.firm_id == current_user.firm_id
    ).count()
    
    if existing_profiles > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Risk profiles already exist for this firm"
        )
    
    try:
        risk_service = RiskProfileService(db)
        profiles = risk_service.create_default_risk_profiles(
            current_user.firm_id, 
            current_user.id
        )
        
        # Log the creation
        audit_log = AuditLog.log_action(
            user=current_user,
            action="create",
            resource_type="risk_profiles",
            resource_id=current_user.firm_id,
            description=f"Created {len(profiles)} default risk profiles",
            severity="info",
            category="admin"
        )
        audit_log.ip_address = request.client.host if request.client else None
        audit_log.user_agent = request.headers.get("user-agent", "")
        db.add(audit_log)
        db.commit()
        
        return {
            "message": f"Created {len(profiles)} default risk profiles",
            "profiles": [p.name for p in profiles]
        }
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create default risk profiles: {str(e)}"
        )


@router.get("/profiles/{profile_id}")
def get_risk_profile(
    profile_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get specific risk profile"""
    profile = db.query(RiskProfile).filter(
        RiskProfile.id == profile_id,
        RiskProfile.firm_id == current_user.firm_id
    ).first()
    
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Risk profile not found"
        )
    
    return {
        "id": profile.id,
        "name": profile.name,
        "description": profile.description,
        "risk_profile_enum": profile.risk_profile_enum,
        "low_returns": profile.low_returns,
        "target_returns": profile.target_returns,
        "high_returns": profile.high_returns,
        "volatility_rating": profile.volatility_rating,
        "max_drawdown": profile.max_drawdown,
        "min_score": profile.min_score,
        "max_score": profile.max_score,
        "asset_allocation": profile.asset_allocation,
        "suitable_for_retirement": profile.suitable_for_retirement,
        "suitable_for_pre_retirement": profile.suitable_for_pre_retirement,
        "is_active": profile.is_active,
        "is_default": profile.is_default,
        "color_code": profile.color_code,
        "created_at": profile.created_at,
        "updated_at": profile.updated_at
    }


@router.post("/profiles", response_model=dict)
def create_risk_profile(
    request: Request,
    profile_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Create a custom risk profile"""
    
    # Validate required fields
    required_fields = ["name", "description", "low_returns", "target_returns"]
    for field in required_fields:
        if field not in profile_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Missing required field: {field}"
            )
    
    # Check if profile name already exists for this firm
    existing_profile = db.query(RiskProfile).filter(
        RiskProfile.firm_id == current_user.firm_id,
        RiskProfile.name == profile_data["name"]
    ).first()
    
    if existing_profile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Risk profile with this name already exists"
        )
    
    # Create new risk profile
    profile = RiskProfile(
        firm_id=current_user.firm_id,
        name=profile_data["name"],
        description=profile_data["description"],
        low_returns=profile_data["low_returns"],
        target_returns=profile_data["target_returns"],
        high_returns=profile_data.get("high_returns", profile_data["target_returns"] * 1.5),
        risk_profile_enum=profile_data.get("risk_profile_enum", profile_data["name"].lower().replace(" ", "_")),
        volatility_rating=profile_data.get("volatility_rating", 5),
        max_drawdown=profile_data.get("max_drawdown", profile_data["low_returns"]),
        min_score=profile_data.get("min_score"),
        max_score=profile_data.get("max_score"),
        asset_allocation=profile_data.get("asset_allocation", {}),
        suitable_for_retirement=profile_data.get("suitable_for_retirement", True),
        suitable_for_pre_retirement=profile_data.get("suitable_for_pre_retirement", True),
        is_active=True,
        is_default=False,
        color_code=profile_data.get("color_code", "#6b7280"),
        created_by_user_id=current_user.id
    )
    
    db.add(profile)
    db.commit()
    db.refresh(profile)
    
    # Log the creation
    audit_log = AuditLog.log_action(
        user=current_user,
        action="create",
        resource_type="risk_profile",
        resource_id=profile.id,
        description=f"Created custom risk profile: {profile.name}",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {
        "message": "Risk profile created successfully",
        "id": profile.id,
        "name": profile.name
    }


@router.put("/profiles/{profile_id}", response_model=dict)
def update_risk_profile(
    profile_id: int,
    request: Request,
    profile_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Update an existing risk profile"""
    
    # Get the profile
    profile = db.query(RiskProfile).filter(
        RiskProfile.id == profile_id,
        RiskProfile.firm_id == current_user.firm_id
    ).first()
    
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Risk profile not found"
        )
    
    # Check if trying to rename to an existing profile
    if "name" in profile_data and profile_data["name"] != profile.name:
        existing_profile = db.query(RiskProfile).filter(
            RiskProfile.firm_id == current_user.firm_id,
            RiskProfile.name == profile_data["name"],
            RiskProfile.id != profile_id
        ).first()
        
        if existing_profile:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Risk profile with this name already exists"
            )
    
    # Update fields
    updatable_fields = [
        "name", "description", "low_returns", "target_returns", "high_returns",
        "risk_profile_enum", "volatility_rating", "max_drawdown", 
        "min_score", "max_score", "asset_allocation",
        "suitable_for_retirement", "suitable_for_pre_retirement",
        "is_active", "color_code"
    ]
    
    for field in updatable_fields:
        if field in profile_data:
            setattr(profile, field, profile_data[field])
    
    profile.updated_by_user_id = current_user.id
    
    db.commit()
    db.refresh(profile)
    
    # Log the update
    audit_log = AuditLog.log_action(
        user=current_user,
        action="update",
        resource_type="risk_profile",
        resource_id=profile.id,
        description=f"Updated risk profile: {profile.name}",
        severity="info",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {
        "message": "Risk profile updated successfully",
        "id": profile.id,
        "name": profile.name
    }


@router.delete("/profiles/{profile_id}", response_model=dict)
def delete_risk_profile(
    profile_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_firm_admin)
):
    """Delete a risk profile (soft delete by marking inactive)"""
    
    # Get the profile
    profile = db.query(RiskProfile).filter(
        RiskProfile.id == profile_id,
        RiskProfile.firm_id == current_user.firm_id
    ).first()
    
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Risk profile not found"
        )
    
    # Check if profile is in use
    # TODO: Add checks for clients using this profile
    
    # Soft delete by marking inactive
    profile.is_active = False
    profile.updated_by_user_id = current_user.id
    
    db.commit()
    
    # Log the deletion
    audit_log = AuditLog.log_action(
        user=current_user,
        action="delete",
        resource_type="risk_profile",
        resource_id=profile.id,
        description=f"Deactivated risk profile: {profile.name}",
        severity="warning",
        category="admin"
    )
    audit_log.ip_address = request.client.host if request.client else None
    audit_log.user_agent = request.headers.get("user-agent", "")
    db.add(audit_log)
    db.commit()
    
    return {
        "message": "Risk profile deactivated successfully",
        "id": profile.id,
        "name": profile.name
    }


@router.get("/engine/calculate-projection")
def calculate_risk_adjusted_projection(
    initial_amount: float,
    annual_contribution: float,
    years: int,
    risk_profile_enum: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Calculate risk-adjusted investment projection"""
    
    calc_service = RiskCalculationService(db)
    projections = calc_service.calculate_risk_adjusted_projection(
        initial_amount, annual_contribution, years, risk_profile_enum
    )
    
    return {
        "input": {
            "initial_amount": initial_amount,
            "annual_contribution": annual_contribution,
            "years": years,
            "risk_profile": risk_profile_enum
        },
        "projections": projections,
        "return_rates": {
            "low": calc_service.get_return_rate_for_profile(risk_profile_enum, "low"),
            "target": calc_service.get_return_rate_for_profile(risk_profile_enum, "target"),
            "high": calc_service.get_return_rate_for_profile(risk_profile_enum, "high")
        }
    }


@router.get("/engine/lifecycle-profile")
def get_lifecycle_risk_profile(
    current_age: int,
    retirement_age: int,
    current_profile: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get lifecycle-appropriate risk profile"""
    
    calc_service = RiskCalculationService(db)
    recommended_profile = calc_service.get_lifecycle_risk_profile(
        current_age, retirement_age, current_profile, current_user.firm_id
    )
    
    years_to_retirement = retirement_age - current_age
    
    return {
        "current_age": current_age,
        "retirement_age": retirement_age,
        "years_to_retirement": years_to_retirement,
        "current_profile": current_profile,
        "recommended_profile": recommended_profile,
        "profile_changed": current_profile != recommended_profile,
        "lifecycle_stage": (
            "retirement" if years_to_retirement <= 0 else
            "near_retirement" if years_to_retirement <= 5 else
            "approaching_retirement" if years_to_retirement <= 10 else
            "accumulation"
        )
    }


@router.post("/assessments/{assessment_id}/validate")
def validate_assessment(
    assessment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Validate assessment completeness and accuracy"""
    
    assessment = db.query(ClientRiskAssessment).filter(
        ClientRiskAssessment.id == assessment_id,
        ClientRiskAssessment.firm_id == current_user.firm_id
    ).first()
    
    if not assessment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assessment not found"
        )
    
    risk_engine = RiskAssessmentEngine(db)
    validation_result = risk_engine.validate_assessment_completeness(assessment)
    
    return validation_result