"""
Script to seed default asset classes for testing
"""
import sys
import os
from datetime import datetime

# Add the parent directory to the Python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models import AssetClass, AssetTypeEnum

# Default asset classes from old FinPro
DEFAULT_ASSET_CLASSES = [
    {
        "code": "CASH",
        "name": "Cash and Cash Equivalents",
        "asset_type": AssetTypeEnum.CASH,
        "defensive_percentage": 100,
        "growth_percentage": 0,
        "expected_return": 3.0,
        "color_code": "#4CAF50"
    },
    {
        "code": "NFII",
        "name": "NZ Fixed Interest: Investment Grade",
        "asset_type": AssetTypeEnum.FIXED_INTEREST,
        "defensive_percentage": 100,
        "growth_percentage": 0,
        "expected_return": 4.5,
        "color_code": "#81C784"
    },
    {
        "code": "NFIN",
        "name": "NZ Fixed Interest: Non Investment Grade",
        "asset_type": AssetTypeEnum.FIXED_INTEREST,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 6.0,
        "color_code": "#66BB6A"
    },
    {
        "code": "IFII",
        "name": "International Fixed Interest: Investment Grade",
        "asset_type": AssetTypeEnum.FIXED_INTEREST,
        "defensive_percentage": 100,
        "growth_percentage": 0,
        "expected_return": 4.0,
        "color_code": "#A5D6A7"
    },
    {
        "code": "IFIN",
        "name": "International Fixed Interest: Non Investment Grade",
        "asset_type": AssetTypeEnum.FIXED_INTEREST,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 6.5,
        "color_code": "#C8E6C9"
    },
    {
        "code": "ANZP",
        "name": "Australasian Property",
        "asset_type": AssetTypeEnum.PROPERTY,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 7.0,
        "color_code": "#FF9800"
    },
    {
        "code": "IP",
        "name": "International Property",
        "asset_type": AssetTypeEnum.PROPERTY,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 7.5,
        "color_code": "#FFB74D"
    },
    {
        "code": "ANZE",
        "name": "Australasian Equities",
        "asset_type": AssetTypeEnum.EQUITY_NZ,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 8.5,
        "color_code": "#2196F3"
    },
    {
        "code": "IEDC",
        "name": "International Equities: Developed, Core",
        "asset_type": AssetTypeEnum.EQUITY_INTL,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 9.0,
        "color_code": "#1976D2"
    },
    {
        "code": "IEDN",
        "name": "International Equities: Developed, Non Core",
        "asset_type": AssetTypeEnum.EQUITY_INTL,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 9.5,
        "color_code": "#1565C0"
    },
    {
        "code": "IESC",
        "name": "International Equities: Small Companies",
        "asset_type": AssetTypeEnum.EQUITY_INTL,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 10.0,
        "color_code": "#0D47A1"
    },
    {
        "code": "IEE",
        "name": "International Equities: Emerging Markets",
        "asset_type": AssetTypeEnum.EQUITY_INTL,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 11.0,
        "color_code": "#673AB7"
    },
    {
        "code": "COM",
        "name": "Commodities",
        "asset_type": AssetTypeEnum.COMMODITY,
        "defensive_percentage": 0,
        "growth_percentage": 100,
        "expected_return": 6.0,
        "color_code": "#795548"
    },
    {
        "code": "DIVC",
        "name": "Diversified Conservative",
        "asset_type": AssetTypeEnum.OTHER,
        "defensive_percentage": 70,
        "growth_percentage": 30,
        "expected_return": 5.5,
        "color_code": "#607D8B"
    },
    {
        "code": "DIVB",
        "name": "Diversified Balanced",
        "asset_type": AssetTypeEnum.OTHER,
        "defensive_percentage": 50,
        "growth_percentage": 50,
        "expected_return": 7.0,
        "color_code": "#546E7A"
    },
    {
        "code": "DIVG",
        "name": "Diversified Growth",
        "asset_type": AssetTypeEnum.OTHER,
        "defensive_percentage": 30,
        "growth_percentage": 70,
        "expected_return": 8.5,
        "color_code": "#455A64"
    }
]


def seed_asset_classes(db: Session, firm_id: int):
    """Seed default asset classes for a firm"""
    
    # Check if asset classes already exist for this firm
    existing_count = db.query(AssetClass).filter(AssetClass.firm_id == firm_id).count()
    if existing_count > 0:
        print(f"Asset classes already exist for firm {firm_id}. Skipping seed.")
        return
    
    # Create asset classes
    for idx, ac_data in enumerate(DEFAULT_ASSET_CLASSES):
        asset_class = AssetClass(
            firm_id=firm_id,
            name=ac_data["name"],
            code=ac_data["code"],
            asset_type=ac_data["asset_type"],
            is_defensive=ac_data["defensive_percentage"] > 50,
            defensive_percentage=ac_data["defensive_percentage"],
            growth_percentage=ac_data["growth_percentage"],
            expected_return=ac_data["expected_return"],
            expected_return_low=ac_data["expected_return"] * 0.7,  # 70% of expected
            expected_return_high=ac_data["expected_return"] * 1.3,  # 130% of expected
            minimum_allocation=0,
            maximum_allocation=100,
            is_pie_eligible=True,
            color_code=ac_data["color_code"],
            display_order=idx,
            is_active=True,
            is_default=True,
            created_at=datetime.utcnow()
        )
        db.add(asset_class)
    
    db.commit()
    print(f"Successfully seeded {len(DEFAULT_ASSET_CLASSES)} asset classes for firm {firm_id}")


def main():
    """Main function to run the seed script"""
    if len(sys.argv) < 2:
        print("Usage: python seed_asset_classes.py <firm_id>")
        print("Example: python seed_asset_classes.py 1")
        sys.exit(1)
    
    try:
        firm_id = int(sys.argv[1])
    except ValueError:
        print("Error: firm_id must be a number")
        sys.exit(1)
    
    # Create database session
    db = SessionLocal()
    
    try:
        seed_asset_classes(db, firm_id)
    except Exception as e:
        print(f"Error seeding asset classes: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    main()