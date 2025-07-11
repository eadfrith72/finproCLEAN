import React, { useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

interface FirmRegistrationData {
  // Firm Information
  firm_name: string;
  trading_name: string;
  phone: string;
  email: string;
  website: string;
  afsl_number: string;
  fsp_number: string;
  abn: string;
  
  // Address Information
  street_address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  
  // Admin User Information
  first_name: string;
  last_name: string;
  preferred_name: string;
  admin_email: string;
  password: string;
  confirm_password: string;
  job_title: string;
  admin_phone: string;
  
  // Agreement
  accept_terms: boolean;
  accept_privacy: boolean;
  marketing_consent: boolean;
  
  // Features
  features: {
    kiwisaver_enabled: boolean;
    retirement_planning_enabled: boolean;
    investment_tracking_enabled: boolean;
    client_portal_enabled: boolean;
  };
}

const FirmRegistrationWizard: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { register } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);

  const [formData, setFormData] = useState<FirmRegistrationData>({
    firm_name: '',
    trading_name: '',
    phone: '',
    email: '',
    website: '',
    afsl_number: '',
    fsp_number: '',
    abn: '',
    street_address: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'New Zealand',
    first_name: '',
    last_name: '',
    preferred_name: '',
    admin_email: '',
    password: '',
    confirm_password: '',
    job_title: '',
    admin_phone: '',
    accept_terms: false,
    accept_privacy: false,
    marketing_consent: false,
    features: {
      kiwisaver_enabled: true,
      retirement_planning_enabled: true,
      investment_tracking_enabled: false,
      client_portal_enabled: false
    }
  });

  const steps = [
    { id: 1, title: 'Firm Information', description: 'Basic business details' },
    { id: 2, title: 'Contact Details', description: 'Address and contact information' },
    { id: 3, title: 'Admin User', description: 'Primary administrator account' },
    { id: 4, title: 'Features', description: 'Select your features' },
    { id: 5, title: 'Review', description: 'Confirm your registration' }
  ];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      if (name.startsWith('features.')) {
        const featureName = name.split('.')[1];
        setFormData(prev => ({
          ...prev,
          features: {
            ...prev.features,
            [featureName]: checked
          }
        }));
      } else {
        setFormData(prev => ({
          ...prev,
          [name]: checked
        }));
      }
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};

    switch (step) {
      case 1:
        if (!formData.firm_name.trim()) newErrors.firm_name = 'Firm name is required';
        if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
        if (!formData.email.trim()) newErrors.email = 'Email is required';
        if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
          newErrors.email = 'Please enter a valid email address';
        }
        break;
      
      case 2:
        if (!formData.street_address.trim()) newErrors.street_address = 'Street address is required';
        if (!formData.city.trim()) newErrors.city = 'City is required';
        if (!formData.state.trim()) newErrors.state = 'State is required';
        if (!formData.postal_code.trim()) newErrors.postal_code = 'Postal code is required';
        break;
      
      case 3:
        if (!formData.first_name.trim()) newErrors.first_name = 'First name is required';
        if (!formData.last_name.trim()) newErrors.last_name = 'Last name is required';
        if (!formData.admin_email.trim()) newErrors.admin_email = 'Email is required';
        if (formData.admin_email && !/\S+@\S+\.\S+/.test(formData.admin_email)) {
          newErrors.admin_email = 'Please enter a valid email address';
        }
        if (!formData.password.trim()) newErrors.password = 'Password is required';
        if (formData.password.length < 8) newErrors.password = 'Password must be at least 8 characters';
        if (formData.password !== formData.confirm_password) {
          newErrors.confirm_password = 'Passwords do not match';
        }
        break;
      
      case 5:
        if (!formData.accept_terms) newErrors.accept_terms = 'You must accept the terms and conditions';
        if (!formData.accept_privacy) newErrors.accept_privacy = 'You must accept the privacy policy';
        break;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, steps.length));
    }
  };

  const prevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateStep(5)) return;

    setIsSubmitting(true);
    try {
      await register({
        firm_name: formData.firm_name,
        trading_name: formData.trading_name,
        phone: formData.phone,
        afsl_number: formData.afsl_number,
        fsp_number: formData.fsp_number,
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.admin_email,
        password: formData.password,
        confirm_password: formData.confirm_password,
        accept_terms: formData.accept_terms
      });
      
      navigate('/registration-success');
    } catch (error: any) {
      setErrors({ submit: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputStyle = {
    width: '100%',
    maxWidth: '100%',
    padding: '12px 16px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
    fontFamily: 'inherit',
    background: 'white',
    boxSizing: 'border-box' as const,
    transition: 'border-color 0.2s ease',
  };

  const errorInputStyle = {
    ...inputStyle,
    borderColor: '#ef4444',
    background: '#fef2f2'
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
                Firm Information
              </h2>
              <p style={{ color: '#6b7280', fontSize: '16px' }}>
                Let's start with your business details
              </p>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Firm Name *
                </label>
                <input
                  type="text"
                  name="firm_name"
                  value={formData.firm_name}
                  onChange={handleInputChange}
                  style={errors.firm_name ? errorInputStyle : inputStyle}
                  placeholder="Enter your firm name"
                />
                {errors.firm_name && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.firm_name}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Trading Name
                </label>
                <input
                  type="text"
                  name="trading_name"
                  value={formData.trading_name}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="Trading name (if different)"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Phone Number *
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  style={errors.phone ? errorInputStyle : inputStyle}
                  placeholder="+64 21 123 4567"
                />
                {errors.phone && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.phone}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Business Email *
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  style={errors.email ? errorInputStyle : inputStyle}
                  placeholder="info@yourfirm.co.nz"
                />
                {errors.email && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.email}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Website
                </label>
                <input
                  type="url"
                  name="website"
                  value={formData.website}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="https://yourfirm.co.nz"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  ABN
                </label>
                <input
                  type="text"
                  name="abn"
                  value={formData.abn}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="12 345 678 901"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  AFSL Number
                </label>
                <input
                  type="text"
                  name="afsl_number"
                  value={formData.afsl_number}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="123456"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  FSP Number
                </label>
                <input
                  type="text"
                  name="fsp_number"
                  value={formData.fsp_number}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="FSP123456"
                />
              </div>
            </div>
          </div>
        );
      
      case 2:
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
                Contact Details
              </h2>
              <p style={{ color: '#6b7280', fontSize: '16px' }}>
                Where is your firm located?
              </p>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Street Address *
                </label>
                <input
                  type="text"
                  name="street_address"
                  value={formData.street_address}
                  onChange={handleInputChange}
                  style={errors.street_address ? errorInputStyle : inputStyle}
                  placeholder="123 Main Street"
                />
                {errors.street_address && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.street_address}
                  </p>
                )}
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    City *
                  </label>
                  <input
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    style={errors.city ? errorInputStyle : inputStyle}
                    placeholder="Auckland"
                  />
                  {errors.city && (
                    <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                      {errors.city}
                    </p>
                  )}
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    State/Region *
                  </label>
                  <select
                    name="state"
                    value={formData.state}
                    onChange={handleInputChange}
                    style={errors.state ? errorInputStyle : inputStyle}
                  >
                    <option value="">Select state/region</option>
                    <option value="Northland">Northland</option>
                    <option value="Auckland">Auckland</option>
                    <option value="Waikato">Waikato</option>
                    <option value="Bay of Plenty">Bay of Plenty</option>
                    <option value="Gisborne">Gisborne</option>
                    <option value="Hawke's Bay">Hawke's Bay</option>
                    <option value="Taranaki">Taranaki</option>
                    <option value="Manawatu-Wanganui">Manawatu-Wanganui</option>
                    <option value="Wellington">Wellington</option>
                    <option value="Tasman">Tasman</option>
                    <option value="Nelson">Nelson</option>
                    <option value="Marlborough">Marlborough</option>
                    <option value="West Coast">West Coast</option>
                    <option value="Canterbury">Canterbury</option>
                    <option value="Otago">Otago</option>
                    <option value="Southland">Southland</option>
                  </select>
                  {errors.state && (
                    <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                      {errors.state}
                    </p>
                  )}
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    Postal Code *
                  </label>
                  <input
                    type="text"
                    name="postal_code"
                    value={formData.postal_code}
                    onChange={handleInputChange}
                    style={errors.postal_code ? errorInputStyle : inputStyle}
                    placeholder="1010"
                  />
                  {errors.postal_code && (
                    <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                      {errors.postal_code}
                    </p>
                  )}
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    Country
                  </label>
                  <select
                    name="country"
                    value={formData.country}
                    onChange={handleInputChange}
                    style={inputStyle}
                  >
                    <option value="New Zealand">New Zealand</option>
                    <option value="Australia">Australia</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        );
      
      case 3:
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
                Admin User Account
              </h2>
              <p style={{ color: '#6b7280', fontSize: '16px' }}>
                Create your administrator account
              </p>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  First Name *
                </label>
                <input
                  type="text"
                  name="first_name"
                  value={formData.first_name}
                  onChange={handleInputChange}
                  style={errors.first_name ? errorInputStyle : inputStyle}
                  placeholder="John"
                />
                {errors.first_name && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.first_name}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Last Name *
                </label>
                <input
                  type="text"
                  name="last_name"
                  value={formData.last_name}
                  onChange={handleInputChange}
                  style={errors.last_name ? errorInputStyle : inputStyle}
                  placeholder="Smith"
                />
                {errors.last_name && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.last_name}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Preferred Name
                </label>
                <input
                  type="text"
                  name="preferred_name"
                  value={formData.preferred_name}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="Johnny"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Job Title
                </label>
                <input
                  type="text"
                  name="job_title"
                  value={formData.job_title}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="Financial Adviser"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Email Address *
                </label>
                <input
                  type="email"
                  name="admin_email"
                  value={formData.admin_email}
                  onChange={handleInputChange}
                  style={errors.admin_email ? errorInputStyle : inputStyle}
                  placeholder="john@yourfirm.co.nz"
                />
                {errors.admin_email && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.admin_email}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="admin_phone"
                  value={formData.admin_phone}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="+64 21 123 4567"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Password *
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  style={errors.password ? errorInputStyle : inputStyle}
                  placeholder="Enter secure password"
                />
                {errors.password && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.password}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Confirm Password *
                </label>
                <input
                  type="password"
                  name="confirm_password"
                  value={formData.confirm_password}
                  onChange={handleInputChange}
                  style={errors.confirm_password ? errorInputStyle : inputStyle}
                  placeholder="Confirm your password"
                />
                {errors.confirm_password && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.confirm_password}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      
      case 4:
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
                Select Features
              </h2>
              <p style={{ color: '#6b7280', fontSize: '16px' }}>
                Choose which features you'd like to enable
              </p>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: 'white',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    name="features.kiwisaver_enabled"
                    checked={formData.features.kiwisaver_enabled}
                    onChange={handleInputChange}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                      KiwiSaver Planning
                    </h3>
                    <p style={{ color: '#6b7280', fontSize: '14px', margin: 0 }}>
                      Complete KiwiSaver analysis and projections
                    </p>
                  </div>
                </div>
              </div>
              
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: 'white',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    name="features.retirement_planning_enabled"
                    checked={formData.features.retirement_planning_enabled}
                    onChange={handleInputChange}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                      Retirement Planning
                    </h3>
                    <p style={{ color: '#6b7280', fontSize: '14px', margin: 0 }}>
                      Comprehensive retirement planning tools
                    </p>
                  </div>
                </div>
              </div>
              
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: 'white',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    name="features.investment_tracking_enabled"
                    checked={formData.features.investment_tracking_enabled}
                    onChange={handleInputChange}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                      Investment Tracking
                    </h3>
                    <p style={{ color: '#6b7280', fontSize: '14px', margin: 0 }}>
                      Track and monitor client investments
                    </p>
                  </div>
                </div>
              </div>
              
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: 'white',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    name="features.client_portal_enabled"
                    checked={formData.features.client_portal_enabled}
                    onChange={handleInputChange}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                      Client Portal
                    </h3>
                    <p style={{ color: '#6b7280', fontSize: '14px', margin: 0 }}>
                      Give clients access to their information
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      
      case 5:
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
                Review & Confirm
              </h2>
              <p style={{ color: '#6b7280', fontSize: '16px' }}>
                Please review your information before registering
              </p>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: '#f9fafb'
              }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
                  Firm Information
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <strong>Firm Name:</strong> {formData.firm_name}
                  </div>
                  <div>
                    <strong>Trading Name:</strong> {formData.trading_name || 'Not provided'}
                  </div>
                  <div>
                    <strong>Phone:</strong> {formData.phone}
                  </div>
                  <div>
                    <strong>Email:</strong> {formData.email}
                  </div>
                </div>
              </div>
              
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: '#f9fafb'
              }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
                  Address
                </h3>
                <div>
                  {formData.street_address}<br />
                  {formData.city}, {formData.state} {formData.postal_code}<br />
                  {formData.country}
                </div>
              </div>
              
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: '#f9fafb'
              }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
                  Administrator
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <strong>Name:</strong> {formData.first_name} {formData.last_name}
                  </div>
                  <div>
                    <strong>Email:</strong> {formData.admin_email}
                  </div>
                </div>
              </div>
              
              <div style={{ 
                padding: '20px', 
                border: '2px solid #e5e7eb', 
                borderRadius: '12px', 
                background: '#f9fafb'
              }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
                  Features
                </h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                  {formData.features.kiwisaver_enabled && (
                    <span style={{ 
                      padding: '4px 12px', 
                      background: '#10b981', 
                      color: 'white', 
                      borderRadius: '20px',
                      fontSize: '12px'
                    }}>
                      KiwiSaver Planning
                    </span>
                  )}
                  {formData.features.retirement_planning_enabled && (
                    <span style={{ 
                      padding: '4px 12px', 
                      background: '#10b981', 
                      color: 'white', 
                      borderRadius: '20px',
                      fontSize: '12px'
                    }}>
                      Retirement Planning
                    </span>
                  )}
                  {formData.features.investment_tracking_enabled && (
                    <span style={{ 
                      padding: '4px 12px', 
                      background: '#10b981', 
                      color: 'white', 
                      borderRadius: '20px',
                      fontSize: '12px'
                    }}>
                      Investment Tracking
                    </span>
                  )}
                  {formData.features.client_portal_enabled && (
                    <span style={{ 
                      padding: '4px 12px', 
                      background: '#10b981', 
                      color: 'white', 
                      borderRadius: '20px',
                      fontSize: '12px'
                    }}>
                      Client Portal
                    </span>
                  )}
                </div>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    name="accept_terms"
                    checked={formData.accept_terms}
                    onChange={handleInputChange}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <label style={{ fontSize: '14px', color: '#374151' }}>
                    I accept the <a href="/terms" style={{ color: '#3b82f6' }}>Terms and Conditions</a> *
                  </label>
                </div>
                {errors.accept_terms && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.accept_terms}
                  </p>
                )}
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    name="accept_privacy"
                    checked={formData.accept_privacy}
                    onChange={handleInputChange}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <label style={{ fontSize: '14px', color: '#374151' }}>
                    I accept the <a href="/privacy" style={{ color: '#3b82f6' }}>Privacy Policy</a> *
                  </label>
                </div>
                {errors.accept_privacy && (
                  <p style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px' }}>
                    {errors.accept_privacy}
                  </p>
                )}
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    name="marketing_consent"
                    checked={formData.marketing_consent}
                    onChange={handleInputChange}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <label style={{ fontSize: '14px', color: '#374151' }}>
                    I would like to receive marketing communications
                  </label>
                </div>
              </div>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    }}>
      <div style={{ 
        maxWidth: '800px', 
        width: '100%', 
        background: 'white', 
        borderRadius: '16px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        overflow: 'hidden'
      }}>
        {/* Progress Bar */}
        <div style={{ 
          padding: '24px 32px', 
          background: '#f9fafb',
          borderBottom: '1px solid #e5e7eb'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            {steps.map((step, index) => (
              <div key={step.id} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                <div style={{ 
                  width: '40px', 
                  height: '40px', 
                  borderRadius: '50%', 
                  background: currentStep >= step.id ? '#10b981' : '#e5e7eb',
                  color: currentStep >= step.id ? 'white' : '#6b7280',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '600',
                  fontSize: '14px'
                }}>
                  {step.id}
                </div>
                {index < steps.length - 1 && (
                  <div style={{ 
                    flex: 1, 
                    height: '2px', 
                    background: currentStep > step.id ? '#10b981' : '#e5e7eb',
                    margin: '0 8px'
                  }} />
                )}
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
              {steps[currentStep - 1].title}
            </h3>
            <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
              {steps[currentStep - 1].description}
            </p>
          </div>
        </div>
        
        {/* Form Content */}
        <form ref={formRef} onSubmit={handleSubmit} style={{ padding: '32px' }}>
          {renderStep()}
          
          {errors.submit && (
            <div style={{ 
              marginTop: '24px', 
              padding: '12px', 
              background: '#fef2f2', 
              border: '1px solid #fecaca',
              borderRadius: '8px',
              color: '#dc2626'
            }}>
              {errors.submit}
            </div>
          )}
          
          {/* Navigation Buttons */}
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            marginTop: '32px',
            paddingTop: '24px',
            borderTop: '1px solid #e5e7eb'
          }}>
            <button
              type="button"
              onClick={prevStep}
              disabled={currentStep === 1}
              style={{
                padding: '12px 24px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                background: 'white',
                color: '#6b7280',
                fontWeight: '600',
                cursor: currentStep === 1 ? 'not-allowed' : 'pointer',
                opacity: currentStep === 1 ? 0.5 : 1
              }}
            >
              Previous
            </button>
            
            {currentStep === steps.length ? (
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  padding: '12px 32px',
                  background: isSubmitting ? '#6b7280' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '600',
                  cursor: isSubmitting ? 'not-allowed' : 'pointer'
                }}
              >
                {isSubmitting ? 'Registering...' : 'Complete Registration'}
              </button>
            ) : (
              <button
                type="button"
                onClick={nextStep}
                style={{
                  padding: '12px 32px',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Next
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default FirmRegistrationWizard;