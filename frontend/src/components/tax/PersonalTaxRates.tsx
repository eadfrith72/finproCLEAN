import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import FormField from '../FormField';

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

export default function PersonalTaxRates() {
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
    ],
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
      
      // Set default calculator rate
      const defaultRate = response.data.find((r: PersonalTaxRate) => r.is_default);
      if (defaultRate) {
        setCalculatorRateId(defaultRate.id);
      }
    } catch (error) {
      console.error('Error fetching tax rates:', error);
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
      setShowForm(false);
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

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this tax rate?')) return;
    
    try {
      await axios.delete(`http://localhost:8002/api/tax/personal-rates/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchTaxRates();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Error deleting tax rate');
    }
  };

  const calculateTax = async () => {
    if (!calculatorRateId) return;
    
    try {
      const response = await axios.post('http://localhost:8002/api/tax/personal-rates/calculate', {
        annual_income: calculatorIncome,
        tax_rate_id: calculatorRateId
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setCalculationResult(response.data);
    } catch (error) {
      console.error('Error calculating tax:', error);
    }
  };

  const resetForm = () => {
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
    <div style={{ padding: '24px' }}>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', margin: 0 }}>Personal Tax Rates</h2>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => setShowCalculator(!showCalculator)}
            className="btn btn-secondary"
          >
            {showCalculator ? 'Hide Calculator' : '📊 Tax Calculator'}
          </button>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="btn btn-primary"
          >
            + Add Tax Rate
          </button>
        </div>
      </div>

      {/* Tax Calculator */}
      {showCalculator && (
        <div style={{
          backgroundColor: '#f8fafc',
          padding: '24px',
          borderRadius: '8px',
          marginBottom: '24px',
          border: '1px solid #e5e7eb'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Tax Calculator</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '16px', alignItems: 'end' }}>
            <FormField
              label="Annual Income"
              name="income"
              type="number"
              value={calculatorIncome}
              onChange={(e) => setCalculatorIncome(parseFloat(e.target.value) || 0)}
              icon="💰"
            />
            <FormField
              label="Tax Rate"
              name="tax_rate"
              type="select"
              value={calculatorRateId || ''}
              onChange={(e) => setCalculatorRateId(parseInt(e.target.value))}
              icon="📊"
            >
              <option value="">Select tax rate</option>
              {taxRates.map(rate => (
                <option key={rate.id} value={rate.id}>
                  {rate.name} {rate.is_default && '(Default)'}
                </option>
              ))}
            </FormField>
            <button
              onClick={calculateTax}
              className="btn btn-primary"
              style={{ height: 'fit-content' }}
            >
              Calculate
            </button>
          </div>
          
          {calculationResult && (
            <div style={{
              marginTop: '24px',
              padding: '20px',
              backgroundColor: 'white',
              borderRadius: '8px',
              border: '1px solid #e5e7eb'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                <div>
                  <div style={{ fontSize: '14px', color: '#6b7280' }}>Gross Income</div>
                  <div style={{ fontSize: '24px', fontWeight: '600' }}>${calculationResult.gross_income.toLocaleString()}</div>
                </div>
                <div>
                  <div style={{ fontSize: '14px', color: '#6b7280' }}>Total Tax</div>
                  <div style={{ fontSize: '24px', fontWeight: '600', color: '#ef4444' }}>
                    ${calculationResult.total_tax.toLocaleString()}
                  </div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>
                    (Tax: ${calculationResult.income_tax.toLocaleString()} + ACC: ${calculationResult.acc_levy.toLocaleString()})
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '14px', color: '#6b7280' }}>Net Income</div>
                  <div style={{ fontSize: '24px', fontWeight: '600', color: '#10b981' }}>
                    ${calculationResult.net_income.toLocaleString()}
                  </div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>
                    Effective Rate: {calculationResult.effective_rate}%
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tax Rates List */}
      <div>
        {taxRates.map((rate) => (
          <div key={rate.id} style={{
            padding: '20px',
            borderBottom: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div>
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
              <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
                Year: {rate.tax_year} | ACC Levy: {rate.acc_levy_rate}% | 
                Brackets: {rate.tax_brackets.length}
              </p>
              {rate.description && (
                <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>{rate.description}</p>
              )}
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
            maxWidth: '800px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto'
          }}>
            <h2 style={{ fontSize: '24px', fontWeight: '600', marginBottom: '24px' }}>
              {editingRate ? 'Edit Tax Rate' : 'Add Tax Rate'}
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
                  label="ACC Levy Rate (%)"
                  name="acc_levy_rate"
                  type="number"
                  step="0.01"
                  value={formData.acc_levy_rate}
                  onChange={(e) => setFormData({ ...formData, acc_levy_rate: parseFloat(e.target.value) || 0 })}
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

              <FormField
                label="Description"
                name="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />

              <div style={{ marginTop: '24px', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Tax Brackets</h3>
                {formData.tax_brackets.map((bracket, index) => (
                  <div key={index} style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr auto',
                    gap: '16px',
                    marginBottom: '16px',
                    alignItems: 'end'
                  }}>
                    <FormField
                      label={index === 0 ? 'From ($)' : ''}
                      name={`bracket_${index}_min`}
                      type="number"
                      value={bracket.min}
                      onChange={(e) => updateTaxBracket(index, 'min', parseInt(e.target.value) || 0)}
                    />
                    <FormField
                      label={index === 0 ? 'To ($)' : ''}
                      name={`bracket_${index}_max`}
                      type="number"
                      value={bracket.max}
                      onChange={(e) => updateTaxBracket(index, 'max', parseInt(e.target.value) || 0)}
                    />
                    <FormField
                      label={index === 0 ? 'Rate (%)' : ''}
                      name={`bracket_${index}_rate`}
                      type="number"
                      step="0.1"
                      value={bracket.rate}
                      onChange={(e) => updateTaxBracket(index, 'rate', parseFloat(e.target.value) || 0)}
                    />
                    {formData.tax_brackets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTaxBracket(index)}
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
                  onClick={addTaxBracket}
                  className="btn btn-sm btn-outline-primary"
                >
                  + Add Bracket
                </button>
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