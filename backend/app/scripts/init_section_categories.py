"""
Initialize default section categories for document templates.
"""
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.document import SectionCategory


def init_section_categories(db: Session):
    """Create default section categories if they don't exist."""
    
    default_categories = [
        {
            "name": "Executive Summary",
            "description": "High-level overview and key points",
            "icon": "📋",
            "typical_position": 1,
            "is_system_category": True
        },
        {
            "name": "Introduction",
            "description": "Opening statements and document purpose",
            "icon": "👋",
            "typical_position": 2,
            "is_system_category": True
        },
        {
            "name": "Client Information",
            "description": "Client details and background",
            "icon": "👤",
            "typical_position": 3,
            "is_system_category": True
        },
        {
            "name": "Risk Assessment",
            "description": "Risk profile and assessment results",
            "icon": "⚠️",
            "typical_position": 4,
            "is_system_category": True
        },
        {
            "name": "Analysis",
            "description": "Detailed analysis and findings",
            "icon": "📊",
            "typical_position": 5,
            "is_system_category": True
        },
        {
            "name": "Recommendations",
            "description": "Specific recommendations and advice",
            "icon": "💡",
            "typical_position": 6,
            "is_system_category": True
        },
        {
            "name": "Projections",
            "description": "Financial projections and modeling",
            "icon": "📈",
            "typical_position": 7,
            "is_system_category": True
        },
        {
            "name": "Implementation",
            "description": "Steps to implement recommendations",
            "icon": "🎯",
            "typical_position": 8,
            "is_system_category": True
        },
        {
            "name": "Fees and Costs",
            "description": "Fee disclosure and cost analysis",
            "icon": "💰",
            "typical_position": 9,
            "is_system_category": True
        },
        {
            "name": "Disclaimers",
            "description": "Legal disclaimers and warnings",
            "icon": "⚖️",
            "typical_position": 10,
            "is_system_category": True
        },
        {
            "name": "Disclosures",
            "description": "Required disclosures and conflicts",
            "icon": "📜",
            "typical_position": 11,
            "is_system_category": True
        },
        {
            "name": "Appendices",
            "description": "Supporting documents and additional information",
            "icon": "📎",
            "typical_position": 12,
            "is_system_category": True
        },
        {
            "name": "Conclusion",
            "description": "Closing statements and next steps",
            "icon": "✅",
            "typical_position": 13,
            "is_system_category": True
        }
    ]
    
    for cat_data in default_categories:
        # Check if category already exists
        existing = db.query(SectionCategory).filter(
            SectionCategory.name == cat_data["name"],
            SectionCategory.is_system_category == True
        ).first()
        
        if not existing:
            category = SectionCategory(**cat_data)
            db.add(category)
            print(f"Created category: {cat_data['name']}")
        else:
            print(f"Category already exists: {cat_data['name']}")
    
    db.commit()
    print("Section categories initialization complete!")


if __name__ == "__main__":
    db = SessionLocal()
    try:
        init_section_categories(db)
    finally:
        db.close()