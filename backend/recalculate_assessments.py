#!/usr/bin/env python3
"""
Script to recalculate all risk assessments with corrected scoring logic
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.risk_assessment import ClientRiskAssessment
from app.services.risk_service import RiskAssessmentEngine

def recalculate_all_assessments():
    """Recalculate all risk assessments with corrected logic"""
    
    db = SessionLocal()
    risk_engine = RiskAssessmentEngine(db)
    
    try:
        # Get all completed assessments
        assessments = db.query(ClientRiskAssessment).filter(
            ClientRiskAssessment.is_completed == True
        ).all()
        
        print(f"Found {len(assessments)} completed assessments to recalculate...")
        
        for assessment in assessments:
            print(f"\nRecalculating Assessment ID {assessment.id}:")
            print(f"  Client ID: {assessment.client_id}")
            print(f"  Family Member ID: {assessment.family_member_id}")
            
            # Store old values for comparison
            old_values = {
                'total_score': assessment.total_score,
                'risk_tolerance_score': assessment.risk_tolerance_score,
                'risk_capacity_score': assessment.risk_capacity_score,
                'time_horizon_score': assessment.time_horizon_score,
                'knowledge_score': assessment.knowledge_score,
                'calculated_risk_profile': assessment.calculated_risk_profile
            }
            
            # Recalculate scores
            scores = risk_engine.calculate_assessment_score(assessment)
            
            # Update assessment with new scores
            assessment.total_score = scores['total_score']
            assessment.risk_tolerance_score = scores['risk_tolerance']
            assessment.risk_capacity_score = scores['risk_capacity']
            assessment.time_horizon_score = scores['time_horizon']
            assessment.knowledge_score = scores['knowledge']
            
            # Recalculate risk profile
            profile_name, profile_enum = risk_engine.determine_risk_profile(assessment, scores)
            assessment.calculated_risk_profile = profile_name
            assessment.final_risk_profile = profile_name
            
            # Get asset allocation
            asset_allocation = risk_engine.get_asset_allocation(profile_enum)
            assessment.asset_allocation = asset_allocation
            
            # Print changes
            print(f"  Changes:")
            for key, old_val in old_values.items():
                new_val = getattr(assessment, key)
                if key == 'calculated_risk_profile':
                    # String comparison for risk profile
                    if old_val != new_val:
                        print(f"    {key}: {old_val} → {new_val}")
                else:
                    # Numeric comparison for scores
                    if abs(float(old_val or 0) - float(new_val or 0)) > 0.01:
                        print(f"    {key}: {old_val:.3f} → {new_val:.3f}")
            
        # Commit all changes
        db.commit()
        print(f"\n✅ Successfully recalculated {len(assessments)} assessments!")
        
    except Exception as e:
        print(f"❌ Error during recalculation: {e}")
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    recalculate_all_assessments()