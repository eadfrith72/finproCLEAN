import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import FormField from '../FormField';

interface PIERate {
  threshold: string;
  rate: number;
}

interface CorporateTaxRate {
  id: number;
  name: string;
  tax_year: number;
  country: string;
  company_tax_rate: number;
  imputation_credit_rate: number;
  resident_withholding_tax: number;
  pie_tax_rates: { [key: string]: number };
  is_active: boolean;
  is_default: boolean;
}

export default function CorporateTaxRates() {
  const { token } = useAuth();
  const [taxRates, setTaxRates] = useState<CorporateTaxRate[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingRate, setEditingRate] = useState<CorporateTaxRate | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    tax_year: new Date().getFullYear(),
    country: 'NZ',
    company_tax_rate: 28.0,
    imputation_credit_rate: 28.0,
    resident_withholding_tax: 33.0,
    pie_tax_rates: {
      "10.5": 10.5,
      "17.5": 17.5,
      "28": 28.0
    },
    is_active: true,
    is_default: false
  });

  useEffect(() => {
    fetchTaxRates();
  }, []);

  const fetchTaxRates = async () => {
    try {
      const response = await axios.get('http://localhost:8002/api/tax/corporate-rates', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTaxRates(response.data);
    } catch (error) {
      console.error('Error fetching corporate tax rates:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      if (editingRate) {
        await axios.put(`http://localhost:8002/api/tax/corporate-rates/${editingRate.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post('http://localhost:8002/api/tax/corporate-rates', formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      await fetchTaxRates();
      setShowForm(false);
      resetForm();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Error saving corporate tax rate');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (rate: CorporateTaxRate) => {
    setEditingRate(rate);
    setFormData({
      name: rate.name,
      tax_year: rate.tax_year,
      country: rate.country,
      company_tax_rate: rate.company_tax_rate,
      imputation_credit_rate: rate.imputation_credit_rate,
      resident_withholding_tax: rate.resident_withholding_tax,
      pie_tax_rates: rate.pie_tax_rates,
      is_active: rate.is_active,
      is_default: rate.is_default
    });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this corporate tax rate?')) return;
    
    try {
      await axios.delete(`http://localhost:8002/api/tax/corporate-rates/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchTaxRates();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Error deleting corporate tax rate');
    }
  };

  const resetForm = () => {
    setEditingRate(null);
    setFormData({
      name: '',
      tax_year: new Date().getFullYear(),
      country: 'NZ',
      company_tax_rate: 28.0,
      imputation_credit_rate: 28.0,
      resident_withholding_tax: 33.0,
      pie_tax_rates: {
        "10.5": 10.5,
        "17.5": 17.5,
        "28": 28.0
      },
      is_active: true,
      is_default: false
    });
  };

  const updatePIERate = (threshold: string, rate: number) => {
    setFormData({
      ...formData,
      pie_tax_rates: {
        ...formData.pie_tax_rates,
        [threshold]: rate
      }
    });
  };

  const addPIERate = () => {
    const newThreshold = prompt('Enter income threshold (e.g., "39"):');
    if (newThreshold) {
      setFormData({
        ...formData,
        pie_tax_rates: {
          ...formData.pie_tax_rates,
          [newThreshold]: 0
        }
      });
    }
  };

  const removePIERate = (threshold: string) => {
    const newRates = { ...formData.pie_tax_rates };
    delete newRates[threshold];
    setFormData({ ...formData, pie_tax_rates: newRates });
  };

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', margin: 0 }}>Corporate Tax Rates</h2>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="btn btn-primary"
        >
          + Add Corporate Tax Rate
        </button>
      </div>

      {/* Tax Rates List */}
      <div>
        {taxRates.length === 0 && (
          <div style={{
            padding: '40px',
            textAlign: 'center',
            color: '#6b7280',
            backgroundColor: '#f8fafc',
            borderRadius: '8px'
          }}>
            No corporate tax rates configured yet.
          </div>
        )}
        
        {taxRates.map((rate) => (
          <div key={rate.id} style={{
            padding: '20px',
            borderBottom: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div style={{ flex: 1 }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '4px' }}>
                {rate.name}
                {rate.is_default && (
                  <span style={{
                    marginLeft: '8px',
                    fontSize: '12px',
                    padding: '2px 8px',
                    backgroundColor: '#dbeafe',
                    color: '#1e40af',
                    borderRadius: '4px'
                  }}>
                    Default
                  </span>
                )}
              </h3>
              <div style={{ display: 'flex', gap: '24px', marginTop: '8px' }}>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Year:</span>
                  <span style={{ fontSize: '14px', fontWeight: '500', marginLeft: '4px' }}>{rate.tax_year}</span>
                </div>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Company Tax:</span>
                  <span style={{ fontSize: '14px', fontWeight: '500', marginLeft: '4px' }}>{rate.company_tax_rate}%</span>
                </div>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>RWT:</span>
                  <span style={{ fontSize: '14px', fontWeight: '500', marginLeft: '4px' }}>{rate.resident_withholding_tax}%</span>
                </div>
                <div>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>PIE Rates:</span>
                  <span style={{ fontSize: '14px', fontWeight: '500', marginLeft: '4px' }}>
                    {Object.keys(rate.pie_tax_rates).length} rates
                  </span>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => handleEdit(rate)}
                className="btn btn-sm btn-outline-primary"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(rate.id)}
                className="btn btn-sm btn-outline-danger"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Form Modal */}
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
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '32px',
            maxWidth: '700px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto'
          }}>
            <h2 style={{ fontSize: '24px', fontWeight: '600', marginBottom: '24px' }}>
              {editingRate ? 'Edit Corporate Tax Rate' : 'Add Corporate Tax Rate'}
            </h2>
            
            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
                <FormField
                  label="Name"
                  name="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
                <FormField
                  label="Tax Year"
                  name="tax_year"
                  type="number"
                  value={formData.tax_year}
                  onChange={(e) => setFormData({ ...formData, tax_year: parseInt(e.target.value) || 0 })}
                  required
                />
                <FormField
                  label="Company Tax Rate (%)"
                  name="company_tax_rate"
                  type="number"
                  step="0.1"
                  value={formData.company_tax_rate}
                  onChange={(e) => setFormData({ ...formData, company_tax_rate: parseFloat(e.target.value) || 0 })}
                  required
                />
                <FormField
                  label="Imputation Credit Rate (%)"
                  name="imputation_credit_rate"
                  type="number"
                  step="0.1"
                  value={formData.imputation_credit_rate}
                  onChange={(e) => setFormData({ ...formData, imputation_credit_rate: parseFloat(e.target.value) || 0 })}
                  required
                />
                <FormField
                  label="Resident Withholding Tax (%)"
                  name="resident_withholding_tax"
                  type="number"
                  step="0.1"
                  value={formData.resident_withholding_tax}
                  onChange={(e) => setFormData({ ...formData, resident_withholding_tax: parseFloat(e.target.value) || 0 })}
                  required
                />
                <FormField
                  label="Country"
                  name="country"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginTop: '24px', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>PIE Tax Rates</h3>
                <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '8px' }}>
                  {Object.entries(formData.pie_tax_rates).map(([threshold, rate]) => (
                    <div key={threshold} style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr auto',
                      gap: '16px',
                      marginBottom: '12px',
                      alignItems: 'end'
                    }}>
                      <FormField
                        label="Income Threshold"
                        value={threshold}
                        disabled
                      />
                      <FormField
                        label="Rate (%)"
                        type="number"
                        step="0.1"
                        value={rate}
                        onChange={(e) => updatePIERate(threshold, parseFloat(e.target.value) || 0)}
                      />
                      <button
                        type="button"
                        onClick={() => removePIERate(threshold)}
                        className="btn btn-sm btn-outline-danger"
                        style={{ height: 'fit-content' }}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addPIERate}
                    className="btn btn-sm btn-outline-primary"
                  >
                    + Add PIE Rate
                  </button>
                </div>
              </div>

              <div style={{ marginTop: '24px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                  Active
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                  <input
                    type="checkbox"
                    checked={formData.is_default}
                    onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                  />
                  Set as Default
                </label>
              </div>

              <div style={{ marginTop: '32px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); resetForm(); }}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-primary"
                >
                  {loading ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}