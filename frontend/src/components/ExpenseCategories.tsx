import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import FormField from './FormField';

interface ExpenseCategory {
  id: number;
  description: string;
  expense_type: string;
  frequency: string;
  current_amount: number;
  future_amount: number | null;
  retired_amount: number | null;
  inflation_adjusted: string;
  client_id: number;
}

interface ExpenseCategoriesProps {
  clientId: number;
  onDataChange?: () => void;
}

const expenseTypes = [
  { value: 'housing', label: 'Housing', icon: '🏠' },
  { value: 'transportation', label: 'Transportation', icon: '🚗' },
  { value: 'food', label: 'Food & Groceries', icon: '🛒' },
  { value: 'utilities', label: 'Utilities', icon: '⚡' },
  { value: 'insurance', label: 'Insurance', icon: '🛡️' },
  { value: 'healthcare', label: 'Healthcare', icon: '⚕️' },
  { value: 'education', label: 'Education', icon: '📚' },
  { value: 'entertainment', label: 'Entertainment', icon: '🎬' },
  { value: 'personal', label: 'Personal Care', icon: '✂️' },
  { value: 'debt', label: 'Debt Payments', icon: '💳' },
  { value: 'savings', label: 'Savings & Investments', icon: '📈' },
  { value: 'other', label: 'Other', icon: '📦' }
];

