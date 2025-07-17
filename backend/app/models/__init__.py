from .base import BaseModel
from .firm import (
    Firm, 
    FirmSettings, 
    FirmInvitation, 
    KiwiSaverProvider,
    UserRoleEnum,
    FirmStatusEnum
)
from .user import (
    User, 
    UserSession, 
    UserPreferences, 
    AuditLog
)
from .client import Client, FamilyMember
from .financial import (
    IncomeStream, 
    ExpenseCategory, 
    ExpenseGroup,
    ExpenseTemplate,
    LumpSum, 
    RetirementProjection,
    Address,
    RiskProfile,
    KiwiSaverAccount,
    RecurringExpense,
    FinancialGoal,
    Mortgage,
    FrequencyEnum,
    IncomeTypeEnum,
    ExpenseTypeEnum,
    RiskProfileEnum,
    EmploymentStatusEnum,
    MortgageTypeEnum
)
from .risk_assessment import (
    RiskQuestionnaire,
    RiskQuestion,
    RiskQuestionOption,
    ClientRiskAssessment,
    RiskAssessmentResponse,
    RiskProfileMapping,
    QuestionTypeEnum,
    RiskFactorEnum
)
from .tax import (
    PersonalTaxRate,
    CorporateTaxRate,
    TaxScenario
)
from .tax_settings import (
    FirmTaxSettings,
    InvestmentTaxRegime
)
from .fees import (
    FeeStructure,
    CommissionRate,
    PortfolioAdministration,
    HourlyRate,
    FeeTypeEnum
)
from .investments import (
    AssetClass,
    ApprovedInvestment,
    ModelPortfolio,
    PortfolioInvestmentSelection,
    InvestmentRestriction,
    ClientPortfolio,
    ClientInvestmentHolding,
    InvestmentPlanningSession,
    ClientPortfolioRecommendation,
    PortfolioTypeEnum,
    PortfolioStatusEnum,
    AssetTypeEnum
)
from .education import (
    EducationCost,
    EducationPlan
)
from .insurance import (
    InsuranceAssumption,
    InsuranceProvider,
    InsuranceNeed,
    InsuranceTypeEnum
)
from .property import (
    Property,
    PropertyDefault,
    PropertyTypeEnum,
    PropertyOwnerEnum
)
from .government_benefits import (
    NZSuperannuation,
    GovernmentBenefit,
    AccommodationSupplement,
    WorkingForFamilies
)
from .document import (
    DocumentTemplate,
    Document,
    DocumentVersion,
    DocumentVariable,
    DocumentSignature,
    TemplateCategory,
    DocumentTemplateType,
    DocumentStatus,
    DocumentFormat
)

__all__ = [
    "BaseModel",
    # Firm models
    "Firm",
    "FirmSettings", 
    "FirmInvitation",
    "KiwiSaverProvider",
    "UserRoleEnum",
    "FirmStatusEnum",
    # User models
    "User",
    "UserSession",
    "UserPreferences", 
    "AuditLog",
    # Client models
    "Client",
    "FamilyMember", 
    # Financial models
    "IncomeStream",
    "ExpenseCategory",
    "ExpenseGroup",
    "ExpenseTemplate",
    "LumpSum",
    "RetirementProjection",
    "Address",
    "RiskProfile",
    "KiwiSaverAccount",
    "RecurringExpense",
    "FinancialGoal",
    # Risk Assessment models
    "RiskQuestionnaire",
    "RiskQuestion",
    "RiskQuestionOption",
    "ClientRiskAssessment",
    "RiskAssessmentResponse",
    "RiskProfileMapping",
    # Tax models
    "PersonalTaxRate",
    "CorporateTaxRate",
    "TaxScenario",
    "FirmTaxSettings",
    "InvestmentTaxRegime",
    # Fee models
    "FeeStructure",
    "CommissionRate",
    "PortfolioAdministration",
    "HourlyRate",
    # Investment models
    "AssetClass",
    "ApprovedInvestment",
    "ModelPortfolio",
    "PortfolioInvestmentSelection",
    "InvestmentRestriction",
    "ClientPortfolio",
    "ClientInvestmentHolding",
    "InvestmentPlanningSession",
    "ClientPortfolioRecommendation",
    # Education models
    "EducationCost",
    "EducationPlan",
    # Insurance models
    "InsuranceAssumption",
    "InsuranceProvider",
    "InsuranceNeed",
    # Property models
    "Property",
    "PropertyDefault",
    # Government benefit models
    "NZSuperannuation",
    "GovernmentBenefit",
    "AccommodationSupplement",
    "WorkingForFamilies",
    # Enums
    "FrequencyEnum",
    "IncomeTypeEnum", 
    "ExpenseTypeEnum",
    "RiskProfileEnum",
    "EmploymentStatusEnum",
    "QuestionTypeEnum",
    "RiskFactorEnum",
    "FeeTypeEnum",
    "AssetTypeEnum",
    "PortfolioTypeEnum",
    "PortfolioStatusEnum",
    "InsuranceTypeEnum",
    "PropertyTypeEnum",
    "PropertyOwnerEnum",
    # Document models
    "DocumentTemplate",
    "Document",
    "DocumentVersion",
    "DocumentVariable",
    "DocumentSignature",
    "TemplateCategory",
    "DocumentTemplateType",
    "DocumentStatus",
    "DocumentFormat"
]