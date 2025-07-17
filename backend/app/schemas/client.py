from pydantic import BaseModel, EmailStr
from datetime import date
from typing import Optional, List
from .base import BaseSchema, BaseResponse
from ..models.financial import RiskProfileEnum, EmploymentStatusEnum


class AddressBase(BaseSchema):
    address_type: str = "residential"
    street_address: Optional[str] = None
    suburb: Optional[str] = None
    city: Optional[str] = None
    postcode: Optional[str] = None
    country: str = "New Zealand"
    is_primary: bool = True


class AddressCreate(AddressBase):
    pass


class AddressUpdate(BaseSchema):
    address_type: Optional[str] = None
    street_address: Optional[str] = None
    suburb: Optional[str] = None
    city: Optional[str] = None
    postcode: Optional[str] = None
    country: Optional[str] = None
    is_primary: Optional[bool] = None


class AddressResponse(AddressBase, BaseResponse):
    client_id: Optional[int] = None
    family_member_id: Optional[int] = None


class FamilyMemberBase(BaseSchema):
    first_name: str
    last_name: str
    preferred_name: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    relationship_type: str
    is_dependent: bool = False
    is_financially_dependent: bool = False
    employment_status: Optional[EmploymentStatusEnum] = None
    occupation: Optional[str] = None
    employer: Optional[str] = None
    # annual_income removed - use income_streams for comprehensive income tracking
    initial_risk_profile: RiskProfileEnum = RiskProfileEnum.BALANCED
    expected_retirement_age: int = 65
    already_retired: bool = False
    kiwisaver_member: bool = False
    kiwisaver_contribution_rate: int = 3
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool = True


class FamilyMemberCreate(FamilyMemberBase):
    addresses: List[AddressCreate] = []


class FamilyMemberUpdate(BaseSchema):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    preferred_name: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    relationship_type: Optional[str] = None
    is_dependent: Optional[bool] = None
    is_financially_dependent: Optional[bool] = None
    employment_status: Optional[EmploymentStatusEnum] = None
    occupation: Optional[str] = None
    employer: Optional[str] = None
    # annual_income removed - use income_streams for comprehensive income tracking
    initial_risk_profile: Optional[RiskProfileEnum] = None
    expected_retirement_age: Optional[int] = None
    already_retired: Optional[bool] = None
    kiwisaver_member: Optional[bool] = None
    kiwisaver_contribution_rate: Optional[int] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class FamilyMemberResponse(FamilyMemberBase, BaseResponse):
    client_id: int
    addresses: List[AddressResponse] = []
    full_name: str
    display_name: str
    
    class Config:
        from_attributes = True


class ClientBase(BaseSchema):
    first_name: str
    last_name: str
    preferred_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    mobile: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    marital_status: Optional[str] = None
    employment_status: Optional[EmploymentStatusEnum] = None
    occupation: Optional[str] = None
    employer: Optional[str] = None
    annual_income: Optional[int] = None
    initial_risk_profile: RiskProfileEnum = RiskProfileEnum.BALANCED
    retired_risk_profile: RiskProfileEnum = RiskProfileEnum.CONSERVATIVE
    expected_retirement_age: int = 65
    target_retirement_income: Optional[int] = None
    current_net_worth: int = 0
    monthly_surplus: int = 0
    notes: Optional[str] = None
    is_active: bool = True


class ClientCreate(ClientBase):
    family_members: List[FamilyMemberCreate] = []
    addresses: List[AddressCreate] = []


class ClientUpdate(BaseSchema):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    preferred_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    mobile: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    marital_status: Optional[str] = None
    employment_status: Optional[EmploymentStatusEnum] = None
    occupation: Optional[str] = None
    employer: Optional[str] = None
    annual_income: Optional[int] = None
    initial_risk_profile: Optional[RiskProfileEnum] = None
    retired_risk_profile: Optional[RiskProfileEnum] = None
    expected_retirement_age: Optional[int] = None
    target_retirement_income: Optional[int] = None
    current_net_worth: Optional[int] = None
    monthly_surplus: Optional[int] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class ClientResponse(ClientBase, BaseResponse):
    family_members: List[FamilyMemberResponse] = []
    addresses: List[AddressResponse] = []
    full_name: str
    display_name: str
    
    class Config:
        from_attributes = True


class ClientSummary(BaseSchema):
    id: int
    first_name: str
    last_name: str
    email: Optional[str] = None
    is_active: bool
    full_name: str
    family_member_count: int = 0
    
    class Config:
        from_attributes = True