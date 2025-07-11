import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';

interface RiskProfile {
  id: number;
  name: string;
  description: string;
  risk_profile_enum: string;
  return_low: number;
  return_target: number;
  return_high: number;
  min_score: number | null;
  max_score: number | null;
  is_default: boolean;
  questionnaire_id: number | null;
}

export default function RiskProfileManagement() {
  const { token } = useAuth();
  const [riskProfiles, setRiskProfiles] = useState<RiskProfile[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchRiskProfiles();
  }, []);

  const fetchRiskProfiles = async () => {
    try {
      const response = await axios.get('http://localhost:8002/api/risk-assessment/profiles', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRiskProfiles(response.data);
    } catch (error) {
      console.error('Error fetching risk profiles:', error);
    }
  };

  const createDefaultProfiles = async () => {
    setLoading(true);
    try {
      await axios.post('http://localhost:8002/api/risk-assessment/profiles/create-defaults', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchRiskProfiles();
    } catch (error) {
      console.error('Error creating default profiles:', error);
    } finally {
      setLoading(false);
    }
  };

  const getRiskProfileColor = (profile: string) => {
    const colors: Record<string, string> = {
      'conservative': '#10b981',
      'moderate_conservative': '#34d399',
      'balanced': '#3b82f6',
      'moderate_growth': '#8b5cf6',
      'growth': '#ec4899',
      'aggressive_growth': '#ef4444'
    };
    return colors[profile.toLowerCase()] || '#6b7280';
  };

  const renderRiskProfile = (profile: RiskProfile) => (
    <div 
      key={profile.id} 
      style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
        border: '1px solid #e5e7eb',
        transition: 'box-shadow 0.2s ease',
        cursor: 'pointer'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.12)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.08)';
      }}
    >
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
          <div>
            <h3 style={{ 
              fontSize: '20px', 
              fontWeight: '700', 
              color: '#1f2937',
              marginBottom: '8px'
            }}>
              {profile.name}
            </h3>
            <p style={{ 
              fontSize: '14px', 
              color: '#6b7280',
              lineHeight: '1.5'
            }}>
              {profile.description}
            </p>
          </div>
          <span style={{
            padding: '4px 12px',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: '600',
            backgroundColor: profile.is_default ? '#dbeafe' : '#f3f4f6',
            color: profile.is_default ? '#1d4ed8' : '#6b7280',
            marginLeft: '16px'
          }}>
            {profile.is_default ? 'Default' : 'Custom'}
          </span>
        </div>
      </div>
      
      <div style={{ display: 'grid', gap: '16px' }}>
        <div>
          <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>
            Return Rates:
          </p>
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '12px',
            fontSize: '14px'
          }}>
            <div>
              <span style={{ fontWeight: '600', color: '#374151' }}>Low:</span>
              <span style={{ marginLeft: '4px', color: '#dc2626' }}>{profile.return_low}%</span>
            </div>
            <div>
              <span style={{ fontWeight: '600', color: '#374151' }}>Target:</span>
              <span style={{ marginLeft: '4px', color: '#3b82f6' }}>{profile.return_target}%</span>
            </div>
            <div>
              <span style={{ fontWeight: '600', color: '#374151' }}>High:</span>
              <span style={{ marginLeft: '4px', color: '#10b981' }}>{profile.return_high}%</span>
            </div>
          </div>
        </div>
        
        {profile.min_score !== null && profile.max_score !== null && (
          <div>
            <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>
              Score Range:
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ 
                flex: 1, 
                backgroundColor: '#e5e7eb', 
                borderRadius: '4px', 
                height: '8px',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{
                  position: 'absolute',
                  backgroundColor: getRiskProfileColor(profile.risk_profile_enum),
                  height: '100%',
                  borderRadius: '4px',
                  width: `${profile.max_score - profile.min_score}%`,
                  left: `${profile.min_score}%`
                }} />
              </div>
              <span style={{ fontSize: '14px', color: '#374151', fontWeight: '500' }}>
                {profile.min_score} - {profile.max_score}
              </span>
            </div>
          </div>
        )}
        
        {profile.questionnaire_id && (
          <div style={{ 
            paddingTop: '16px', 
            borderTop: '1px solid #e5e7eb'
          }}>
            <p style={{ fontSize: '14px', color: '#6b7280' }}>
              ✓ Uses custom questionnaire
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ 
          fontSize: '28px', 
          fontWeight: 'bold', 
          color: '#1f2937',
          marginBottom: '8px'
        }}>
          Risk Profile Management
        </h1>
        <p style={{ fontSize: '16px', color: '#6b7280' }}>
          Configure risk profiles and their associated return rates for your firm.
        </p>
      </div>

      {!riskProfiles.length && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          padding: '48px',
          textAlign: 'center',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
          border: '1px solid #e5e7eb'
        }}>
          <p style={{ fontSize: '16px', color: '#6b7280', marginBottom: '16px' }}>
            No risk profiles configured yet.
          </p>
          <button
            onClick={createDefaultProfiles}
            disabled={loading}
            className="btn btn-primary"
            style={{
              backgroundColor: '#3b82f6',
              opacity: loading ? 0.7 : 1,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? "Creating..." : "Create Default Profiles"}
          </button>
        </div>
      )}

      {riskProfiles.length > 0 && (
        <div style={{ 
          display: 'grid', 
          gap: '24px',
          gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))'
        }}>
          {riskProfiles.map(renderRiskProfile)}
        </div>
      )}
    </div>
  );
}