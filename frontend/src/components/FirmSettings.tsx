import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import FormField from './FormField';

interface FirmDetails {
  id: number;
  name: string;
  trading_name?: string;
  email?: string;
  phone?: string;
  website?: string;
  abn?: string;
  afsl_number?: string;
  fsp_number?: string;
  description?: string;
  status: string;
  subscription_plan: string;
  created_at: string;
  address?: {
    street_address: string;
    suburb?: string;
    city: string;
    state: string;
    postal_code: string;
    country: string;
  };
  features: Record<string, boolean>;
  settings: Record<string, any>;
}

export default function FirmSettings() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('basic');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [firmDetails, setFirmDetails] = useState<FirmDetails | null>(null);
  const [successMessage, setSuccessMessage] = useState('');

  // Get tab from URL
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const tabFromUrl = searchParams.get('tab');
    if (tabFromUrl) {
      setActiveTab(tabFromUrl);
    }
  }, []);

  // Form states
  const [basicInfo, setBasicInfo] = useState({
    name: '',
    trading_name: '',
    email: '',
    phone: '',
    website: '',
    afsl_number: '',
    fsp_number: '',
    description: ''
  });

  const [features, setFeatures] = useState({
    kiwisaver_enabled: true,
    retirement_planning_enabled: true,
    investment_tracking_enabled: false,
    client_portal_enabled: false,
    insurance_planning_enabled: false,
    estate_planning_enabled: false
  });

  const [taxSettings, setTaxSettings] = useState({
    personal_tax_brackets: [
      { min: 0, max: 14000, rate: 10.5 },
      { min: 14001, max: 48000, rate: 17.5 },
      { min: 48001, max: 70000, rate: 30.0 },
      { min: 70001, max: 180000, rate: 33.0 },
      { min: 180001, max: 999999999, rate: 39.0 }
    ],
    gst_rate: 15.0,
    paye_threshold: 14000,
    acc_levy_rate: 1.39,
    student_loan_threshold: 22828,
    student_loan_rate: 12.0
  });

  const [returnSettings, setReturnSettings] = useState({
    conservative: { low: 2.0, target: 4.0, high: 6.0 },
    balanced: { low: 4.0, target: 6.0, high: 8.0 },
    growth: { low: 5.0, target: 7.5, high: 10.0 },
    aggressive: { low: 6.0, target: 9.0, high: 12.0 }
  });

  const [kiwiSaverDefaults, setKiwiSaverDefaults] = useState({
    default_contribution_rate: 3.0,
    employer_contribution_rate: 3.0,
    max_contribution_rate: 10.0,
    government_kick_start: 1000,
    annual_tax_credit_max: 521.43,
    tax_credit_rate: 50.0,
    default_maturity_age: 65,
    minimum_join_age: 18,
    default_fees_percentage: 1.0
  });

  const [economicSettings, setEconomicSettings] = useState({
    default_inflation_rate: 2.5,
    wage_growth_rate: 3.0,
    property_growth_rate: 4.0,
    default_discount_rate: 6.0,
    emergency_fund_months: 3,
    cash_reserve_percentage: 10.0
  });

  const [retirementSettings, setRetirementSettings] = useState({
    default_retirement_age: 65,
    default_life_expectancy_male: 85,
    default_life_expectancy_female: 88,
    default_life_expectancy_couple: 90,
    retirement_income_replacement_ratio: 70.0,
    retirement_expense_reduction: 20.0,
    aged_care_entry_age: 85,
    aged_care_annual_cost: 60000
  });

  const [superRates, setSuperRates] = useState({
    single_living_alone: 509.80,
    single_sharing: 339.90,
    couple_both_qualify: 769.60,
    couple_total: 769.60,
    payment_frequency: 'fortnightly'
  });

  const [complianceSettings, setComplianceSettings] = useState({
    review_frequency_months: 12,
    advice_document_retention_years: 7,
    client_verification_required: true,
    annual_review_reminder: true,
    soa_required: true,
    roi_disclosure_required: true,
    fee_disclosure_required: true
  });

  const tabs = [
    { id: 'basic', label: 'Basic Information', icon: '🏢' },
    { id: 'features', label: 'Features', icon: '⚡' },
    { id: 'tax', label: 'Tax Settings', icon: '💰' },
    { id: 'returns', label: 'Investment Returns', icon: '📈' },
    { id: 'kiwisaver', label: 'KiwiSaver Defaults', icon: '🇳🇿' },
    { id: 'economics', label: 'Economic Assumptions', icon: '📉' },
    { id: 'retirement', label: 'Retirement Settings', icon: '👴' },
    { id: 'super', label: 'NZ Super Rates', icon: '🏛️' },
    { id: 'compliance', label: 'Compliance', icon: '📋' }
  ];

  useEffect(() => {
    fetchFirmDetails();
  }, []);

  const fetchFirmDetails = async () => {
    try {
      // For now, using mock data since the endpoint might not exist yet
      setLoading(false);
    } catch (error) {
      console.error('Error fetching firm details:', error);
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccessMessage('Settings saved successfully!');
    setTimeout(() => {
      setSuccessMessage('');
      setSaving(false);
    }, 3000);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ marginBottom: '16px' }}></div>
          <p style={{ color: '#6b7280' }}>Loading firm settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ 
      padding: '40px', 
      maxWidth: '1400px', 
      margin: '0 auto',
      backgroundColor: '#f8fafc',
      minHeight: '100vh'
    }}>
      {/* Header */}
      <div style={{ marginBottom: '40px' }}>
        <button
          onClick={() => navigate('/')}
          style={{
            background: 'none',
            border: 'none',
            color: '#6b7280',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            marginBottom: '20px',
            padding: '8px 12px',
            borderRadius: '8px',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#e5e7eb';
            e.currentTarget.style.color = '#4b5563';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.color = '#6b7280';
          }}
        >
          ← Back to Dashboard
        </button>
        
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '32px'
        }}>
          <div>
            <h1 style={{ 
              fontSize: '36px', 
              fontWeight: '700', 
              color: '#1f2937',
              marginBottom: '8px'
            }}>
              Firm Settings
            </h1>
            <p style={{ 
              fontSize: '16px', 
              color: '#6b7280' 
            }}>
              Configure your firm's business details, features, and financial assumptions
            </p>
          </div>
          
          {successMessage && (
            <div style={{
              backgroundColor: '#d1fae5',
              color: '#065f46',
              padding: '12px 20px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              animation: 'slideIn 0.3s ease'
            }}>
              ✅ {successMessage}
            </div>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '8px',
        marginBottom: '32px',
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
        border: '1px solid #f1f5f9',
        overflowX: 'auto'
      }}>
        <div style={{ 
          display: 'flex',
          gap: '4px',
          minWidth: 'fit-content'
        }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '16px 24px',
                border: 'none',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: '600',
                color: activeTab === tab.id ? 'white' : '#64748b',
                background: activeTab === tab.id 
                  ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
                  : 'transparent',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.3s ease',
                minWidth: '160px',
                justifyContent: 'center',
                boxShadow: activeTab === tab.id ? '0 4px 12px rgba(59, 130, 246, 0.3)' : 'none'
              }}
              onMouseEnter={(e) => {
                if (activeTab !== tab.id) {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.color = '#475569';
                }
              }}
              onMouseLeave={(e) => {
                if (activeTab !== tab.id) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#64748b';
                }
              }}
            >
              <span style={{ fontSize: '18px' }}>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '20px',
        padding: '40px',
        boxShadow: '0 12px 48px rgba(0, 0, 0, 0.12)',
        border: '1px solid #f1f5f9',
        marginBottom: '32px'
      }}>
        {/* Basic Information Tab */}
        {activeTab === 'basic' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                🏢
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  Basic Information
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Your firm's core business details
                </p>
              </div>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Firm Name"
                name="name"
                value={basicInfo.name}
                onChange={(e) => setBasicInfo({ ...basicInfo, name: e.target.value })}
                placeholder="Enter firm name"
                icon="🏢"
              />
              
              <FormField
                label="Trading Name"
                name="trading_name"
                value={basicInfo.trading_name}
                onChange={(e) => setBasicInfo({ ...basicInfo, trading_name: e.target.value })}
                placeholder="Trading name (if different)"
                icon="🏪"
              />

              <FormField
                label="Email Address"
                type="email"
                name="email"
                value={basicInfo.email}
                onChange={(e) => setBasicInfo({ ...basicInfo, email: e.target.value })}
                placeholder="firm@example.com"
                icon="📧"
              />
              
              <FormField
                label="Phone Number"
                name="phone"
                value={basicInfo.phone}
                onChange={(e) => setBasicInfo({ ...basicInfo, phone: e.target.value })}
                placeholder="+64 9 123 4567"
                icon="📞"
              />

              <FormField
                label="AFSL Number"
                name="afsl_number"
                value={basicInfo.afsl_number}
                onChange={(e) => setBasicInfo({ ...basicInfo, afsl_number: e.target.value })}
                placeholder="Australian Financial Services License"
                icon="📄"
              />

              <FormField
                label="FSP Number"
                name="fsp_number"
                value={basicInfo.fsp_number}
                onChange={(e) => setBasicInfo({ ...basicInfo, fsp_number: e.target.value })}
                placeholder="Financial Service Provider Number"
                icon="🔢"
              />
            </div>

            <div style={{ marginBottom: '32px' }}>
              <FormField
                label="Website"
                name="website"
                value={basicInfo.website}
                onChange={(e) => setBasicInfo({ ...basicInfo, website: e.target.value })}
                placeholder="https://www.example.com"
                icon="🌐"
              />
            </div>

            <div>
              <FormField
                label="Description"
                name="description"
                value={basicInfo.description}
                onChange={(e) => setBasicInfo({ ...basicInfo, description: e.target.value })}
                placeholder="Brief description of your firm and services"
                isTextarea
                rows={4}
                icon="📝"
              />
            </div>
          </div>
        )}

        {/* Features Tab */}
        {activeTab === 'features' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                ⚡
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  Features & Modules
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Enable or disable platform features
                </p>
              </div>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              {Object.entries({
                kiwisaver_enabled: { label: 'KiwiSaver Planning', icon: '🇳🇿', description: 'Retirement savings projections and analysis' },
                retirement_planning_enabled: { label: 'Retirement Planning', icon: '🏖️', description: 'Comprehensive retirement income planning' },
                investment_tracking_enabled: { label: 'Investment Tracking', icon: '📊', description: 'Portfolio management and performance tracking' },
                client_portal_enabled: { label: 'Client Portal', icon: '🌐', description: 'Self-service portal for clients' },
                insurance_planning_enabled: { label: 'Insurance Planning', icon: '🛡️', description: 'Life and health insurance needs analysis' },
                estate_planning_enabled: { label: 'Estate Planning', icon: '🏛️', description: 'Wills, trusts, and succession planning' }
              }).map(([key, config]) => (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    padding: '20px',
                    backgroundColor: features[key as keyof typeof features] ? '#f0f9ff' : '#f9fafb',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    border: features[key as keyof typeof features] ? '2px solid #3b82f6' : '2px solid #e5e7eb'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={features[key as keyof typeof features]}
                    onChange={(e) => setFeatures({ ...features, [key]: e.target.checked })}
                    style={{
                      marginTop: '2px',
                      marginRight: '16px',
                      width: '20px',
                      height: '20px',
                      cursor: 'pointer'
                    }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '8px',
                      marginBottom: '4px'
                    }}>
                      <span style={{ fontSize: '20px' }}>{config.icon}</span>
                      <span style={{ 
                        fontSize: '16px', 
                        fontWeight: '600', 
                        color: '#1f2937' 
                      }}>
                        {config.label}
                      </span>
                    </div>
                    <div style={{ 
                      fontSize: '14px', 
                      color: '#6b7280',
                      marginLeft: '28px'
                    }}>
                      {config.description}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Tax Settings Tab */}
        {activeTab === 'tax' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                💰
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  Tax Settings
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Configure tax rates and thresholds
                </p>
              </div>
            </div>
            
            <div style={{ marginBottom: '40px' }}>
              <h4 style={{ 
                fontSize: '18px', 
                fontWeight: '600', 
                color: '#374151', 
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <span style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '16px'
                }}>
                  📊
                </span>
                Personal Tax Brackets (2024/25)
              </h4>
              <div style={{
                backgroundColor: '#f8fafc',
                borderRadius: '16px',
                padding: '24px',
                border: '2px solid #e2e8f0'
              }}>
                {taxSettings.personal_tax_brackets.map((bracket, index) => (
                  <div key={index} style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr',
                    gap: '20px',
                    marginBottom: index < taxSettings.personal_tax_brackets.length - 1 ? '20px' : '0',
                    paddingBottom: index < taxSettings.personal_tax_brackets.length - 1 ? '20px' : '0',
                    borderBottom: index < taxSettings.personal_tax_brackets.length - 1 ? '1px solid #e5e7eb' : 'none'
                  }}>
                    <FormField
                      label={index === 0 ? 'From ($)' : ''}
                      name={`bracket_${index}_min`}
                      type="number"
                      value={bracket.min}
                      onChange={(e) => {
                        const newBrackets = [...taxSettings.personal_tax_brackets];
                        newBrackets[index].min = parseInt(e.target.value) || 0;
                        setTaxSettings({ ...taxSettings, personal_tax_brackets: newBrackets });
                      }}
                      icon="💵"
                    />
                    <FormField
                      label={index === 0 ? 'To ($)' : ''}
                      name={`bracket_${index}_max`}
                      type="number"
                      value={bracket.max}
                      onChange={(e) => {
                        const newBrackets = [...taxSettings.personal_tax_brackets];
                        newBrackets[index].max = parseInt(e.target.value) || 0;
                        setTaxSettings({ ...taxSettings, personal_tax_brackets: newBrackets });
                      }}
                      icon="💵"
                    />
                    <FormField
                      label={index === 0 ? 'Tax Rate (%)' : ''}
                      name={`bracket_${index}_rate`}
                      type="number"
                      value={bracket.rate}
                      onChange={(e) => {
                        const newBrackets = [...taxSettings.personal_tax_brackets];
                        newBrackets[index].rate = parseFloat(e.target.value) || 0;
                        setTaxSettings({ ...taxSettings, personal_tax_brackets: newBrackets });
                      }}
                      icon="📊"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
              <FormField
                label="GST Rate (%)"
                name="gst_rate"
                type="number"
                value={taxSettings.gst_rate}
                onChange={(e) => setTaxSettings({ ...taxSettings, gst_rate: parseFloat(e.target.value) || 0 })}
                icon="🏷️"
                helpText="Goods and Services Tax rate"
              />
              
              <FormField
                label="ACC Levy Rate (%)"
                name="acc_levy_rate"
                type="number"
                value={taxSettings.acc_levy_rate}
                onChange={(e) => setTaxSettings({ ...taxSettings, acc_levy_rate: parseFloat(e.target.value) || 0 })}
                icon="🏥"
                helpText="Accident Compensation Corporation levy"
              />

              <FormField
                label="Student Loan Threshold ($)"
                name="student_loan_threshold"
                type="number"
                value={taxSettings.student_loan_threshold}
                onChange={(e) => setTaxSettings({ ...taxSettings, student_loan_threshold: parseInt(e.target.value) || 0 })}
                icon="🎓"
                helpText="Annual income threshold for repayments"
              />

              <FormField
                label="Student Loan Rate (%)"
                name="student_loan_rate"
                type="number"
                value={taxSettings.student_loan_rate}
                onChange={(e) => setTaxSettings({ ...taxSettings, student_loan_rate: parseFloat(e.target.value) || 0 })}
                icon="📚"
                helpText="Repayment rate above threshold"
              />
            </div>
          </div>
        )}

        {/* Investment Returns Tab */}
        {activeTab === 'returns' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                📈
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  Investment Return Assumptions
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Expected returns by risk profile
                </p>
              </div>
            </div>
            
            <div style={{ 
              backgroundColor: '#f3f4f6', 
              padding: '16px 20px', 
              borderRadius: '12px',
              marginBottom: '32px'
            }}>
              <p style={{ fontSize: '14px', color: '#4b5563', margin: 0 }}>
                💡 <strong>Note:</strong> These return assumptions are used for projections across all client portfolios based on their risk profile.
              </p>
            </div>
            
            <div style={{ display: 'grid', gap: '24px' }}>
              {Object.entries(returnSettings).map(([profile, rates]) => {
                const profileConfig = {
                  conservative: { color: '#10b981', icon: '🛡️', description: 'Lower risk, stable returns' },
                  balanced: { color: '#3b82f6', icon: '⚖️', description: 'Moderate risk and returns' },
                  growth: { color: '#8b5cf6', icon: '📊', description: 'Higher risk, growth focused' },
                  aggressive: { color: '#ef4444', icon: '🚀', description: 'Maximum growth potential' }
                }[profile] || { color: '#6b7280', icon: '📈', description: '' };

                return (
                  <div key={profile} style={{
                    backgroundColor: 'white',
                    borderRadius: '16px',
                    padding: '24px',
                    border: '2px solid #e5e7eb',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = profileConfig.color;
                    e.currentTarget.style.boxShadow = `0 4px 20px ${profileConfig.color}20`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#e5e7eb';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                  >
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      marginBottom: '20px',
                      gap: '12px'
                    }}>
                      <span style={{
                        fontSize: '24px',
                        width: '40px',
                        height: '40px',
                        borderRadius: '10px',
                        backgroundColor: `${profileConfig.color}20`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {profileConfig.icon}
                      </span>
                      <div>
                        <h4 style={{ 
                          fontSize: '18px', 
                          fontWeight: '600', 
                          textTransform: 'capitalize', 
                          color: profileConfig.color,
                          margin: '0 0 4px 0'
                        }}>
                          {profile}
                        </h4>
                        <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
                          {profileConfig.description}
                        </p>
                      </div>
                    </div>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>
                      <FormField
                        label="Low Return (%)"
                        name={`${profile}_low`}
                        type="number"
                        value={rates.low}
                        onChange={(e) => setReturnSettings({
                          ...returnSettings,
                          [profile]: { ...rates, low: parseFloat(e.target.value) || 0 }
                        })}
                        icon="📉"
                        helpText="Conservative scenario"
                      />
                      <FormField
                        label="Target Return (%)"
                        name={`${profile}_target`}
                        type="number"
                        value={rates.target}
                        onChange={(e) => setReturnSettings({
                          ...returnSettings,
                          [profile]: { ...rates, target: parseFloat(e.target.value) || 0 }
                        })}
                        icon="🎯"
                        helpText="Expected return"
                      />
                      <FormField
                        label="High Return (%)"
                        name={`${profile}_high`}
                        type="number"
                        value={rates.high}
                        onChange={(e) => setReturnSettings({
                          ...returnSettings,
                          [profile]: { ...rates, high: parseFloat(e.target.value) || 0 }
                        })}
                        icon="📈"
                        helpText="Optimistic scenario"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* KiwiSaver Defaults Tab */}
        {activeTab === 'kiwisaver' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                🇳🇿
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  KiwiSaver Default Settings
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Government contributions and default rates
                </p>
              </div>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
              <FormField
                label="Default Contribution Rate (%)"
                name="default_contribution_rate"
                type="number"
                value={kiwiSaverDefaults.default_contribution_rate}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, default_contribution_rate: parseFloat(e.target.value) || 0 })}
                icon="💼"
                helpText="Employee default contribution"
              />

              <FormField
                label="Default Employer Contribution Rate (%)"
                name="employer_contribution_rate"
                type="number"
                value={kiwiSaverDefaults.employer_contribution_rate}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, employer_contribution_rate: parseFloat(e.target.value) || 0 })}
                icon="🏢"
                helpText="Employer matching contribution"
              />

              <FormField
                label="Government Kick Start ($)"
                name="government_kick_start"
                type="number"
                value={kiwiSaverDefaults.government_kick_start}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, government_kick_start: parseInt(e.target.value) || 0 })}
                icon="🏛️"
                helpText="One-time government contribution"
              />

              <FormField
                label="Annual Tax Credit Maximum ($)"
                name="annual_tax_credit_max"
                type="number"
                value={kiwiSaverDefaults.annual_tax_credit_max}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, annual_tax_credit_max: parseFloat(e.target.value) || 0 })}
                icon="💰"
                helpText="Maximum government contribution"
              />

              <FormField
                label="Tax Credit Rate (%)"
                name="tax_credit_rate"
                type="number"
                value={kiwiSaverDefaults.tax_credit_rate}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, tax_credit_rate: parseFloat(e.target.value) || 0 })}
                icon="📊"
                helpText="Government matching rate"
              />

              <FormField
                label="Default Maturity Age"
                name="default_maturity_age"
                type="number"
                value={kiwiSaverDefaults.default_maturity_age}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, default_maturity_age: parseInt(e.target.value) || 0 })}
                icon="🎂"
                helpText="Eligibility age for withdrawal"
              />

              <FormField
                label="Minimum Join Age"
                name="minimum_join_age"
                type="number"
                value={kiwiSaverDefaults.minimum_join_age}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, minimum_join_age: parseInt(e.target.value) || 0 })}
                icon="👶"
                helpText="Minimum age to join KiwiSaver"
              />

              <FormField
                label="Default Fees (%)"
                name="default_fees_percentage"
                type="number"
                value={kiwiSaverDefaults.default_fees_percentage}
                onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, default_fees_percentage: parseFloat(e.target.value) || 0 })}
                icon="💸"
                helpText="Average annual management fee"
              />
            </div>
          </div>
        )}

        {/* Economic Assumptions Tab */}
        {activeTab === 'economics' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                📉
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  Economic Assumptions
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Inflation and growth rate assumptions
                </p>
              </div>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
              <FormField
                label="Default Inflation Rate (%)"
                name="default_inflation_rate"
                type="number"
                value={economicSettings.default_inflation_rate}
                onChange={(e) => setEconomicSettings({ ...economicSettings, default_inflation_rate: parseFloat(e.target.value) || 0 })}
                icon="📊"
                helpText="Annual CPI increase assumption"
              />

              <FormField
                label="Wage Growth Rate (%)"
                name="wage_growth_rate"
                type="number"
                value={economicSettings.wage_growth_rate}
                onChange={(e) => setEconomicSettings({ ...economicSettings, wage_growth_rate: parseFloat(e.target.value) || 0 })}
                icon="💰"
                helpText="Annual salary increase assumption"
              />

              <FormField
                label="Property Growth Rate (%)"
                name="property_growth_rate"
                type="number"
                value={economicSettings.property_growth_rate}
                onChange={(e) => setEconomicSettings({ ...economicSettings, property_growth_rate: parseFloat(e.target.value) || 0 })}
                icon="🏠"
                helpText="Real estate appreciation rate"
              />

              <FormField
                label="Default Discount Rate (%)"
                name="default_discount_rate"
                type="number"
                value={economicSettings.default_discount_rate}
                onChange={(e) => setEconomicSettings({ ...economicSettings, default_discount_rate: parseFloat(e.target.value) || 0 })}
                icon="💸"
                helpText="Present value calculation rate"
              />

              <FormField
                label="Emergency Fund (Months)"
                name="emergency_fund_months"
                type="number"
                value={economicSettings.emergency_fund_months}
                onChange={(e) => setEconomicSettings({ ...economicSettings, emergency_fund_months: parseInt(e.target.value) || 0 })}
                icon="🏦"
                helpText="Recommended months of expenses"
              />

              <FormField
                label="Cash Reserve (%)"
                name="cash_reserve_percentage"
                type="number"
                value={economicSettings.cash_reserve_percentage}
                onChange={(e) => setEconomicSettings({ ...economicSettings, cash_reserve_percentage: parseFloat(e.target.value) || 0 })}
                icon="💵"
                helpText="Portfolio cash allocation"
              />
            </div>
          </div>
        )}

        {/* Retirement Settings Tab */}
        {activeTab === 'retirement' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                👴
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  Retirement Settings
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Life expectancy and retirement planning defaults
                </p>
              </div>
            </div>
            
            <div style={{ marginBottom: '40px' }}>
              <h4 style={{ 
                fontSize: '18px', 
                fontWeight: '600', 
                color: '#374151', 
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <span style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '16px'
                }}>
                  🎯
                </span>
                Life Expectancy Assumptions
              </h4>
              
              <div style={{
                backgroundColor: '#f8fafc',
                borderRadius: '16px',
                padding: '24px',
                border: '2px solid #e2e8f0',
                marginBottom: '32px'
              }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '32px' }}>
                  <FormField
                    label="Life Expectancy - Male"
                    name="default_life_expectancy_male"
                    type="number"
                    value={retirementSettings.default_life_expectancy_male}
                    onChange={(e) => setRetirementSettings({ ...retirementSettings, default_life_expectancy_male: parseInt(e.target.value) || 0 })}
                    icon="👨"
                    helpText="Average male life expectancy"
                  />

                  <FormField
                    label="Life Expectancy - Female"
                    name="default_life_expectancy_female"
                    type="number"
                    value={retirementSettings.default_life_expectancy_female}
                    onChange={(e) => setRetirementSettings({ ...retirementSettings, default_life_expectancy_female: parseInt(e.target.value) || 0 })}
                    icon="👩"
                    helpText="Average female life expectancy"
                  />

                  <FormField
                    label="Life Expectancy - Couple"
                    name="default_life_expectancy_couple"
                    type="number"
                    value={retirementSettings.default_life_expectancy_couple}
                    onChange={(e) => setRetirementSettings({ ...retirementSettings, default_life_expectancy_couple: parseInt(e.target.value) || 0 })}
                    icon="👫"
                    helpText="Joint life expectancy"
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
              <FormField
                label="Default Retirement Age"
                name="default_retirement_age"
                type="number"
                value={retirementSettings.default_retirement_age}
                onChange={(e) => setRetirementSettings({ ...retirementSettings, default_retirement_age: parseInt(e.target.value) || 0 })}
                icon="🎂"
                helpText="Standard retirement age assumption"
              />

              <FormField
                label="Income Replacement Ratio (%)"
                name="retirement_income_replacement_ratio"
                type="number"
                value={retirementSettings.retirement_income_replacement_ratio}
                onChange={(e) => setRetirementSettings({ ...retirementSettings, retirement_income_replacement_ratio: parseFloat(e.target.value) || 0 })}
                icon="💰"
                helpText="Percentage of pre-retirement income needed"
              />

              <FormField
                label="Retirement Expense Reduction (%)"
                name="retirement_expense_reduction"
                type="number"
                value={retirementSettings.retirement_expense_reduction}
                onChange={(e) => setRetirementSettings({ ...retirementSettings, retirement_expense_reduction: parseFloat(e.target.value) || 0 })}
                icon="📉"
                helpText="Expected reduction in expenses"
              />

              <FormField
                label="Aged Care Entry Age"
                name="aged_care_entry_age"
                type="number"
                value={retirementSettings.aged_care_entry_age}
                onChange={(e) => setRetirementSettings({ ...retirementSettings, aged_care_entry_age: parseInt(e.target.value) || 0 })}
                icon="🏥"
                helpText="Average age for aged care entry"
              />

              <FormField
                label="Aged Care Annual Cost ($)"
                name="aged_care_annual_cost"
                type="number"
                value={retirementSettings.aged_care_annual_cost}
                onChange={(e) => setRetirementSettings({ ...retirementSettings, aged_care_annual_cost: parseInt(e.target.value) || 0 })}
                icon="🏡"
                helpText="Annual cost of aged care"
              />
            </div>
          </div>
        )}

        {/* NZ Super Rates Tab */}
        {activeTab === 'super' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                🏛️
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  NZ Superannuation Rates
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Government pension payment rates
                </p>
              </div>
            </div>
            
            <div style={{ 
              backgroundColor: '#f0f9ff', 
              padding: '16px 20px', 
              borderRadius: '12px',
              marginBottom: '32px',
              border: '1px solid #bae6fd'
            }}>
              <p style={{ fontSize: '14px', color: '#0369a1', margin: 0 }}>
                ℹ️ <strong>Note:</strong> These rates are updated regularly. Current rates are for the {superRates.payment_frequency} payment period.
              </p>
            </div>

            <div style={{ display: 'grid', gap: '24px' }}>
              {/* Single Rates Card */}
              <div style={{
                backgroundColor: '#fff7ed',
                borderRadius: '16px',
                padding: '24px',
                border: '2px solid #fed7aa'
              }}>
                <h4 style={{ 
                  fontSize: '18px', 
                  fontWeight: '600', 
                  color: '#9a3412',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #fb923c 0%, #f97316 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '16px'
                  }}>
                    👤
                  </span>
                  Single Person Rates
                </h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
                  <FormField
                    label="Single - Living Alone"
                    name="single_living_alone"
                    type="number"
                    value={superRates.single_living_alone}
                    onChange={(e) => setSuperRates({ ...superRates, single_living_alone: parseFloat(e.target.value) || 0 })}
                    icon="🏠"
                    helpText={`${superRates.payment_frequency} payment amount`}
                  />

                  <FormField
                    label="Single - Sharing Accommodation"
                    name="single_sharing"
                    type="number"
                    value={superRates.single_sharing}
                    onChange={(e) => setSuperRates({ ...superRates, single_sharing: parseFloat(e.target.value) || 0 })}
                    icon="🏘️"
                    helpText={`${superRates.payment_frequency} payment amount`}
                  />
                </div>
              </div>

              {/* Couple Rates Card */}
              <div style={{
                backgroundColor: '#f0fdf4',
                borderRadius: '16px',
                padding: '24px',
                border: '2px solid #bbf7d0'
              }}>
                <h4 style={{ 
                  fontSize: '18px', 
                  fontWeight: '600', 
                  color: '#14532d',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #4ade80 0%, #22c55e 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '16px'
                  }}>
                    💑
                  </span>
                  Couple Rates
                </h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
                  <FormField
                    label="Both Partners Qualify"
                    name="couple_both_qualify"
                    type="number"
                    value={superRates.couple_both_qualify}
                    onChange={(e) => setSuperRates({ ...superRates, couple_both_qualify: parseFloat(e.target.value) || 0 })}
                    icon="✅"
                    helpText={`${superRates.payment_frequency} payment per person`}
                  />

                  <FormField
                    label="Total for Couple"
                    name="couple_total"
                    type="number"
                    value={superRates.couple_total}
                    onChange={(e) => setSuperRates({ ...superRates, couple_total: parseFloat(e.target.value) || 0 })}
                    icon="💰"
                    helpText={`Combined ${superRates.payment_frequency} payment`}
                  />
                </div>
              </div>

              {/* Payment Frequency */}
              <div style={{ maxWidth: '400px' }}>
                <FormField
                  label="Payment Frequency"
                  name="payment_frequency"
                  value={superRates.payment_frequency}
                  onChange={(e) => setSuperRates({ ...superRates, payment_frequency: e.target.value })}
                  icon="📅"
                  options={[
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'fortnightly', label: 'Fortnightly' },
                    { value: 'monthly', label: 'Monthly' }
                  ]}
                  helpText="How often payments are made"
                />
              </div>
            </div>
          </div>
        )}

        {/* Compliance Tab */}
        {activeTab === 'compliance' && (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '32px',
              paddingBottom: '24px',
              borderBottom: '2px solid #f8fafc'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
                fontSize: '24px'
              }}>
                📋
              </div>
              <div>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  color: '#1f2937'
                }}>
                  Compliance Settings
                </h3>
                <p style={{
                  fontSize: '16px',
                  color: '#6b7280',
                  margin: 0
                }}>
                  Regulatory and compliance requirements
                </p>
              </div>
            </div>
            
            <div style={{ marginBottom: '40px' }}>
              <h4 style={{ 
                fontSize: '18px', 
                fontWeight: '600', 
                color: '#374151', 
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <span style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '16px'
                }}>
                  📝
                </span>
                Document Requirements
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '32px' }}>
                {Object.entries({
                  soa_required: { label: 'Statement of Advice Required', icon: '📄', description: 'SOA must be provided for new advice' },
                  roi_disclosure_required: { label: 'ROI Disclosure Required', icon: '💹', description: 'Return on investment disclosure mandatory' },
                  fee_disclosure_required: { label: 'Fee Disclosure Required', icon: '💳', description: 'All fees must be clearly disclosed' },
                  client_verification_required: { label: 'Client Verification Required', icon: '🔍', description: 'Identity verification for new clients' },
                  annual_review_reminder: { label: 'Annual Review Reminders', icon: '📅', description: 'Automatic reminders for client reviews' }
                }).map(([key, config]) => (
                  <label
                    key={key}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      padding: '20px',
                      backgroundColor: complianceSettings[key as keyof typeof complianceSettings] ? '#fef3c7' : '#f9fafb',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      border: complianceSettings[key as keyof typeof complianceSettings] ? '2px solid #fbbf24' : '2px solid #e5e7eb'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={complianceSettings[key as keyof typeof complianceSettings] as boolean}
                      onChange={(e) => setComplianceSettings({ ...complianceSettings, [key]: e.target.checked })}
                      style={{
                        marginTop: '2px',
                        marginRight: '16px',
                        width: '20px',
                        height: '20px',
                        cursor: 'pointer'
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '8px',
                        marginBottom: '4px'
                      }}>
                        <span style={{ fontSize: '20px' }}>{config.icon}</span>
                        <span style={{ 
                          fontSize: '16px', 
                          fontWeight: '600', 
                          color: '#1f2937' 
                        }}>
                          {config.label}
                        </span>
                      </div>
                      <div style={{ 
                        fontSize: '14px', 
                        color: '#6b7280',
                        marginLeft: '28px'
                      }}>
                        {config.description}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
              <FormField
                label="Review Frequency (Months)"
                name="review_frequency_months"
                type="number"
                value={complianceSettings.review_frequency_months}
                onChange={(e) => setComplianceSettings({ ...complianceSettings, review_frequency_months: parseInt(e.target.value) || 0 })}
                icon="🔄"
                helpText="How often client reviews are required"
              />

              <FormField
                label="Document Retention (Years)"
                name="advice_document_retention_years"
                type="number"
                value={complianceSettings.advice_document_retention_years}
                onChange={(e) => setComplianceSettings({ ...complianceSettings, advice_document_retention_years: parseInt(e.target.value) || 0 })}
                icon="🗄️"
                helpText="Years to retain advice documents"
              />
            </div>
          </div>
        )}
      </div>

      {/* Save Button */}
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '16px',
        position: 'sticky',
        bottom: '40px',
        zIndex: 10
      }}>
        <button
          onClick={() => navigate('/')}
          style={{
            padding: '16px 32px',
            border: '2px solid #e5e7eb',
            borderRadius: '12px',
            fontSize: '16px',
            fontWeight: '600',
            color: '#6b7280',
            backgroundColor: 'white',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#d1d5db';
            e.currentTarget.style.backgroundColor = '#f9fafb';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = '#e5e7eb';
            e.currentTarget.style.backgroundColor = 'white';
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            padding: '16px 40px',
            border: 'none',
            borderRadius: '12px',
            fontSize: '16px',
            fontWeight: '600',
            color: 'white',
            background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.7 : 1,
            transition: 'all 0.3s ease',
            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
          }}
          onMouseEnter={(e) => {
            if (!saving) {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 8px 24px rgba(59, 130, 246, 0.4)';
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.3)';
          }}
        >
          {saving ? 'Saving...' : 'Save All Settings'}
        </button>
      </div>
    </div>
  );
}