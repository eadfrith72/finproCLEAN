import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import FormField from './FormField';

interface RecurringExpense {
  id: number;
  name: string;
  description?: string;
  amount: number;
  frequency: 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'annually';
  start_year: number;
  end_year?: number;
  start_age?: number;
  end_age?: number;
  inflation_adjusted: boolean;
  notes?: string;
  trigger_family_member_id?: number;
  client_id: number;
}

interface RecurringExpensesProps {
  clientId: number;
  onDataChange?: () => void;
}

export default function RecurringExpenses({ clientId, onDataChange }: RecurringExpensesProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    amount: 0,
    frequency: 'annually' as 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'annually',
    start_year: 1,
    end_year: undefined as number | undefined,
    start_age: undefined as number | undefined,
    end_age: undefined as number | undefined,
    inflation_adjusted: true,
    notes: '',
    trigger_family_member_id: undefined as number | undefined
  });

  // Fetch recurring expenses
  const { data: recurringExpenses = [], isLoading } = useQuery({
    queryKey: ['recurring-expenses', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/recurring-expenses`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data as RecurringExpense[];
    }
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/recurring-expenses`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-expenses', clientId] });
      setIsAdding(false);
      resetForm();
      if (onDataChange) onDataChange();
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<typeof formData> }) => {
      const response = await axios.put(
        `http://localhost:8002/api/retirement/${clientId}/recurring-expenses/${id}`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-expenses', clientId] });
      setEditingId(null);
      resetForm();
      if (onDataChange) onDataChange();
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(
        `http://localhost:8002/api/retirement/${clientId}/recurring-expenses/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-expenses', clientId] });
      if (onDataChange) onDataChange();
    }
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      amount: 0,
      frequency: 'annually',
      start_year: 1,
      end_year: undefined,
      start_age: undefined,
      end_age: undefined,
      inflation_adjusted: true,
      notes: '',
      trigger_family_member_id: undefined
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Clean up the data - remove undefined values for end_year, start_age, end_age
    const cleanData = {
      ...formData,
      end_year: formData.end_year || null,
      start_age: formData.start_age || null,
      end_age: formData.end_age || null,
      trigger_family_member_id: formData.trigger_family_member_id || null
    };
    
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: cleanData });
    } else {
      createMutation.mutate(cleanData);
    }
  };

  const handleEdit = (expense: RecurringExpense) => {
    setFormData({
      name: expense.name,
      description: expense.description || '',
      amount: expense.amount,
      frequency: expense.frequency,
      start_year: expense.start_year,
      end_year: expense.end_year,
      start_age: expense.start_age,
      end_age: expense.end_age,
      inflation_adjusted: expense.inflation_adjusted,
      notes: expense.notes || '',
      trigger_family_member_id: expense.trigger_family_member_id
    });
    setEditingId(expense.id);
    setIsAdding(true);
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    resetForm();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', { 
      style: 'currency', 
      currency: 'NZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatFrequency = (frequency: string) => {
    return frequency.charAt(0).toUpperCase() + frequency.slice(1);
  };

  const getFrequencyIcon = (frequency: string) => {
    switch (frequency) {
      case 'weekly': return '📅';
      case 'fortnightly': return '📆';
      case 'monthly': return '🗓️';
      case 'quarterly': return '📊';
      case 'annually': return '🎯';
      default: return '📋';
    }
  };

  if (isLoading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        Loading recurring expenses...
      </div>
    );
  }

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '20px' 
      }}>
        <h3 style={{ margin: 0, color: '#1f2937', fontWeight: '600' }}>
          🔄 Recurring Expenses
        </h3>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            style={{
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              padding: '8px 16px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            + Add Recurring Expense
          </button>
        )}
      </div>

      {/* Add/Edit Form */}
      {isAdding && (
        <div style={{
          backgroundColor: '#f8fafc',
          borderRadius: '8px',
          padding: '20px',
          marginBottom: '20px',
          border: '1px solid #e2e8f0'
        }}>
          <h4 style={{ marginTop: 0, color: '#374151' }}>
            {editingId ? 'Edit Recurring Expense' : 'Add New Recurring Expense'}
          </h4>
          
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <FormField
                label="Expense Name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="e.g., Children's Education"
              />
              
              <FormField
                label="Amount"
                type="number"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                required
                min="0"
                step="100"
                placeholder="Annual amount"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <FormField
                label="Frequency"
                type="select"
                value={formData.frequency}
                onChange={(e) => setFormData({ ...formData, frequency: e.target.value as any })}
                required
              >
                <option value="weekly">Weekly</option>
                <option value="fortnightly">Fortnightly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="annually">Annually</option>
              </FormField>

              <FormField
                label="Start Year (from today)"
                type="number"
                value={formData.start_year}
                onChange={(e) => setFormData({ ...formData, start_year: parseInt(e.target.value) || 1 })}
                required
                min="1"
                placeholder="1"
                help="Years from now when this expense starts"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <FormField
                label="End Year (optional)"
                type="number"
                value={formData.end_year || ''}
                onChange={(e) => setFormData({ ...formData, end_year: parseInt(e.target.value) || undefined })}
                min="1"
                placeholder="Leave empty for indefinite"
                help="Years from now when this expense ends"
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '20px' }}>
                <input
                  type="checkbox"
                  id="inflation_adjusted"
                  checked={formData.inflation_adjusted}
                  onChange={(e) => setFormData({ ...formData, inflation_adjusted: e.target.checked })}
                />
                <label htmlFor="inflation_adjusted" style={{ fontSize: '14px', color: '#374151' }}>
                  Adjust for inflation
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <FormField
                label="Start Age (optional)"
                type="number"
                value={formData.start_age || ''}
                onChange={(e) => setFormData({ ...formData, start_age: parseInt(e.target.value) || undefined })}
                min="0"
                max="120"
                placeholder="Trigger when family member reaches age"
                help="Link to family member's age"
              />

              <FormField
                label="End Age (optional)"
                type="number"
                value={formData.end_age || ''}
                onChange={(e) => setFormData({ ...formData, end_age: parseInt(e.target.value) || undefined })}
                min="0"
                max="120"
                placeholder="End when family member reaches age"
              />
            </div>

            <FormField
              label="Description"
              type="textarea"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Optional description or details"
              rows={2}
            />

            <FormField
              label="Notes"
              type="textarea"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes"
              rows={2}
            />

            <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                style={{
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500'
                }}
              >
                {editingId ? 'Update' : 'Add'} Recurring Expense
              </button>
              
              <button
                type="button"
                onClick={handleCancel}
                style={{
                  backgroundColor: '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500'
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Recurring Expenses List */}
      <div style={{ display: 'grid', gap: '12px' }}>
        {recurringExpenses.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '40px',
            color: '#6b7280',
            backgroundColor: '#f9fafb',
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔄</div>
            <h4 style={{ margin: '0 0 8px 0', color: '#374151' }}>No Recurring Expenses</h4>
            <p style={{ margin: 0, fontSize: '14px' }}>
              Add recurring expenses like education costs, equipment replacements, or planned major expenses.
            </p>
          </div>
        ) : (
          recurringExpenses.map((expense) => (
            <div
              key={expense.id}
              style={{
                backgroundColor: 'white',
                borderRadius: '8px',
                padding: '16px',
                border: '1px solid #e5e7eb',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '18px' }}>{getFrequencyIcon(expense.frequency)}</span>
                    <h4 style={{ margin: 0, color: '#1f2937', fontSize: '16px', fontWeight: '600' }}>
                      {expense.name}
                    </h4>
                    <span style={{
                      backgroundColor: '#dbeafe',
                      color: '#1e40af',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: '500'
                    }}>
                      {formatFrequency(expense.frequency)}
                    </span>
                  </div>
                  
                  {expense.description && (
                    <p style={{ margin: '0 0 8px 0', color: '#6b7280', fontSize: '14px' }}>
                      {expense.description}
                    </p>
                  )}
                  
                  <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '8px' }}>
                    <div>
                      <span style={{ fontWeight: '600', color: '#059669' }}>
                        {formatCurrency(expense.amount)}
                      </span>
                      <span style={{ color: '#6b7280', fontSize: '12px', marginLeft: '4px' }}>
                        per {expense.frequency.replace('ly', '')}
                      </span>
                    </div>
                    
                    <div style={{ color: '#6b7280', fontSize: '14px' }}>
                      Years {expense.start_year}
                      {expense.end_year ? ` - ${expense.end_year}` : '+'}
                    </div>
                    
                    {(expense.start_age || expense.end_age) && (
                      <div style={{ color: '#6b7280', fontSize: '14px' }}>
                        Ages: {expense.start_age || '?'} - {expense.end_age || '?'}
                      </div>
                    )}
                    
                    {expense.inflation_adjusted && (
                      <span style={{
                        backgroundColor: '#ecfdf5',
                        color: '#065f46',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '500'
                      }}>
                        Inflation Adjusted
                      </span>
                    )}
                  </div>
                  
                  {expense.notes && (
                    <p style={{ margin: 0, color: '#6b7280', fontSize: '13px', fontStyle: 'italic' }}>
                      {expense.notes}
                    </p>
                  )}
                </div>
                
                <div style={{ display: 'flex', gap: '8px', marginLeft: '16px' }}>
                  <button
                    onClick={() => handleEdit(expense)}
                    style={{
                      backgroundColor: '#f3f4f6',
                      color: '#374151',
                      border: '1px solid #d1d5db',
                      borderRadius: '4px',
                      padding: '4px 8px',
                      cursor: 'pointer',
                      fontSize: '12px'
                    }}
                  >
                    Edit
                  </button>
                  
                  <button
                    onClick={() => {
                      if (window.confirm('Are you sure you want to delete this recurring expense?')) {
                        deleteMutation.mutate(expense.id);
                      }
                    }}
                    disabled={deleteMutation.isPending}
                    style={{
                      backgroundColor: '#fef2f2',
                      color: '#dc2626',
                      border: '1px solid #fecaca',
                      borderRadius: '4px',
                      padding: '4px 8px',
                      cursor: 'pointer',
                      fontSize: '12px'
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}