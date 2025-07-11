from pydantic import BaseModel as PydanticBaseModel
from datetime import datetime
from typing import Optional


class BaseSchema(PydanticBaseModel):
    class Config:
        from_attributes = True


class BaseResponse(BaseSchema):
    id: int
    created_at: datetime
    updated_at: datetime