export default function ExpenseCategories({ clientId, onDataChange }: ExpenseCategoriesProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    description: '',
    expense_type: 'housing',
    frequency: 'monthly',
    current_amount: 0,
    future_amount: null as number | null,
    retired_amount: null as number | null,
    inflation_adjusted: 'yes'
  });

  // Fetch expense categories
  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['expense-categories', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/expenses`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    }
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/expenses`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-summary', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      setIsAdding(false);
      resetForm();
      onDataChange?.();
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof formData }) => {
      const response = await axios.put(
        `http://localhost:8002/api/retirement/${clientId}/expenses/${id}`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-summary', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      setEditingId(null);
      resetForm();
      onDataChange?.();
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(
        `http://localhost:8002/api/retirement/${clientId}/expenses/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-summary', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      onDataChange?.();
    }
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', {
      style: 'currency',
      currency: 'NZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const resetForm = () => {
    setFormData({
      description: '',
      expense_type: 'housing',
      frequency: 'monthly',
      current_amount: 0,
      future_amount: null,
      retired_amount: null,
      inflation_adjusted: 'yes'
    });
  };

  const handleEdit = (expense: ExpenseCategory) => {
    setEditingId(expense.id);
    setFormData({
      description: expense.description,
      expense_type: expense.expense_type,
      frequency: expense.frequency,
      current_amount: expense.current_amount,
      future_amount: expense.future_amount,
      retired_amount: expense.retired_amount,
      inflation_adjusted: expense.inflation_adjusted
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    resetForm();
  };

  const getAnnualAmount = (amount: number, frequency: string) => {
    const multipliers: Record<string, number> = {
      weekly: 52,
      fortnightly: 26,
      monthly: 12,
      quarterly: 4,
      annually: 1
    };
    return amount * (multipliers[frequency] || 1);
  };

  const getExpenseIcon = (type: string) => {
    return expenseTypes.find(t => t.value === type)?.icon || '📦';
  };

  const getExpenseLabel = (type: string) => {
    return expenseTypes.find(t => t.value === type)?.label || type;
  };

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
          Loading expense categories...
        </div>
      </div>
    );
  }

  const totalAnnualExpenses = expenses.reduce((sum, expense) => 
    sum + getAnnualAmount(expense.current_amount, expense.frequency), 0
  );

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: '600', margin: 0, color: '#1f2937' }}>
            Expense Categories
          </h3>
          <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>
            Total Annual Expenses: {formatCurrency(totalAnnualExpenses)}
          </p>
        </div>
        {!isAdding && !editingId && (
          <button
            onClick={() => setIsAdding(true)}
            className="btn btn-primary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            ➕ Add Expense
          </button>
        )}
      </div>

      {(isAdding || editingId) && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '20px',
          padding: '32px',
          boxShadow: '0 12px 48px rgba(0, 0, 0, 0.12)',
          border: '1px solid #f1f5f9',
          marginBottom: '32px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            marginBottom: '32px',
            paddingBottom: '20px',
            borderBottom: '2px solid #f8fafc'
          }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: '20px',
              fontSize: '24px'
            }}>
              💳
            </div>
            <div>
              <h3 style={{
                fontSize: '24px',
                fontWeight: '700',
                margin: '0 0 4px 0',
                color: '#1f2937'
              }}>
                {editingId ? 'Edit Expense Category' : 'Add New Expense Category'}
              </h3>
              <p style={{
                fontSize: '16px',
                color: '#6b7280',
                margin: 0
              }}>
                {editingId ? 'Update expense information' : 'Enter details for the new expense'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
          
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Description"
                name="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="e.g., Mortgage, Groceries"
                required
                icon="📝"
              />
              
              <FormField
                label="Category"
                name="expense_type"
                value={formData.expense_type}
                onChange={(e) => setFormData({ ...formData, expense_type: e.target.value })}
                icon="📋"
                options={expenseTypes.map(type => ({
                  value: type.value,
                  label: `${type.icon} ${type.label}`
                }))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Frequency"
                name="frequency"
                value={formData.frequency}
                onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                icon="🔄"
                options={[
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'fortnightly', label: 'Fortnightly' },
                  { value: 'monthly', label: 'Monthly' },
                  { value: 'quarterly', label: 'Quarterly' },
                  { value: 'annually', label: 'Annually' }
                ]}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Current Amount"
                name="current_amount"
                type="number"
                value={formData.current_amount}
                onChange={(e) => setFormData({ ...formData, current_amount: parseFloat(e.target.value) || 0 })}
                min="0"
                required
                icon="💰"
                helpText={`${formData.frequency} amount`}
              />
              
              <FormField
                label="Future Amount"
                name="future_amount"
                type="number"
                value={formData.future_amount || ''}
                onChange={(e) => setFormData({ ...formData, future_amount: e.target.value ? parseFloat(e.target.value) : null })}
                min="0"
                placeholder="Optional"
                icon="📈"
                helpText="Pre-retirement amount"
              />
              
              <FormField
                label="Retired Amount"
                name="retired_amount"
                type="number"
                value={formData.retired_amount || ''}
                onChange={(e) => setFormData({ ...formData, retired_amount: e.target.value ? parseFloat(e.target.value) : null })}
                min="0"
                placeholder="Optional"
                icon="🏖️"
                helpText="Amount in retirement"
              />
            </div>

            <div style={{
              backgroundColor: '#f8fafc',
              borderRadius: '16px',
              padding: '24px',
              border: '2px solid #e2e8f0',
              marginBottom: '32px'
            }}>
              <label style={{
                display: 'flex',
                alignItems: 'center',
                padding: '12px 16px',
                backgroundColor: 'white',
                borderRadius: '12px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                border: formData.inflation_adjusted === 'yes' ? '2px solid #3b82f6' : '2px solid #e5e7eb'
              }}>
                <input
                  type="checkbox"
                  checked={formData.inflation_adjusted === 'yes'}
                  onChange={(e) => setFormData({ ...formData, inflation_adjusted: e.target.checked ? 'yes' : 'no' })}
                  style={{
                    marginRight: '12px',
                    width: '18px',
                    height: '18px',
                    cursor: 'pointer'
                  }}
                />
                <div>
                  <div style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
                    Adjust for inflation
                  </div>
                  <div style={{ fontSize: '14px', color: '#6b7280', marginTop: '2px' }}>
                    Automatically increase amounts based on inflation rate
                  </div>
                </div>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '16px' }}>
              <button
                type="button"
                onClick={handleCancel}
                style={{
                  padding: '12px 24px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '600',
                  color: '#6b7280',
                  backgroundColor: 'white',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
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
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                style={{
                  padding: '12px 32px',
                  border: 'none',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '600',
                  color: 'white',
                  background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                  cursor: createMutation.isPending || updateMutation.isPending ? 'not-allowed' : 'pointer',
                  opacity: createMutation.isPending || updateMutation.isPending ? 0.7 : 1,
                  transition: 'all 0.3s ease',
                  boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                }}
                onMouseEnter={(e) => {
                  if (!createMutation.isPending && !updateMutation.isPending) {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 8px 24px rgba(59, 130, 246, 0.4)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.3)';
                }}
              >
                {createMutation.isPending || updateMutation.isPending ? 'Saving...' : (editingId ? 'Update' : 'Add')} Expense
              </button>
            </div>
          </form>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', fontSize: '14px' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
              <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Description</th>
              <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Category</th>
              <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Frequency</th>
              <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Current</th>
              <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Annual</th>
              <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', color: '#374151' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((expense: ExpenseCategory) => (
              <tr key={expense.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                <td style={{ padding: '12px', fontWeight: '500' }}>
                  {expense.description}
                  {expense.inflation_adjusted === 'yes' && (
                    <span style={{ 
                      marginLeft: '8px', 
                      fontSize: '12px', 
                      color: '#6b7280',
                      backgroundColor: '#e5e7eb',
                      padding: '2px 6px',
                      borderRadius: '4px'
                    }}>
                      +CPI
                    </span>
                  )}
                </td>
                <td style={{ padding: '12px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>{getExpenseIcon(expense.expense_type)}</span>
                    <span>{getExpenseLabel(expense.expense_type)}</span>
                  </span>
                </td>
                <td style={{ padding: '12px', textTransform: 'capitalize' }}>
                  {expense.frequency}
                </td>
                <td style={{ padding: '12px', textAlign: 'right', fontWeight: '500' }}>
                  {formatCurrency(expense.current_amount)}
                </td>
                <td style={{ padding: '12px', textAlign: 'right', fontWeight: '500', color: '#dc2626' }}>
                  {formatCurrency(getAnnualAmount(expense.current_amount, expense.frequency))}
                </td>
                <td style={{ padding: '12px', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                    <button
                      onClick={() => handleEdit(expense)}
                      style={{
                        color: '#3b82f6',
                        backgroundColor: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '16px',
                        padding: '4px'
                      }}
                      title="Edit expense"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this expense?')) {
                          deleteMutation.mutate(expense.id);
                        }
                      }}
                      disabled={deleteMutation.isPending}
                      style={{
                        color: '#dc2626',
                        backgroundColor: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '16px',
                        padding: '4px'
                      }}
                      title="Delete expense"
                    >
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {expenses.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No expense categories added yet. Click "Add Expense" to get started.
          </div>
        )}
      </div>

      {expenses.length > 0 && (
        <div style={{ 
          marginTop: '20px', 
          padding: '16px', 
          backgroundColor: '#f9fafb', 
          borderRadius: '8px'
        }}>
          <h4 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '12px', color: '#1f2937' }}>
            Expense Breakdown
          </h4>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px'
          }}>
            {expenseTypes
              .filter(type => expenses.some((e: ExpenseCategory) => e.expense_type === type.value))
              .map(type => {
                const typeTotal = expenses
                  .filter((e: ExpenseCategory) => e.expense_type === type.value)
                  .reduce((sum, e) => sum + getAnnualAmount(e.current_amount, e.frequency), 0);
                const percentage = (typeTotal / totalAnnualExpenses) * 100;
                
                return (
                  <div key={type.value} style={{
                    padding: '12px',
                    backgroundColor: 'white',
                    borderRadius: '6px',
                    border: '1px solid #e5e7eb'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span>{type.icon}</span>
                      <span style={{ fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                        {type.label}
                      </span>
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
                      {formatCurrency(typeTotal)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#6b7280' }}>
                      {percentage.toFixed(1)}% of total
                    </div>
                  </div>
                );
              })}
          </div>
          <div style={{ 
            marginTop: '16px', 
            paddingTop: '16px', 
            borderTop: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span style={{ fontSize: '16px', fontWeight: '600', color: '#374151' }}>
              Total Annual Expenses
            </span>
            <span style={{ fontSize: '20px', fontWeight: '700', color: '#dc2626' }}>
              {formatCurrency(totalAnnualExpenses)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}