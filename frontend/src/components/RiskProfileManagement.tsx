import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import FormField from './FormField';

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
      low_returns: profile.return_low,
      target_returns: profile.return_target,
      high_returns: profile.return_high,
      volatility_rating: profile.volatility_rating || 5,
      max_drawdown: profile.max_drawdown || profile.return_low,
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
        <div className="modal" style={{ display: 'block', backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {editingProfile ? 'Edit Risk Profile' : 'Create Risk Profile'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={resetForm}
                  aria-label="Close"
                ></button>
              </div>
              <div className="modal-body">
            
            <form onSubmit={handleSubmit}>
              {formErrors.submit && (
                <div className="alert alert-danger">
                  {formErrors.submit}
                </div>
              )}
              
              <FormField
                label="Profile Name"
                name="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                error={formErrors.name}
                required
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
              />
              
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
                  />
                </div>
              </div>
              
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
                  />
                </div>
              </div>
              
              <div className="row">
                <div className="col-md-6">
                  <FormField
                    label="Min Score"
                    name="min_score"
                    type="number"
                    value={formData.min_score || ''}
                    onChange={(e) => setFormData({ ...formData, min_score: e.target.value ? parseFloat(e.target.value) : null })}
                  />
                </div>
                
                <div className="col-md-6">
                  <FormField
                    label="Max Score"
                    name="max_score"
                    type="number"
                    value={formData.max_score || ''}
                    onChange={(e) => setFormData({ ...formData, max_score: e.target.value ? parseFloat(e.target.value) : null })}
                  />
                </div>
              </div>
              
              <FormField
                label="Color"
                name="color_code"
                type="color"
                value={formData.color_code}
                onChange={(e) => setFormData({ ...formData, color_code: e.target.value })}
                style={{ width: '80px' }}
              />
            </form>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={resetForm}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSubmit}
                  disabled={loading}
                >
                  {loading ? 'Saving...' : (editingProfile ? 'Update' : 'Create')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}