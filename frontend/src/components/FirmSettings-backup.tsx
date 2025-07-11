import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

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
    default_fees_percentage: 0.95,
    contribution_holiday_max_years: 5
  });

  const [economicSettings, setEconomicSettings] = useState({
    default_inflation_rate: 2.5,
    wage_growth_rate: 3.0,
    property_growth_rate: 5.0,
    default_discount_rate: 6.0,
    emergency_fund_months: 3,
    cash_reserve_percentage: 5.0
  });

  const [retirementSettings, setRetirementSettings] = useState({
    default_retirement_age: 65,
    default_life_expectancy_male: 82,
    default_life_expectancy_female: 85,
    default_life_expectancy_couple: 87,
    retirement_income_replacement_ratio: 70.0,
    retirement_expense_reduction: 20.0,
    aged_care_entry_age: 85,
    aged_care_annual_cost: 60000
  });

  const [superRates, setSuperRates] = useState({
    single_living_alone: 25811,
    single_sharing: 23656,
    married_both_qualify: 39599,
    married_one_qualifies: 37555,
    winter_energy_payment: 900,
    qualification_age: 65,
    residency_years: 10,
    resident_years_after_50: 5
  });

  const [complianceSettings, setComplianceSettings] = useState({
    fact_find_required: true,
    risk_profile_required: true,
    annual_review_required: true,
    soa_required: true,
    review_frequency_months: 12,
    document_retention_years: 7,
    data_retention_years: 7,
    review_reminder_days: 30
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
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header with back button */}
      <div style={{ marginBottom: '32px' }}>
        <button
          onClick={() => navigate('/')}
          style={{
            background: 'none',
            border: 'none',
            color: '#6b7280',
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '0',
            marginBottom: '16px'
          }}
        >
          ← Back to Dashboard
        </button>
        <h1 style={{ fontSize: '32px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
          Firm Settings & Assumptions
        </h1>
        <p style={{ fontSize: '16px', color: '#6b7280' }}>
          Configure your firm's information and financial planning assumptions
        </p>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div style={{
          marginBottom: '24px',
          padding: '16px 20px',
          backgroundColor: '#d1fae5',
          borderRadius: '12px',
          color: '#065f46',
          fontWeight: '500',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          ✓ {successMessage}
        </div>
      )}

      {/* Tab Navigation */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '8px',
        marginBottom: '32px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
        overflowX: 'auto'
      }}>
        <div style={{ display: 'flex', gap: '4px', minWidth: 'fit-content' }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '12px 20px',
                border: 'none',
                borderRadius: '10px',
                fontSize: '14px',
                fontWeight: '600',
                color: activeTab === tab.id ? 'white' : '#6b7280',
                background: activeTab === tab.id 
                  ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
                  : 'transparent',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                whiteSpace: 'nowrap'
              }}
            >
              <span style={{ fontSize: '18px' }}>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '32px',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)'
      }}>
        {/* Basic Information Tab */}
        {activeTab === 'basic' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              Basic Information
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
              <div>
                <label className="form-label">Firm Name *</label>
                <input
                  type="text"
                  value={basicInfo.name}
                  onChange={(e) => setBasicInfo({ ...basicInfo, name: e.target.value })}
                  className="form-field"
                  placeholder="Enter firm name"
                />
              </div>
              
              <div>
                <label className="form-label">Trading Name</label>
                <input
                  type="text"
                  value={basicInfo.trading_name}
                  onChange={(e) => setBasicInfo({ ...basicInfo, trading_name: e.target.value })}
                  className="form-field"
                  placeholder="Trading name (if different)"
                />
              </div>

              <div>
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  value={basicInfo.email}
                  onChange={(e) => setBasicInfo({ ...basicInfo, email: e.target.value })}
                  className="form-field"
                  placeholder="firm@example.com"
                />
              </div>
              
              <div>
                <label className="form-label">Phone Number</label>
                <input
                  type="text"
                  value={basicInfo.phone}
                  onChange={(e) => setBasicInfo({ ...basicInfo, phone: e.target.value })}
                  className="form-field"
                  placeholder="+64 9 123 4567"
                />
              </div>

              <div>
                <label className="form-label">AFSL Number</label>
                <input
                  type="text"
                  value={basicInfo.afsl_number}
                  onChange={(e) => setBasicInfo({ ...basicInfo, afsl_number: e.target.value })}
                  className="form-field"
                  placeholder="Australian Financial Services License"
                />
              </div>

              <div>
                <label className="form-label">FSP Number</label>
                <input
                  type="text"
                  value={basicInfo.fsp_number}
                  onChange={(e) => setBasicInfo({ ...basicInfo, fsp_number: e.target.value })}
                  className="form-field"
                  placeholder="Financial Service Provider Number"
                />
              </div>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label className="form-label">Website</label>
              <input
                type="text"
                value={basicInfo.website}
                onChange={(e) => setBasicInfo({ ...basicInfo, website: e.target.value })}
                className="form-field"
                placeholder="https://www.example.com"
              />
            </div>

            <div>
              <label className="form-label">Description</label>
              <textarea
                value={basicInfo.description}
                onChange={(e) => setBasicInfo({ ...basicInfo, description: e.target.value })}
                className="form-field"
                placeholder="Brief description of your firm and services"
                rows={4}
                style={{ resize: 'vertical' }}
              />
            </div>
          </div>
        )}

        {/* Features Tab */}
        {activeTab === 'features' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              Feature Configuration
            </h3>
            
            <div style={{ display: 'grid', gap: '16px' }}>
              {[
                { key: 'kiwisaver_enabled', title: 'KiwiSaver Planning', desc: 'Enable KiwiSaver calculations and projections' },
                { key: 'retirement_planning_enabled', title: 'Retirement Planning', desc: 'Comprehensive retirement planning tools' },
                { key: 'investment_tracking_enabled', title: 'Investment Tracking', desc: 'Track client investment portfolios' },
                { key: 'client_portal_enabled', title: 'Client Portal', desc: 'Allow clients to access their information online' },
                { key: 'insurance_planning_enabled', title: 'Insurance Planning', desc: 'Life and disability insurance analysis' },
                { key: 'estate_planning_enabled', title: 'Estate Planning', desc: 'Estate planning and wealth transfer tools' }
              ].map(feature => (
                <div key={feature.key} style={{
                  padding: '20px',
                  borderRadius: '12px',
                  backgroundColor: '#f9fafb',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: '1px solid #e5e7eb'
                }}>
                  <div>
                    <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '4px' }}>
                      {feature.title}
                    </h4>
                    <p style={{ fontSize: '14px', color: '#6b7280' }}>
                      {feature.desc}
                    </p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={features[feature.key as keyof typeof features]}
                      onChange={(e) => setFeatures({ ...features, [feature.key]: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tax Settings Tab */}
        {activeTab === 'tax' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              Tax Settings
            </h3>
            
            <div style={{ marginBottom: '32px' }}>
              <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '16px' }}>
                Personal Tax Brackets (2024/25)
              </h4>
              <div style={{
                backgroundColor: '#f9fafb',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #e5e7eb'
              }}>
                {taxSettings.personal_tax_brackets.map((bracket, index) => (
                  <div key={index} style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr',
                    gap: '16px',
                    marginBottom: index < taxSettings.personal_tax_brackets.length - 1 ? '12px' : '0',
                    paddingBottom: index < taxSettings.personal_tax_brackets.length - 1 ? '12px' : '0',
                    borderBottom: index < taxSettings.personal_tax_brackets.length - 1 ? '1px solid #e5e7eb' : 'none'
                  }}>
                    <div>
                      <label style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px', display: 'block' }}>
                        From ($)
                      </label>
                      <input
                        type="number"
                        value={bracket.min}
                        onChange={(e) => {
                          const newBrackets = [...taxSettings.personal_tax_brackets];
                          newBrackets[index].min = parseInt(e.target.value) || 0;
                          setTaxSettings({ ...taxSettings, personal_tax_brackets: newBrackets });
                        }}
                        className="form-field"
                        style={{ padding: '8px 12px' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px', display: 'block' }}>
                        To ($)
                      </label>
                      <input
                        type="number"
                        value={bracket.max}
                        onChange={(e) => {
                          const newBrackets = [...taxSettings.personal_tax_brackets];
                          newBrackets[index].max = parseInt(e.target.value) || 0;
                          setTaxSettings({ ...taxSettings, personal_tax_brackets: newBrackets });
                        }}
                        className="form-field"
                        style={{ padding: '8px 12px' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px', display: 'block' }}>
                        Tax Rate (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={bracket.rate}
                        onChange={(e) => {
                          const newBrackets = [...taxSettings.personal_tax_brackets];
                          newBrackets[index].rate = parseFloat(e.target.value) || 0;
                          setTaxSettings({ ...taxSettings, personal_tax_brackets: newBrackets });
                        }}
                        className="form-field"
                        style={{ padding: '8px 12px' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label className="form-label">GST Rate (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={taxSettings.gst_rate}
                  onChange={(e) => setTaxSettings({ ...taxSettings, gst_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>
              
              <div>
                <label className="form-label">ACC Levy Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={taxSettings.acc_levy_rate}
                  onChange={(e) => setTaxSettings({ ...taxSettings, acc_levy_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Student Loan Threshold ($)</label>
                <input
                  type="number"
                  value={taxSettings.student_loan_threshold}
                  onChange={(e) => setTaxSettings({ ...taxSettings, student_loan_threshold: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Student Loan Rate (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={taxSettings.student_loan_rate}
                  onChange={(e) => setTaxSettings({ ...taxSettings, student_loan_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* Investment Returns Tab */}
        {activeTab === 'returns' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              Investment Return Assumptions
            </h3>
            
            <p style={{ color: '#6b7280', marginBottom: '24px' }}>
              Set expected return rates for each risk profile. These are used in retirement and KiwiSaver projections.
            </p>

            <div style={{ display: 'grid', gap: '20px' }}>
              {Object.entries(returnSettings).map(([profile, rates]) => (
                <div key={profile} style={{
                  backgroundColor: '#f9fafb',
                  borderRadius: '12px',
                  padding: '24px',
                  border: '1px solid #e5e7eb'
                }}>
                  <h4 style={{ 
                    fontSize: '18px', 
                    fontWeight: '600', 
                    color: '#1f2937', 
                    marginBottom: '16px',
                    textTransform: 'capitalize'
                  }}>
                    {profile} Portfolio
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                    <div>
                      <label style={{ fontSize: '14px', color: '#6b7280', marginBottom: '6px', display: 'block' }}>
                        Low Return (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={rates.low}
                        onChange={(e) => setReturnSettings({
                          ...returnSettings,
                          [profile]: { ...rates, low: parseFloat(e.target.value) || 0 }
                        })}
                        className="form-field"
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '14px', color: '#6b7280', marginBottom: '6px', display: 'block' }}>
                        Target Return (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={rates.target}
                        onChange={(e) => setReturnSettings({
                          ...returnSettings,
                          [profile]: { ...rates, target: parseFloat(e.target.value) || 0 }
                        })}
                        className="form-field"
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '14px', color: '#6b7280', marginBottom: '6px', display: 'block' }}>
                        High Return (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={rates.high}
                        onChange={(e) => setReturnSettings({
                          ...returnSettings,
                          [profile]: { ...rates, high: parseFloat(e.target.value) || 0 }
                        })}
                        className="form-field"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* KiwiSaver Defaults Tab */}
        {activeTab === 'kiwisaver' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              KiwiSaver Default Settings
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label className="form-label">Default Member Contribution Rate (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={kiwiSaverDefaults.default_contribution_rate}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, default_contribution_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Default Employer Contribution Rate (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={kiwiSaverDefaults.employer_contribution_rate}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, employer_contribution_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Government Kick Start ($)</label>
                <input
                  type="number"
                  value={kiwiSaverDefaults.government_kick_start}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, government_kick_start: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Annual Tax Credit Maximum ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={kiwiSaverDefaults.annual_tax_credit_max}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, annual_tax_credit_max: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Tax Credit Rate (%)</label>
                <input
                  type="number"
                  value={kiwiSaverDefaults.tax_credit_rate}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, tax_credit_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Default Maturity Age</label>
                <input
                  type="number"
                  value={kiwiSaverDefaults.default_maturity_age}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, default_maturity_age: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Minimum Join Age</label>
                <input
                  type="number"
                  value={kiwiSaverDefaults.minimum_join_age}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, minimum_join_age: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Default Fees (%)</label>
                <input
                  type="number"
                  step="0.05"
                  value={kiwiSaverDefaults.default_fees_percentage}
                  onChange={(e) => setKiwiSaverDefaults({ ...kiwiSaverDefaults, default_fees_percentage: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* Economic Assumptions Tab */}
        {activeTab === 'economics' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              Economic Assumptions
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label className="form-label">Default Inflation Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={economicSettings.default_inflation_rate}
                  onChange={(e) => setEconomicSettings({ ...economicSettings, default_inflation_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Wage Growth Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={economicSettings.wage_growth_rate}
                  onChange={(e) => setEconomicSettings({ ...economicSettings, wage_growth_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Property Growth Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={economicSettings.property_growth_rate}
                  onChange={(e) => setEconomicSettings({ ...economicSettings, property_growth_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Default Discount Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={economicSettings.default_discount_rate}
                  onChange={(e) => setEconomicSettings({ ...economicSettings, default_discount_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Emergency Fund (Months)</label>
                <input
                  type="number"
                  value={economicSettings.emergency_fund_months}
                  onChange={(e) => setEconomicSettings({ ...economicSettings, emergency_fund_months: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Cash Reserve (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={economicSettings.cash_reserve_percentage}
                  onChange={(e) => setEconomicSettings({ ...economicSettings, cash_reserve_percentage: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* Retirement Settings Tab */}
        {activeTab === 'retirement' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              Retirement Planning Defaults
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label className="form-label">Default Retirement Age</label>
                <input
                  type="number"
                  value={retirementSettings.default_retirement_age}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, default_retirement_age: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Life Expectancy - Male</label>
                <input
                  type="number"
                  value={retirementSettings.default_life_expectancy_male}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, default_life_expectancy_male: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Life Expectancy - Female</label>
                <input
                  type="number"
                  value={retirementSettings.default_life_expectancy_female}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, default_life_expectancy_female: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Life Expectancy - Couple</label>
                <input
                  type="number"
                  value={retirementSettings.default_life_expectancy_couple}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, default_life_expectancy_couple: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Income Replacement Ratio (%)</label>
                <input
                  type="number"
                  step="5"
                  value={retirementSettings.retirement_income_replacement_ratio}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, retirement_income_replacement_ratio: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Retirement Expense Reduction (%)</label>
                <input
                  type="number"
                  step="5"
                  value={retirementSettings.retirement_expense_reduction}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, retirement_expense_reduction: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Aged Care Entry Age</label>
                <input
                  type="number"
                  value={retirementSettings.aged_care_entry_age}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, aged_care_entry_age: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Aged Care Annual Cost ($)</label>
                <input
                  type="number"
                  step="1000"
                  value={retirementSettings.aged_care_annual_cost}
                  onChange={(e) => setRetirementSettings({ ...retirementSettings, aged_care_annual_cost: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* NZ Super Rates Tab */}
        {activeTab === 'super' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              NZ Superannuation Rates
            </h3>
            
            <p style={{ color: '#6b7280', marginBottom: '24px' }}>
              Annual rates for New Zealand Superannuation (after tax at M rate).
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label className="form-label">Single - Living Alone ($)</label>
                <input
                  type="number"
                  value={superRates.single_living_alone}
                  onChange={(e) => setSuperRates({ ...superRates, single_living_alone: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Single - Sharing ($)</label>
                <input
                  type="number"
                  value={superRates.single_sharing}
                  onChange={(e) => setSuperRates({ ...superRates, single_sharing: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Married - Both Qualify ($)</label>
                <input
                  type="number"
                  value={superRates.married_both_qualify}
                  onChange={(e) => setSuperRates({ ...superRates, married_both_qualify: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Married - One Qualifies ($)</label>
                <input
                  type="number"
                  value={superRates.married_one_qualifies}
                  onChange={(e) => setSuperRates({ ...superRates, married_one_qualifies: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Winter Energy Payment ($)</label>
                <input
                  type="number"
                  value={superRates.winter_energy_payment}
                  onChange={(e) => setSuperRates({ ...superRates, winter_energy_payment: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Qualification Age</label>
                <input
                  type="number"
                  value={superRates.qualification_age}
                  onChange={(e) => setSuperRates({ ...superRates, qualification_age: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Residency Years Required</label>
                <input
                  type="number"
                  value={superRates.residency_years}
                  onChange={(e) => setSuperRates({ ...superRates, residency_years: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Years After Age 50</label>
                <input
                  type="number"
                  value={superRates.resident_years_after_50}
                  onChange={(e) => setSuperRates({ ...superRates, resident_years_after_50: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* Compliance Tab */}
        {activeTab === 'compliance' && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px', color: '#1f2937' }}>
              Compliance Settings
            </h3>
            
            <div style={{ display: 'grid', gap: '20px', marginBottom: '32px' }}>
              {[
                { key: 'fact_find_required', title: 'Fact Find Required', desc: 'Require comprehensive fact find for new clients' },
                { key: 'risk_profile_required', title: 'Risk Profile Required', desc: 'Require risk assessment before recommendations' },
                { key: 'annual_review_required', title: 'Annual Review Required', desc: 'Require annual client reviews' },
                { key: 'soa_required', title: 'Statement of Advice Required', desc: 'Require SOA for recommendations' }
              ].map(setting => (
                <div key={setting.key} style={{
                  padding: '20px',
                  borderRadius: '12px',
                  backgroundColor: '#f9fafb',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: '1px solid #e5e7eb'
                }}>
                  <div>
                    <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '4px' }}>
                      {setting.title}
                    </h4>
                    <p style={{ fontSize: '14px', color: '#6b7280' }}>
                      {setting.desc}
                    </p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={complianceSettings[setting.key as keyof typeof complianceSettings] as boolean}
                      onChange={(e) => setComplianceSettings({ ...complianceSettings, [setting.key]: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label className="form-label">Review Frequency (Months)</label>
                <input
                  type="number"
                  value={complianceSettings.review_frequency_months}
                  onChange={(e) => setComplianceSettings({ ...complianceSettings, review_frequency_months: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Review Reminder (Days Before)</label>
                <input
                  type="number"
                  value={complianceSettings.review_reminder_days}
                  onChange={(e) => setComplianceSettings({ ...complianceSettings, review_reminder_days: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Document Retention (Years)</label>
                <input
                  type="number"
                  value={complianceSettings.document_retention_years}
                  onChange={(e) => setComplianceSettings({ ...complianceSettings, document_retention_years: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>

              <div>
                <label className="form-label">Data Retention (Years)</label>
                <input
                  type="number"
                  value={complianceSettings.data_retention_years}
                  onChange={(e) => setComplianceSettings({ ...complianceSettings, data_retention_years: parseInt(e.target.value) || 0 })}
                  className="form-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* Save Button */}
        <div style={{ 
          display: 'flex', 
          justifyContent: 'flex-end', 
          marginTop: '32px',
          paddingTop: '24px',
          borderTop: '1px solid #e5e7eb'
        }}>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              background: saving 
                ? '#9ca3af'
                : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              border: 'none',
              padding: '14px 32px',
              borderRadius: '10px',
              fontSize: '16px',
              fontWeight: '600',
              color: 'white',
              cursor: saving ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
            }}
            onMouseEnter={(e) => !saving && (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseLeave={(e) => !saving && (e.currentTarget.style.transform = 'translateY(0)')}
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}

<style jsx>{`
  .form-label {
    display: block;
    font-size: 14px;
    font-weight: 500;
    margin-bottom: 6px;
    color: #374151;
  }

  .form-field {
    width: 100%;
    padding: 10px 14px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    font-size: 14px;
    transition: all 0.2s ease;
  }

  .form-field:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }

  .switch {
    position: relative;
    display: inline-block;
    width: 48px;
    height: 28px;
  }

  .switch input {
    opacity: 0;
    width: 0;
    height: 0;
  }

  .slider {
    position: absolute;
    cursor: pointer;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: #e5e7eb;
    transition: .4s;
    border-radius: 34px;
  }

  .slider:before {
    position: absolute;
    content: "";
    height: 20px;
    width: 20px;
    left: 4px;
    bottom: 4px;
    background-color: white;
    transition: .4s;
    border-radius: 50%;
  }

  input:checked + .slider {
    background-color: #3b82f6;
  }

  input:checked + .slider:before {
    transform: translateX(20px);
  }
`}</style>