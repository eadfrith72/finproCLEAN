"""
Flexible property system for custom settings and legacy data
Allows storage of arbitrary key-value pairs with different data types
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON, Text, Enum as SQLEnum
from sqlalchemy.orm import relationship
from .base import BaseModel
import enum
import json


class PropertyTypeEnum(enum.Enum):
    """Types of property values"""
    STRING = "string"
    INTEGER = "integer"
    FLOAT = "float"
    BOOLEAN = "boolean"
    DATE = "date"
    JSON = "json"


class PropertyOwnerEnum(enum.Enum):
    """Types of entities that can own properties"""
    SYSTEM = "system"  # System-wide properties
    FIRM = "firm"
    USER = "user"
    CLIENT = "client"
    FAMILY_MEMBER = "family_member"


class Property(BaseModel):
    """
    Flexible property storage for custom settings
    Mimics the old finpro property system
    """
    __tablename__ = "properties"
    
    # Property identification
    key = Column(String(100), nullable=False, index=True)  # e.g., "custom_tax_rate"
    property_type = Column(SQLEnum(PropertyTypeEnum), nullable=False)
    
    # Property values (only one will be used based on property_type)
    string_value = Column(String(500))
    integer_value = Column(Integer)
    float_value = Column(Float)
    boolean_value = Column(Boolean)
    date_value = Column(DateTime)
    json_value = Column(JSON)
    
    # Owner identification
    owner_type = Column(SQLEnum(PropertyOwnerEnum), nullable=False)
    firm_id = Column(Integer, ForeignKey("firms.id"), index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    client_id = Column(Integer, ForeignKey("clients.id"))
    family_member_id = Column(Integer, ForeignKey("family_members.id"))
    
    # Metadata
    category = Column(String(50))  # For grouping properties
    description = Column(Text)
    is_encrypted = Column(Boolean, default=False)  # For sensitive values
    is_active = Column(Boolean, default=True)
    
    # Version control
    version = Column(Integer, default=1)
    previous_value = Column(Text)  # Store previous value as JSON
    
    # Relationships
    firm = relationship("Firm")
    user = relationship("User")
    client = relationship("Client")
    family_member = relationship("FamilyMember")
    
    def get_value(self):
        """Get the actual value based on property type"""
        if self.property_type == PropertyTypeEnum.STRING:
            return self.string_value
        elif self.property_type == PropertyTypeEnum.INTEGER:
            return self.integer_value
        elif self.property_type == PropertyTypeEnum.FLOAT:
            return self.float_value
        elif self.property_type == PropertyTypeEnum.BOOLEAN:
            return self.boolean_value
        elif self.property_type == PropertyTypeEnum.DATE:
            return self.date_value
        elif self.property_type == PropertyTypeEnum.JSON:
            return self.json_value
        return None
    
    def set_value(self, value):
        """Set the value in the appropriate field based on property type"""
        # Store previous value
        if self.get_value() is not None:
            self.previous_value = json.dumps({"value": self.get_value(), "type": self.property_type.value})
            self.version += 1
        
        # Clear all value fields
        self.string_value = None
        self.integer_value = None
        self.float_value = None
        self.boolean_value = None
        self.date_value = None
        self.json_value = None
        
        # Set new value
        if self.property_type == PropertyTypeEnum.STRING:
            self.string_value = str(value)
        elif self.property_type == PropertyTypeEnum.INTEGER:
            self.integer_value = int(value)
        elif self.property_type == PropertyTypeEnum.FLOAT:
            self.float_value = float(value)
        elif self.property_type == PropertyTypeEnum.BOOLEAN:
            self.boolean_value = bool(value)
        elif self.property_type == PropertyTypeEnum.DATE:
            self.date_value = value
        elif self.property_type == PropertyTypeEnum.JSON:
            self.json_value = value if isinstance(value, dict) else json.loads(value)
    
    @classmethod
    def get_property(cls, db_session, key: str, owner_type: PropertyOwnerEnum, 
                    firm_id: int = None, user_id: int = None, 
                    client_id: int = None, family_member_id: int = None):
        """Get a property value by key and owner"""
        query = db_session.query(cls).filter(
            cls.key == key,
            cls.owner_type == owner_type,
            cls.is_active == True
        )
        
        if owner_type == PropertyOwnerEnum.FIRM:
            query = query.filter(cls.firm_id == firm_id)
        elif owner_type == PropertyOwnerEnum.USER:
            query = query.filter(cls.user_id == user_id)
        elif owner_type == PropertyOwnerEnum.CLIENT:
            query = query.filter(cls.client_id == client_id)
        elif owner_type == PropertyOwnerEnum.FAMILY_MEMBER:
            query = query.filter(cls.family_member_id == family_member_id)
        
        property_obj = query.first()
        return property_obj.get_value() if property_obj else None
    
    @classmethod
    def set_property(cls, db_session, key: str, value, property_type: PropertyTypeEnum,
                    owner_type: PropertyOwnerEnum, firm_id: int = None, 
                    user_id: int = None, client_id: int = None, 
                    family_member_id: int = None, category: str = None,
                    description: str = None):
        """Set or update a property value"""
        # Try to find existing property
        query = db_session.query(cls).filter(
            cls.key == key,
            cls.owner_type == owner_type
        )
        
        if owner_type == PropertyOwnerEnum.FIRM:
            query = query.filter(cls.firm_id == firm_id)
        elif owner_type == PropertyOwnerEnum.USER:
            query = query.filter(cls.user_id == user_id)
        elif owner_type == PropertyOwnerEnum.CLIENT:
            query = query.filter(cls.client_id == client_id)
        elif owner_type == PropertyOwnerEnum.FAMILY_MEMBER:
            query = query.filter(cls.family_member_id == family_member_id)
        
        property_obj = query.first()
        
        if property_obj:
            # Update existing
            property_obj.set_value(value)
            if category:
                property_obj.category = category
            if description:
                property_obj.description = description
        else:
            # Create new
            property_obj = cls(
                key=key,
                property_type=property_type,
                owner_type=owner_type,
                firm_id=firm_id,
                user_id=user_id,
                client_id=client_id,
                family_member_id=family_member_id,
                category=category,
                description=description
            )
            property_obj.set_value(value)
            db_session.add(property_obj)
        
        return property_obj


class PropertyDefault(BaseModel):
    """
    Default values for properties that can be overridden
    """
    __tablename__ = "property_defaults"
    
    # Property identification
    key = Column(String(100), nullable=False, unique=True)
    property_type = Column(SQLEnum(PropertyTypeEnum), nullable=False)
    
    # Default values
    default_string = Column(String(500))
    default_integer = Column(Integer)
    default_float = Column(Float)
    default_boolean = Column(Boolean)
    default_json = Column(JSON)
    
    # Metadata
    category = Column(String(50))
    description = Column(Text)
    is_required = Column(Boolean, default=False)
    is_system = Column(Boolean, default=False)  # Cannot be modified by users
    
    # Validation rules (stored as JSON)
    validation_rules = Column(JSON)  # {"min": 0, "max": 100, "pattern": "^[A-Z]+$"}
    
    def get_default_value(self):
        """Get the default value based on property type"""
        if self.property_type == PropertyTypeEnum.STRING:
            return self.default_string
        elif self.property_type == PropertyTypeEnum.INTEGER:
            return self.default_integer
        elif self.property_type == PropertyTypeEnum.FLOAT:
            return self.default_float
        elif self.property_type == PropertyTypeEnum.BOOLEAN:
            return self.default_boolean
        elif self.property_type == PropertyTypeEnum.JSON:
            return self.default_json
        return None