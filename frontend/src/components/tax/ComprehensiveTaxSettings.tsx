import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import FormField from '../FormField';

interface ESCTRate {
  income_from: number;
  income_to: number;
  rate: number;
}

interface TaxSettings {
  id?: number;
  gst_rate: number;
  gst_on_percentage_of_fee: number;
  student_loan_threshold: number;
  student_loan_repayment_rate: number;
  trust_tax_rate: number;
  minor_beneficiary_tax_rate: number;
  esct_rates: ESCTRate[];
  fif_tax_rate: number;
  withholding_tax_rate: number;
}

export default function ComprehensiveTaxSettings() {
  const { token } = useAuth();
  const [settings, setSettings] = useState<TaxSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  
  const [formData, setFormData] = useState<TaxSettings>({
    gst_rate: 15.0,
    gst_on_percentage_of_fee: 70.0,
    student_loan_threshold: 22828,
    student_loan_repayment_rate: 12.0,
    trust_tax_rate: 33.0,
    minor_beneficiary_tax_rate: 33.0,
    esct_rates: [
      { income_from: 0, income_to: 16800, rate: 10.5 },
      { income_from: 16801, income_to: 57600, rate: 17.5 },
      { income_from: 57601, income_to: 84000, rate: 30 },
      { income_from: 84001, income_to: 216000, rate: 33 },
      { income_from: 216001, income_to: 999999999, rate: 39 }
    ],
    fif_tax_rate: 5.0,
    withholding_tax_rate: 33.0
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:8002/api/tax/settings', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSettings(response.data);
      setFormData(response.data);
    } catch (error: any) {
      if (error.response?.status === 404) {
        // No settings exist yet, use defaults
        setSettings(null);
      } else {
        console.error('Error fetching tax settings:', error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      if (settings?.id) {
        await axios.put(`http://localhost:8002/api/tax/settings/${settings.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post('http://localhost:8002/api/tax/settings', formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      await fetchSettings();
      setEditMode(false);
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Error saving tax settings');
    } finally {
      setSaving(false);
    }
  };

  const updateESCTRate = (index: number, field: keyof ESCTRate, value: number) => {
    const newRates = [...formData.esct_rates];
    newRates[index] = { ...newRates[index], [field]: value };
    setFormData({ ...formData, esct_rates: newRates });
  };

  const addESCTRate = () => {
    const lastRate = formData.esct_rates[formData.esct_rates.length - 1];
    setFormData({
      ...formData,
      esct_rates: [
        ...formData.esct_rates,
        { income_from: lastRate.income_to + 1, income_to: lastRate.income_to + 50000, rate: lastRate.rate }
      ]
    });
  };

  const removeESCTRate = (index: number) => {
    if (formData.esct_rates.length <= 1) return;
    setFormData({
      ...formData,
      esct_rates: formData.esct_rates.filter((_, i) => i !== index)
    });
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', margin: 0 }}>Comprehensive Tax Settings</h2>
        {!editMode && (
          <button
            onClick={() => setEditMode(true)}
            className="btn btn-primary"
          >
            {settings ? 'Edit Settings' : 'Configure Settings'}
          </button>
        )}
      </div>

      {!editMode && settings ? (
        // View Mode
        <div>
          <div style={{ display: 'grid', gap: '24px' }}>
            {/* GST Settings */}
            <div style={{ backgroundColor: '#f8fafc', padding: '20px', borderRadius: '8px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>
                GST Settings
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>GST Rate:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>{settings.gst_rate}%</span>
                </div>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>GST on % of Fee:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>{settings.gst_on_percentage_of_fee}%</span>
                </div>
              </div>
            </div>

            {/* Student Loan Settings */}
            <div style={{ backgroundColor: '#f8fafc', padding: '20px', borderRadius: '8px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>
                Student Loan Settings
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Threshold:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>${settings.student_loan_threshold.toLocaleString()}</span>
                </div>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Repayment Rate:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>{settings.student_loan_repayment_rate}%</span>
                </div>
              </div>
            </div>

            {/* Trust Tax Settings */}
            <div style={{ backgroundColor: '#f8fafc', padding: '20px', borderRadius: '8px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>
                Trust Tax Settings
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Trust Tax Rate:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>{settings.trust_tax_rate}%</span>
                </div>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Minor Beneficiary Rate:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>{settings.minor_beneficiary_tax_rate}%</span>
                </div>
              </div>
            </div>

            {/* Investment Tax Settings */}
            <div style={{ backgroundColor: '#f8fafc', padding: '20px', borderRadius: '8px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>
                Investment Tax Settings
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>FIF Tax Rate:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>{settings.fif_tax_rate}%</span>
                </div>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Withholding Tax Rate:</span>
                  <span style={{ fontSize: '16px', fontWeight: '500', marginLeft: '8px' }}>{settings.withholding_tax_rate}%</span>
                </div>
              </div>
            </div>

            {/* ESCT Rates */}
            <div style={{ backgroundColor: '#f8fafc', padding: '20px', borderRadius: '8px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>
                ESCT Rates (Employer Superannuation Contribution Tax)
              </h3>
              <table style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '8px', fontSize: '14px', color: '#6b7280' }}>Income From</th>
                    <th style={{ textAlign: 'left', padding: '8px', fontSize: '14px', color: '#6b7280' }}>Income To</th>
                    <th style={{ textAlign: 'left', padding: '8px', fontSize: '14px', color: '#6b7280' }}>Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.esct_rates.map((rate, index) => (
                    <tr key={index}>
                      <td style={{ padding: '8px' }}>${rate.income_from.toLocaleString()}</td>
                      <td style={{ padding: '8px' }}>${rate.income_to.toLocaleString()}</td>
                      <td style={{ padding: '8px' }}>{rate.rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        // Edit Mode
        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gap: '32px' }}>
            {/* GST Settings */}
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>GST Settings</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <FormField
                  label="GST Rate (%)"
                  name="gst_rate"
                  type="number"
                  step="0.1"
                  value={formData.gst_rate}
                  onChange={(e) => setFormData({ ...formData, gst_rate: parseFloat(e.target.value) || 0 })}
                  icon="📊"
                  required
                />
                <FormField
                  label="GST on Percentage of Fee (%)"
                  name="gst_on_percentage_of_fee"
                  type="number"
                  step="0.1"
                  value={formData.gst_on_percentage_of_fee}
                  onChange={(e) => setFormData({ ...formData, gst_on_percentage_of_fee: parseFloat(e.target.value) || 0 })}
                  icon="📊"
                  helpText="Percentage of fees subject to GST"
                  required
                />
              </div>
            </div>

            {/* Student Loan Settings */}
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Student Loan Settings</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <FormField
                  label="Annual Income Threshold ($)"
                  name="student_loan_threshold"
                  type="number"
                  value={formData.student_loan_threshold}
                  onChange={(e) => setFormData({ ...formData, student_loan_threshold: parseFloat(e.target.value) || 0 })}
                  icon="📚"
                  required
                />
                <FormField
                  label="Repayment Rate (%)"
                  name="student_loan_repayment_rate"
                  type="number"
                  step="0.1"
                  value={formData.student_loan_repayment_rate}
                  onChange={(e) => setFormData({ ...formData, student_loan_repayment_rate: parseFloat(e.target.value) || 0 })}
                  icon="📊"
                  helpText="Rate above threshold"
                  required
                />
              </div>
            </div>

            {/* Trust Tax Settings */}
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Trust Tax Settings</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <FormField
                  label="Trust Tax Rate (%)"
                  name="trust_tax_rate"
                  type="number"
                  step="0.1"
                  value={formData.trust_tax_rate}
                  onChange={(e) => setFormData({ ...formData, trust_tax_rate: parseFloat(e.target.value) || 0 })}
                  icon="⚙️"
                  required
                />
                <FormField
                  label="Minor Beneficiary Tax Rate (%)"
                  name="minor_beneficiary_tax_rate"
                  type="number"
                  step="0.1"
                  value={formData.minor_beneficiary_tax_rate}
                  onChange={(e) => setFormData({ ...formData, minor_beneficiary_tax_rate: parseFloat(e.target.value) || 0 })}
                  icon="👥"
                  helpText="Tax rate for beneficiaries under 16"
                  required
                />
              </div>
            </div>

            {/* Investment Tax Settings */}
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Investment Tax Settings</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <FormField
                  label="FIF Tax Rate (%)"
                  name="fif_tax_rate"
                  type="number"
                  step="0.1"
                  value={formData.fif_tax_rate}
                  onChange={(e) => setFormData({ ...formData, fif_tax_rate: parseFloat(e.target.value) || 0 })}
                  icon="📈"
                  helpText="Foreign Investment Fund deemed rate"
                  required
                />
                <FormField
                  label="Withholding Tax Rate (%)"
                  name="withholding_tax_rate"
                  type="number"
                  step="0.1"
                  value={formData.withholding_tax_rate}
                  onChange={(e) => setFormData({ ...formData, withholding_tax_rate: parseFloat(e.target.value) || 0 })}
                  icon="💰"
                  helpText="Default withholding tax rate"
                  required
                />
              </div>
            </div>

            {/* ESCT Rates */}
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>
                ESCT Rates (Employer Superannuation Contribution Tax)
              </h3>
              <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '8px' }}>
                {formData.esct_rates.map((rate, index) => (
                  <div key={index} style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr auto',
                    gap: '16px',
                    marginBottom: '16px',
                    alignItems: 'end'
                  }}>
                    <FormField
                      label={index === 0 ? 'Income From ($)' : ''}
                      type="number"
                      value={rate.income_from}
                      onChange={(e) => updateESCTRate(index, 'income_from', parseInt(e.target.value) || 0)}
                    />
                    <FormField
                      label={index === 0 ? 'Income To ($)' : ''}
                      type="number"
                      value={rate.income_to}
                      onChange={(e) => updateESCTRate(index, 'income_to', parseInt(e.target.value) || 0)}
                    />
                    <FormField
                      label={index === 0 ? 'Rate (%)' : ''}
                      type="number"
                      step="0.1"
                      value={rate.rate}
                      onChange={(e) => updateESCTRate(index, 'rate', parseFloat(e.target.value) || 0)}
                    />
                    {formData.esct_rates.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeESCTRate(index)}
                        className="btn btn-sm btn-outline-danger"
                        style={{ height: 'fit-content' }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addESCTRate}
                  className="btn btn-sm btn-outline-primary"
                >
                  + Add ESCT Rate
                </button>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '32px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => {
                setEditMode(false);
                if (settings) setFormData(settings);
              }}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}