import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import FormField from './FormField';

interface RiskProfile {
  id: number;
  name: string;
  description: string;
  risk_profile_enum: string;
  low_returns: number;
  target_returns: number;
  high_returns: number;
  min_score: number | null;
  max_score: number | null;
  is_default: boolean;
  questionnaire_id: number | null;
  is_active?: boolean;
  volatility_rating?: number;
  max_drawdown?: number;
  color_code?: string;
}

interface RiskProfileFormData {
  name: string;
  description: string;
  low_returns: number;
  target_returns: number;
  high_returns: number;
  volatility_rating: number;
  max_drawdown: number;
  min_score: number | null;
  max_score: number | null;
  color_code: string;
  suitable_for_retirement: boolean;
  suitable_for_pre_retirement: boolean;
}

export default function RiskProfileManagement() {
  const { token } = useAuth();
  const [riskProfiles, setRiskProfiles] = useState<RiskProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingProfile, setEditingProfile] = useState<RiskProfile | null>(null);
  const [formData, setFormData] = useState<RiskProfileFormData>({
    name: '',
    description: '',
    low_returns: 0,
    target_returns: 0,
    high_returns: 0,
    volatility_rating: 5,
    max_drawdown: 0,
    min_score: null,
    max_score: null,
    color_code: '#6b7280',
    suitable_for_retirement: true,
    suitable_for_pre_retirement: true
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchRiskProfiles();
  }, []);

  const fetchRiskProfiles = async () => {
    try {
      const response = await axios.get('http://localhost:8002/api/risk/profiles', {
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
      await axios.post('http://localhost:8002/api/risk/profiles/create-defaults', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchRiskProfiles();
    } catch (error) {
      console.error('Error creating default profiles:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    
    if (!formData.name.trim()) {
      errors.name = 'Profile name is required';
    }
    if (!formData.description.trim()) {
      errors.description = 'Description is required';
    }
    if (formData.low_returns < -50 || formData.low_returns > 50) {
      errors.low_returns = 'Low returns must be between -50% and 50%';
    }
    if (formData.target_returns < -50 || formData.target_returns > 50) {
      errors.target_returns = 'Target returns must be between -50% and 50%';
    }
    if (formData.high_returns < -50 || formData.high_returns > 100) {
      errors.high_returns = 'High returns must be between -50% and 100%';
    }
    if (formData.low_returns > formData.target_returns) {
      errors.target_returns = 'Target returns must be higher than low returns';
    }
    if (formData.target_returns > formData.high_returns) {
      errors.high_returns = 'High returns must be higher than target returns';
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    try {
      if (editingProfile) {
        await axios.put(`http://localhost:8002/api/risk/profiles/${editingProfile.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post('http://localhost:8002/api/risk/profiles', formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      await fetchRiskProfiles();
      resetForm();
    } catch (error: any) {
      console.error('Error saving risk profile:', error);
      if (error.response?.data?.detail) {
        setFormErrors({ submit: error.response.data.detail });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (profile: RiskProfile) => {
    setEditingProfile(profile);
    setFormData({
      name: profile.name,
      description: profile.description,
      low_returns: profile.low_returns,
      target_returns: profile.target_returns,
      high_returns: profile.high_returns,
      volatility_rating: profile.volatility_rating || 5,
      max_drawdown: profile.max_drawdown || profile.low_returns,
      min_score: profile.min_score,
      max_score: profile.max_score,
      color_code: profile.color_code || '#6b7280',
      suitable_for_retirement: true,
      suitable_for_pre_retirement: true
    });
    setShowForm(true);
    setFormErrors({});
  };

  const handleDelete = async (profile: RiskProfile) => {
    if (!confirm(`Are you sure you want to delete the "${profile.name}" risk profile?`)) {
      return;
    }
    
    setLoading(true);
    try {
      await axios.delete(`http://localhost:8002/api/risk/profiles/${profile.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchRiskProfiles();
    } catch (error) {
      console.error('Error deleting risk profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingProfile(null);
    setFormData({
      name: '',
      description: '',
      low_returns: 0,
      target_returns: 0,
      high_returns: 0,
      volatility_rating: 5,
      max_drawdown: 0,
      min_score: null,
      max_score: null,
      color_code: '#6b7280',
      suitable_for_retirement: true,
      suitable_for_pre_retirement: true
    });
    setFormErrors({});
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
        position: 'relative'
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              padding: '4px 12px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: '600',
              backgroundColor: profile.is_default ? '#dbeafe' : '#f3f4f6',
              color: profile.is_default ? '#1d4ed8' : '#6b7280'
            }}>
              {profile.is_default ? 'Default' : 'Custom'}
            </span>
            {!profile.is_default && (
              <>
                <button
                  onClick={() => handleEdit(profile)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '500',
                    backgroundColor: '#f3f4f6',
                    color: '#374151',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#e5e7eb'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(profile)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '500',
                    backgroundColor: '#fee2e2',
                    color: '#dc2626',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fecaca'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#fee2e2'}
                >
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      
      <div style={{ display: 'grid', gap: '16px' }}>
        <div>
          <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '12px', fontWeight: '500' }}>
            Expected Annual Returns
          </p>
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '16px',
            backgroundColor: '#f9fafb',
            padding: '16px',
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Low</div>
              <div style={{ fontSize: '20px', fontWeight: '700', color: '#dc2626' }}>
                {profile.low_returns !== undefined && profile.low_returns !== null ? `${profile.low_returns}%` : 'N/A'}
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Target</div>
              <div style={{ fontSize: '20px', fontWeight: '700', color: '#3b82f6' }}>
                {profile.target_returns !== undefined && profile.target_returns !== null ? `${profile.target_returns}%` : 'N/A'}
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>High</div>
              <div style={{ fontSize: '20px', fontWeight: '700', color: '#10b981' }}>
                {profile.high_returns !== undefined && profile.high_returns !== null ? `${profile.high_returns}%` : 'N/A'}
              </div>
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
        <>
          <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={() => setShowForm(true)}
              className="btn btn-primary"
              style={{
                backgroundColor: '#3b82f6',
                padding: '10px 20px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              Create New Profile
            </button>
          </div>
          
          <div style={{ 
            display: 'grid', 
            gap: '24px',
            gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))'
          }}>
            {riskProfiles.map(renderRiskProfile)}
          </div>
        </>
      )}

      {/* Risk Profile Form Modal */}
      {showForm && (
        <div style={{ 
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1050
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            width: '90%',
            maxWidth: '800px',
            maxHeight: '90vh',
            overflow: 'hidden',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
          }}>
            <div style={{
              padding: '24px',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{
                fontSize: '20px',
                fontWeight: '600',
                color: '#1f2937',
                margin: 0
              }}>
                {editingProfile ? 'Edit Risk Profile' : 'Create Risk Profile'}
              </h2>
              <button
                onClick={resetForm}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                  e.currentTarget.style.color = '#374151';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div style={{
              padding: '24px',
              overflowY: 'auto',
              maxHeight: 'calc(90vh - 160px)'
            }}>
            
            <form onSubmit={handleSubmit}>
              {formErrors.submit && (
                <div style={{
                  padding: '12px 16px',
                  backgroundColor: '#fee2e2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  color: '#dc2626',
                  fontSize: '14px',
                  marginBottom: '20px'
                }}>
                  {formErrors.submit}
                </div>
              )}
              
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '16px' }}>
                  Basic Information
                </h3>
                <FormField
                  label="Profile Name"
                  name="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  error={formErrors.name}
                  required
                  placeholder="e.g., Conservative, Balanced, Growth"
                />
                
                <FormField
                  label="Description"
                  name="description"
                  type="textarea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  error={formErrors.description}
                  required
                  rows={3}
                  placeholder="Describe the investment approach and suitable investor profile"
                />
              </div>
              
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '16px' }}>
                  Expected Return Rates
                </h3>
                <div className="row">
                  <div className="col-md-4">
                    <FormField
                      label="Low Returns (%)"
                      name="low_returns"
                      type="number"
                      value={formData.low_returns}
                      onChange={(e) => setFormData({ ...formData, low_returns: parseFloat(e.target.value) })}
                      error={formErrors.low_returns}
                      required
                      step="0.1"
                      placeholder="e.g., 2.5"
                    />
                  </div>
                  
                  <div className="col-md-4">
                    <FormField
                      label="Target Returns (%)"
                      name="target_returns"
                      type="number"
                      value={formData.target_returns}
                      onChange={(e) => setFormData({ ...formData, target_returns: parseFloat(e.target.value) })}
                      error={formErrors.target_returns}
                      required
                      step="0.1"
                      placeholder="e.g., 5.0"
                    />
                  </div>
                  
                  <div className="col-md-4">
                    <FormField
                      label="High Returns (%)"
                      name="high_returns"
                      type="number"
                      value={formData.high_returns}
                      onChange={(e) => setFormData({ ...formData, high_returns: parseFloat(e.target.value) })}
                      error={formErrors.high_returns}
                      required
                      step="0.1"
                      placeholder="e.g., 7.5"
                    />
                  </div>
                </div>
              </div>
              
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '16px' }}>
                  Risk Characteristics
                </h3>
                <div className="row">
                  <div className="col-md-6">
                    <FormField
                      label="Volatility Rating (1-10)"
                      name="volatility_rating"
                      type="number"
                      value={formData.volatility_rating}
                      onChange={(e) => setFormData({ ...formData, volatility_rating: parseInt(e.target.value) })}
                      min="1"
                      max="10"
                      placeholder="1 = Low volatility, 10 = High volatility"
                    />
                  </div>
                  
                  <div className="col-md-6">
                    <FormField
                      label="Max Drawdown (%)"
                      name="max_drawdown"
                      type="number"
                      value={formData.max_drawdown}
                      onChange={(e) => setFormData({ ...formData, max_drawdown: parseFloat(e.target.value) })}
                      step="0.1"
                      placeholder="e.g., -15.0"
                    />
                  </div>
                </div>
              </div>
              
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '16px' }}>
                  Score Range
                </h3>
                <div className="row">
                  <div className="col-md-6">
                    <FormField
                      label="Minimum Score"
                      name="min_score"
                      type="number"
                      value={formData.min_score || ''}
                      onChange={(e) => setFormData({ ...formData, min_score: e.target.value ? parseFloat(e.target.value) : null })}
                      placeholder="e.g., 0"
                    />
                  </div>
                  
                  <div className="col-md-6">
                    <FormField
                      label="Maximum Score"
                      name="max_score"
                      type="number"
                      value={formData.max_score || ''}
                      onChange={(e) => setFormData({ ...formData, max_score: e.target.value ? parseFloat(e.target.value) : null })}
                      placeholder="e.g., 25"
                    />
                  </div>
                </div>
              </div>
              
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '16px' }}>
                  Visual Settings
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <FormField
                    label="Profile Color"
                    name="color_code"
                    type="color"
                    value={formData.color_code}
                    onChange={(e) => setFormData({ ...formData, color_code: e.target.value })}
                    style={{ width: '80px' }}
                  />
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '8px',
                    backgroundColor: formData.color_code,
                    border: '1px solid #e5e7eb'
                  }} />
                </div>
              </div>
            </form>
              <div style={{
                padding: '24px',
                borderTop: '1px solid #e5e7eb',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '12px',
                backgroundColor: '#f9fafb'
              }}>
                <button
                  type="button"
                  onClick={resetForm}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: '1px solid #e5e7eb',
                    backgroundColor: 'white',
                    color: '#374151',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f9fafb';
                    e.currentTarget.style.borderColor = '#d1d5db';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'white';
                    e.currentTarget.style.borderColor = '#e5e7eb';
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: loading ? '#93bbfc' : '#3b82f6',
                    color: 'white',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s',
                    opacity: loading ? 0.7 : 1
                  }}
                  onMouseEnter={(e) => {
                    if (!loading) {
                      e.currentTarget.style.backgroundColor = '#2563eb';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!loading) {
                      e.currentTarget.style.backgroundColor = '#3b82f6';
                    }
                  }}
                >
                  {loading ? 'Saving...' : (editingProfile ? 'Update Profile' : 'Create Profile')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}