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
  const [errorMessage, setErrorMessage] = useState('');
  
  // Check if user can edit settings
  const canEditSettings = user?.role === 'super_admin' || user?.role === 'firm_admin' || user?.role === 'adviser';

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
    description: '',
    logo_url: ''
  });

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [features, setFeatures] = useState({
    kiwisaver_enabled: true,
    retirement_planning_enabled: true,
    investment_tracking_enabled: false,
    client_portal_enabled: false,
    insurance_planning_enabled: false,
    estate_planning_enabled: false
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
      const response = await axios.get(
        'http://localhost:8002/api/firm/',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      const data = response.data;
      
      // Update basic info
      setBasicInfo({
        name: data.name || '',
        trading_name: data.trading_name || '',
        email: data.email || '',
        phone: data.phone || '',
        website: data.website || '',
        afsl_number: data.afsl_number || '',
        fsp_number: data.fsp_number || '',
        description: data.description || '',
        logo_url: data.logo_url || ''
      });
      
      // Set logo preview if exists
      if (data.logo_url) {
        setLogoPreview(`http://localhost:8002${data.logo_url}`);
      }
      
      // Update features
      setFeatures(data.features || features);
      
      // Update settings
      const settings = data.settings || {};
      setKiwiSaverDefaults({
        default_contribution_rate: settings.default_kiwisaver_contribution_rate || 3.0,
        employer_contribution_rate: settings.default_employer_contribution_rate || 3.0,
        max_contribution_rate: 10.0,
        government_kick_start: 1000,
        annual_tax_credit_max: 521.43,
        tax_credit_rate: 50.0,
        default_maturity_age: 65,
        minimum_join_age: 18,
        default_fees_percentage: settings.default_kiwisaver_fees || 1.0
      });
      
      setEconomicSettings({
        default_inflation_rate: settings.default_inflation_rate || 2.5,
        wage_growth_rate: 3.0,
        property_growth_rate: 4.0,
        default_discount_rate: settings.default_discount_rate || 6.0,
        emergency_fund_months: 3,
        cash_reserve_percentage: 10.0
      });
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching firm details:', error);
      setLoading(false);
    }
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      alert('Please upload a PNG, JPG, JPEG, or SVG file.');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB.');
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Upload file
    setUploadingLogo(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(
        'http://localhost:8002/api/firm/upload-logo',
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      setBasicInfo({ ...basicInfo, logo_url: response.data.logo_url });
      setSuccessMessage('Logo uploaded successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      console.error('Error uploading logo:', error);
      alert('Failed to upload logo. Please try again.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    
    try {
      // Save basic info
      await axios.put(
        'http://localhost:8002/api/firm/basic',
        basicInfo,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // Save features
      await axios.put(
        'http://localhost:8002/api/firm/features',
        features,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // Save settings
      const settingsData = {
        default_kiwisaver_contribution_rate: kiwiSaverDefaults.default_contribution_rate,
        default_employer_contribution_rate: kiwiSaverDefaults.employer_contribution_rate,
        default_kiwisaver_fees: kiwiSaverDefaults.default_fees_percentage,
        default_inflation_rate: economicSettings.default_inflation_rate,
        default_discount_rate: economicSettings.default_discount_rate
      };
      
      await axios.put(
        'http://localhost:8002/api/firm/settings',
        settingsData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setSuccessMessage('Settings saved successfully!');
      setTimeout(() => {
        setSuccessMessage('');
      }, 3000);
    } catch (error: any) {
      console.error('Error saving settings:', error);
      if (error.response?.status === 401) {
        setErrorMessage('You do not have permission to edit firm settings. Only firm administrators can make changes.');
      } else {
        setErrorMessage('Failed to save settings. Please try again.');
      }
      setTimeout(() => setErrorMessage(''), 5000);
    } finally {
      setSaving(false);
    }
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
            {!canEditSettings && (
              <p style={{
                fontSize: '14px',
                color: '#f59e0b',
                marginTop: '8px',
                fontWeight: '500'
              }}>
                ⚠️ View-only mode: You need firm administrator permissions to edit settings
              </p>
            )}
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
          
          {errorMessage && (
            <div style={{
              backgroundColor: '#fee2e2',
              color: '#991b1b',
              padding: '12px 20px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              animation: 'slideIn 0.3s ease'
            }}>
              ❌ {errorMessage}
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
                  ? '#4f46e5'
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
                background: '#4f46e5',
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
            
            {/* Logo Upload Section */}
            <div style={{
              backgroundColor: '#f8fafc',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: '32px',
              border: '1px solid #e2e8f0'
            }}>
              <h4 style={{
                fontSize: '16px',
                fontWeight: '600',
                marginBottom: '16px',
                color: '#1f2937'
              }}>
                Firm Logo
              </h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                {/* Logo Preview */}
                <div style={{
                  width: '120px',
                  height: '120px',
                  borderRadius: '12px',
                  border: '2px dashed #cbd5e0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  backgroundColor: '#ffffff'
                }}>
                  {logoPreview ? (
                    <img 
                      src={logoPreview} 
                      alt="Firm logo" 
                      style={{ 
                        maxWidth: '100%', 
                        maxHeight: '100%',
                        objectFit: 'contain'
                      }} 
                    />
                  ) : (
                    <div style={{ textAlign: 'center', color: '#a0aec0' }}>
                      <div style={{ fontSize: '32px', marginBottom: '8px' }}>📷</div>
                      <div style={{ fontSize: '12px' }}>No logo uploaded</div>
                    </div>
                  )}
                </div>
                
                {/* Upload Controls */}
                <div style={{ flex: 1 }}>
                  <input
                    type="file"
                    id="logo-upload"
                    accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                    onChange={handleLogoUpload}
                    style={{ display: 'none' }}
                  />
                  <label
                    htmlFor="logo-upload"
                    style={{
                      display: 'inline-block',
                      padding: '10px 20px',
                      backgroundColor: uploadingLogo ? '#e2e8f0' : '#4f46e5',
                      color: uploadingLogo ? '#718096' : '#ffffff',
                      borderRadius: '8px',
                      cursor: uploadingLogo ? 'not-allowed' : 'pointer',
                      fontSize: '14px',
                      fontWeight: '600',
                      transition: 'all 0.2s',
                      marginBottom: '12px'
                    }}
                  >
                    {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                  </label>
                  <div style={{ fontSize: '13px', color: '#718096', lineHeight: '1.5' }}>
                    <div>Accepted formats: PNG, JPG, JPEG, SVG</div>
                    <div>Maximum file size: 5MB</div>
                    <div>Recommended: Square logo, at least 200x200px</div>
                  </div>
                </div>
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
                background: '#059669',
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
                background: '#4f46e5',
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
                background: '#059669',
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
                background: '#ea580c',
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
                  background: '#059669',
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
                background: '#4f46e5',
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
                    background: '#ea580c',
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
                  background: '#4f46e5',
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
          disabled={saving || !canEditSettings}
          title={!canEditSettings ? 'Only firm administrators can edit settings' : ''}
          style={{
            padding: '16px 40px',
            border: 'none',
            borderRadius: '12px',
            opacity: !canEditSettings ? 0.5 : 1,
            cursor: !canEditSettings ? 'not-allowed' : 'pointer',
            fontSize: '16px',
            fontWeight: '600',
            color: 'white',
            background: '#4f46e5',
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
          {saving ? 'Saving...' : !canEditSettings ? 'View Only (Admin Required)' : 'Save All Settings'}
        </button>
      </div>
    </div>
  );
}