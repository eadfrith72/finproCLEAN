import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import FormField from './FormField';

interface TaxBracket {
  min: number;
  max: number;
  rate: number;
}

interface PersonalTaxRate {
  id: number;
  name: string;
  tax_year: number;
  country: string;
  tax_brackets: TaxBracket[];
  acc_levy_rate: number;
  is_active: boolean;
  is_default: boolean;
  effective_from?: string;
  effective_to?: string;
  description?: string;
}

interface TaxCalculation {
  gross_income: number;
  income_tax: number;
  acc_levy: number;
  total_tax: number;
  net_income: number;
  effective_rate: number;
  tax_brackets_applied: any[];
}

export default function TaxRateManagement() {
  const { token } = useAuth();
  const [taxRates, setTaxRates] = useState<PersonalTaxRate[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingRate, setEditingRate] = useState<PersonalTaxRate | null>(null);
  const [showCalculator, setShowCalculator] = useState(false);
  const [calculatorIncome, setCalculatorIncome] = useState<number>(50000);
  const [calculatorRateId, setCalculatorRateId] = useState<number | null>(null);
  const [calculationResult, setCalculationResult] = useState<TaxCalculation | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    tax_year: new Date().getFullYear(),
    country: 'NZ',
    tax_brackets: [
      { min: 0, max: 14000, rate: 10.5 },
      { min: 14001, max: 48000, rate: 17.5 },
      { min: 48001, max: 70000, rate: 30 },
      { min: 70001, max: 180000, rate: 33 },
      { min: 180001, max: 999999999, rate: 39 }
    ] as TaxBracket[],
    acc_levy_rate: 1.39,
    is_active: true,
    is_default: false,
    description: ''
  });

  useEffect(() => {
    fetchTaxRates();
  }, []);

  const fetchTaxRates = async () => {
    try {
      const response = await axios.get('http://localhost:8002/api/tax/personal-rates', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTaxRates(response.data);
      
      // Set default rate for calculator
      const defaultRate = response.data.find((r: PersonalTaxRate) => r.is_default);
      if (defaultRate) {
        setCalculatorRateId(defaultRate.id);
      }
    } catch (error) {
      console.error('Error fetching tax rates:', error);
    }
  };

  const createDefaultRates = async () => {
    setLoading(true);
    try {
      await axios.post('http://localhost:8002/api/tax/personal-rates/create-defaults', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchTaxRates();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Error creating default rates');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      if (editingRate) {
        await axios.put(`http://localhost:8002/api/tax/personal-rates/${editingRate.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post('http://localhost:8002/api/tax/personal-rates', formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      await fetchTaxRates();
      resetForm();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Error saving tax rate');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (rate: PersonalTaxRate) => {
    setEditingRate(rate);
    setFormData({
      name: rate.name,
      tax_year: rate.tax_year,
      country: rate.country,
      tax_brackets: rate.tax_brackets,
      acc_levy_rate: rate.acc_levy_rate,
      is_active: rate.is_active,
      is_default: rate.is_default,
      description: rate.description || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (rate: PersonalTaxRate) => {
    if (!confirm(`Are you sure you want to delete "${rate.name}"?`)) {
      return;
    }
    
    setLoading(true);
    try {
      await axios.delete(`http://localhost:8002/api/tax/personal-rates/${rate.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchTaxRates();
    } catch (error) {
      console.error('Error deleting tax rate:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateTax = async () => {
    if (!calculatorIncome || !calculatorRateId) return;
    
    try {
      const response = await axios.post(
        'http://localhost:8002/api/tax/personal-rates/calculate',
        {
          annual_income: calculatorIncome,
          tax_rate_id: calculatorRateId
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setCalculationResult(response.data);
    } catch (error) {
      console.error('Error calculating tax:', error);
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingRate(null);
    setFormData({
      name: '',
      tax_year: new Date().getFullYear(),
      country: 'NZ',
      tax_brackets: [
        { min: 0, max: 14000, rate: 10.5 },
        { min: 14001, max: 48000, rate: 17.5 },
        { min: 48001, max: 70000, rate: 30 },
        { min: 70001, max: 180000, rate: 33 },
        { min: 180001, max: 999999999, rate: 39 }
      ],
      acc_levy_rate: 1.39,
      is_active: true,
      is_default: false,
      description: ''
    });
  };

  const addTaxBracket = () => {
    const lastBracket = formData.tax_brackets[formData.tax_brackets.length - 1];
    setFormData({
      ...formData,
      tax_brackets: [
        ...formData.tax_brackets,
        { min: lastBracket.max + 1, max: lastBracket.max + 50000, rate: lastBracket.rate }
      ]
    });
  };

  const removeTaxBracket = (index: number) => {
    if (formData.tax_brackets.length <= 1) return;
    setFormData({
      ...formData,
      tax_brackets: formData.tax_brackets.filter((_, i) => i !== index)
    });
  };

  const updateTaxBracket = (index: number, field: keyof TaxBracket, value: number) => {
    const newBrackets = [...formData.tax_brackets];
    newBrackets[index] = { ...newBrackets[index], [field]: value };
    setFormData({ ...formData, tax_brackets: newBrackets });
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 'bold', color: '#1f2937', marginBottom: '8px' }}>
          Tax Rate Management
        </h1>
        <p style={{ fontSize: '16px', color: '#6b7280' }}>
          Configure personal income tax rates and brackets for your firm
        </p>
      </div>

      {!taxRates.length && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          padding: '48px',
          textAlign: 'center',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
          border: '1px solid #e5e7eb'
        }}>
          <p style={{ fontSize: '16px', color: '#6b7280', marginBottom: '16px' }}>
            No tax rates configured yet.
          </p>
          <button
            onClick={createDefaultRates}
            disabled={loading}
            className="btn btn-primary"
            style={{
              backgroundColor: '#3b82f6',
              opacity: loading ? 0.7 : 1,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? "Creating..." : "Create Default NZ Tax Rates"}
          </button>
        </div>
      )}

      {taxRates.length > 0 && (
        <>
          <div style={{ marginBottom: '24px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
            <button
              onClick={() => setShowCalculator(!showCalculator)}
              className="btn btn-secondary"
            >
              {showCalculator ? 'Hide' : 'Show'} Tax Calculator
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="btn btn-primary"
            >
              Add Tax Rate
            </button>
          </div>

          {/* Tax Calculator */}
          {showCalculator && (
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: '24px',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
              border: '1px solid #e5e7eb'
            }}>
              <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '20px' }}>
                Tax Calculator
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '16px', alignItems: 'end' }}>
                <FormField
                  label="Annual Income"
                  name="income"
                  type="number"
                  value={calculatorIncome}
                  onChange={(e) => setCalculatorIncome(Number(e.target.value))}
                  placeholder="Enter annual income"
                />
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500' }}>
                    Tax Rate
                  </label>
                  <select
                    value={calculatorRateId || ''}
                    onChange={(e) => setCalculatorRateId(Number(e.target.value))}
                    className="form-control"
                  >
                    {taxRates.filter(r => r.is_active).map(rate => (
                      <option key={rate.id} value={rate.id}>
                        {rate.name} {rate.is_default && '(Default)'}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={calculateTax}
                  className="btn btn-primary"
                  style={{ height: '38px' }}
                >
                  Calculate
                </button>
              </div>

              {calculationResult && (
                <div style={{ marginTop: '24px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                  <div style={{ padding: '16px', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                    <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '4px' }}>Gross Income</div>
                    <div style={{ fontSize: '20px', fontWeight: '600' }}>${calculationResult.gross_income.toLocaleString()}</div>
                  </div>
                  <div style={{ padding: '16px', backgroundColor: '#fee2e2', borderRadius: '8px' }}>
                    <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '4px' }}>Total Tax</div>
                    <div style={{ fontSize: '20px', fontWeight: '600', color: '#dc2626' }}>
                      ${calculationResult.total_tax.toLocaleString()}
                    </div>
                    <div style={{ fontSize: '12px', color: '#dc2626' }}>
                      ({calculationResult.effective_rate}% effective)
                    </div>
                  </div>
                  <div style={{ padding: '16px', backgroundColor: '#d1fae5', borderRadius: '8px' }}>
                    <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '4px' }}>Net Income</div>
                    <div style={{ fontSize: '20px', fontWeight: '600', color: '#10b981' }}>
                      ${calculationResult.net_income.toLocaleString()}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tax Rates List */}
          <div style={{ display: 'grid', gap: '16px' }}>
            {taxRates.map(rate => (
              <div
                key={rate.id}
                style={{
                  backgroundColor: 'white',
                  borderRadius: '12px',
                  padding: '24px',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                  border: '1px solid #e5e7eb'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '4px' }}>
                      {rate.name}
                    </h3>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <span style={{ fontSize: '14px', color: '#6b7280' }}>
                        Year: {rate.tax_year}
                      </span>
                      {rate.is_default && (
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '12px',
                          backgroundColor: '#dbeafe',
                          color: '#1d4ed8'
                        }}>
                          Default
                        </span>
                      )}
                      {!rate.is_active && (
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '12px',
                          backgroundColor: '#fee2e2',
                          color: '#dc2626'
                        }}>
                          Inactive
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handleEdit(rate)}
                      className="btn btn-sm btn-secondary"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(rate)}
                      className="btn btn-sm btn-danger"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: '14px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                        <th style={{ padding: '8px', textAlign: 'left' }}>Income Range</th>
                        <th style={{ padding: '8px', textAlign: 'right' }}>Tax Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rate.tax_brackets.map((bracket, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                          <td style={{ padding: '8px' }}>
                            ${bracket.min.toLocaleString()} - ${bracket.max > 999999999 ? '∞' : bracket.max.toLocaleString()}
                          </td>
                          <td style={{ padding: '8px', textAlign: 'right' }}>{bracket.rate}%</td>
                        </tr>
                      ))}
                      <tr>
                        <td style={{ padding: '8px', fontWeight: '500' }}>ACC Levy</td>
                        <td style={{ padding: '8px', textAlign: 'right' }}>{rate.acc_levy_rate}%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Tax Rate Form Modal */}
      {showForm && (
        <div className="modal" style={{ display: 'block', backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {editingRate ? 'Edit Tax Rate' : 'Create Tax Rate'}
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
                  <div className="row mb-3">
                    <div className="col-md-8">
                      <FormField
                        label="Tax Rate Name"
                        name="name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                        placeholder="e.g., 2024 NZ Personal Tax Rates"
                      />
                    </div>
                    <div className="col-md-4">
                      <FormField
                        label="Tax Year"
                        name="tax_year"
                        type="number"
                        value={formData.tax_year}
                        onChange={(e) => setFormData({ ...formData, tax_year: Number(e.target.value) })}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>
                      Tax Brackets
                    </label>
                    {formData.tax_brackets.map((bracket, index) => (
                      <div key={index} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '12px', marginBottom: '12px' }}>
                        <FormField
                          label={index === 0 ? "Min Income" : ""}
                          name={`min_${index}`}
                          type="number"
                          value={bracket.min}
                          onChange={(e) => updateTaxBracket(index, 'min', Number(e.target.value))}
                        />
                        <FormField
                          label={index === 0 ? "Max Income" : ""}
                          name={`max_${index}`}
                          type="number"
                          value={bracket.max}
                          onChange={(e) => updateTaxBracket(index, 'max', Number(e.target.value))}
                        />
                        <FormField
                          label={index === 0 ? "Tax Rate (%)" : ""}
                          name={`rate_${index}`}
                          type="number"
                          step="0.1"
                          value={bracket.rate}
                          onChange={(e) => updateTaxBracket(index, 'rate', Number(e.target.value))}
                        />
                        <div style={{ marginTop: index === 0 ? '32px' : '0' }}>
                          {formData.tax_brackets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeTaxBracket(index)}
                              className="btn btn-sm btn-danger"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addTaxBracket}
                      className="btn btn-sm btn-secondary"
                    >
                      Add Bracket
                    </button>
                  </div>

                  <div className="row mb-3">
                    <div className="col-md-4">
                      <FormField
                        label="ACC Levy Rate (%)"
                        name="acc_levy_rate"
                        type="number"
                        step="0.01"
                        value={formData.acc_levy_rate}
                        onChange={(e) => setFormData({ ...formData, acc_levy_rate: Number(e.target.value) })}
                      />
                    </div>
                    <div className="col-md-4">
                      <div className="form-check" style={{ marginTop: '32px' }}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="is_active"
                          checked={formData.is_active}
                          onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                        />
                        <label className="form-check-label" htmlFor="is_active">
                          Active
                        </label>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="form-check" style={{ marginTop: '32px' }}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="is_default"
                          checked={formData.is_default}
                          onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                        />
                        <label className="form-check-label" htmlFor="is_default">
                          Set as Default
                        </label>
                      </div>
                    </div>
                  </div>

                  <FormField
                    label="Description"
                    name="description"
                    type="textarea"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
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
                  {loading ? 'Saving...' : (editingRate ? 'Update' : 'Create')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}