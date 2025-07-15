import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import FormField from './FormField';

interface LumpSum {
  id: number;
  description: string;
  amount: number;
  target_date: string;
  lump_sum_type: string; // 'income' or 'expense'
  inflation_adjusted: string;
  notes?: string;
  client_id: number;
}

interface LumpSumsProps {
  clientId: number;
  onDataChange?: () => void;
}

export default function LumpSums({ clientId, onDataChange }: LumpSumsProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    description: '',
    amount: 0,
    target_date: '',
    lump_sum_type: 'income' as 'income' | 'expense',
    inflation_adjusted: 'yes',
    notes: ''
  });

  // Fetch lump sums
  const { data: lumpSums = [], isLoading } = useQuery({
    queryKey: ['lump-sums', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/lump-sums`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data as LumpSum[];
    }
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/lump-sums`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lump-sums', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-projection', clientId] });
      setIsAdding(false);
      resetForm();
      onDataChange?.();
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof formData }) => {
      const response = await axios.put(
        `http://localhost:8002/api/retirement/${clientId}/lump-sums/${id}`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lump-sums', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-projection', clientId] });
      setEditingId(null);
      resetForm();
      onDataChange?.();
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(
        `http://localhost:8002/api/retirement/${clientId}/lump-sums/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lump-sums', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-projection', clientId] });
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

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-NZ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const resetForm = () => {
    setFormData({
      description: '',
      amount: 0,
      target_date: '',
      lump_sum_type: 'income',
      inflation_adjusted: 'yes',
      notes: ''
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, data: formData });
    } else {
      await createMutation.mutateAsync(formData);
    }
  };

  const handleEdit = (lumpSum: LumpSum) => {
    setFormData({
      description: lumpSum.description,
      amount: lumpSum.amount,
      target_date: lumpSum.target_date,
      lump_sum_type: lumpSum.lump_sum_type as 'income' | 'expense',
      inflation_adjusted: lumpSum.inflation_adjusted,
      notes: lumpSum.notes || ''
    });
    setEditingId(lumpSum.id);
    setIsAdding(true);
  };

  const handleDelete = async (lumpSum: LumpSum) => {
    if (window.confirm(`Are you sure you want to delete "${lumpSum.description}"?`)) {
      await deleteMutation.mutateAsync(lumpSum.id);
    }
  };

  if (isLoading) {
    return <div>Loading lump sums...</div>;
  }

  return (
    <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
            💰 Lump Sum Payments
          </h3>
          <p style={{ color: '#6b7280', fontSize: '14px', marginTop: '4px' }}>
            One-off income or expenses at specific dates
          </p>
        </div>
        <button
          onClick={() => setIsAdding(true)}
          style={{
            backgroundColor: '#4f46e5',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            padding: '8px 16px',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer'
          }}
        >
          Add Lump Sum
        </button>
      </div>

      {/* Add/Edit Form */}
      {isAdding && (
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          padding: '20px',
          marginBottom: '20px'
        }}>
          <h4 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#1f2937' }}>
            {editingId ? 'Edit Lump Sum' : 'Add New Lump Sum'}
          </h4>
          
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <FormField
                label="Description"
                name="description"
                type="text"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                required
              />
              
              <FormField
                label="Amount (NZD)"
                name="amount"
                type="number"
                value={formData.amount}
                onChange={(e) => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <FormField
                label="Target Date"
                name="target_date"
                type="date"
                value={formData.target_date}
                onChange={(e) => setFormData(prev => ({ ...prev, target_date: e.target.value }))}
                required
              />

              <FormField
                label="Type"
                name="lump_sum_type"
                type="select"
                value={formData.lump_sum_type}
                onChange={(e) => setFormData(prev => ({ ...prev, lump_sum_type: e.target.value as 'income' | 'expense' }))}
                options={[
                  { value: 'income', label: 'Income' },
                  { value: 'expense', label: 'Expense' }
                ]}
              />

              <FormField
                label="Inflation Adjusted"
                name="inflation_adjusted"
                type="select"
                value={formData.inflation_adjusted}
                onChange={(e) => setFormData(prev => ({ ...prev, inflation_adjusted: e.target.value }))}
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' }
                ]}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <FormField
                label="Notes (Optional)"
                name="notes"
                type="textarea"
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                rows={2}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                style={{
                  backgroundColor: '#059669',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  opacity: (createMutation.isPending || updateMutation.isPending) ? 0.6 : 1
                }}
              >
                {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setEditingId(null);
                  resetForm();
                }}
                style={{
                  backgroundColor: '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lump Sums List */}
      {lumpSums.length === 0 ? (
        <div style={{ 
          textAlign: 'center', 
          padding: '40px 20px',
          backgroundColor: '#f8fafc',
          borderRadius: '8px',
          border: '1px dashed #cbd5e1'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>💰</div>
          <p style={{ color: '#64748b', fontSize: '16px', margin: 0 }}>
            No lump sum payments configured
          </p>
          <p style={{ color: '#94a3b8', fontSize: '14px', marginTop: '8px' }}>
            Add one-off income or expenses to see their impact on retirement projections
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '12px' }}>
          {lumpSums.map((lumpSum) => (
            <div
              key={lumpSum.id}
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '16px',
                transition: 'all 0.2s ease',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.1)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '20px' }}>
                      {lumpSum.lump_sum_type === 'income' ? '💰' : '💸'}
                    </span>
                    <h4 style={{ fontSize: '16px', fontWeight: '600', margin: 0, color: '#1f2937' }}>
                      {lumpSum.description}
                    </h4>
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: '500',
                      backgroundColor: lumpSum.lump_sum_type === 'income' ? '#dcfce7' : '#fee2e2',
                      color: lumpSum.lump_sum_type === 'income' ? '#166534' : '#991b1b'
                    }}>
                      {lumpSum.lump_sum_type === 'income' ? 'Income' : 'Expense'}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '8px' }}>
                    <div>
                      <span style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500' }}>Amount</span>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '700',
                        color: lumpSum.lump_sum_type === 'income' ? '#059669' : '#dc2626'
                      }}>
                        {formatCurrency(lumpSum.amount)}
                      </div>
                    </div>
                    
                    <div>
                      <span style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500' }}>Target Date</span>
                      <div style={{ fontSize: '14px', fontWeight: '600', color: '#374151' }}>
                        {formatDate(lumpSum.target_date)}
                      </div>
                    </div>
                    
                    {lumpSum.inflation_adjusted === 'yes' && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        backgroundColor: '#fef3c7',
                        borderRadius: '6px'
                      }}>
                        <span style={{ fontSize: '12px' }}>📈</span>
                        <span style={{ fontSize: '12px', fontWeight: '500', color: '#92400e' }}>
                          Inflation Adjusted
                        </span>
                      </div>
                    )}
                  </div>

                  {lumpSum.notes && (
                    <p style={{ 
                      fontSize: '14px', 
                      color: '#6b7280', 
                      margin: '8px 0 0 0',
                      fontStyle: 'italic'
                    }}>
                      {lumpSum.notes}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px', marginLeft: '16px' }}>
                  <button
                    onClick={() => handleEdit(lumpSum)}
                    style={{
                      backgroundColor: '#f3f4f6',
                      color: '#374151',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: 'pointer'
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(lumpSum)}
                    style={{
                      backgroundColor: '#fee2e2',
                      color: '#991b1b',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: 'pointer'
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      {lumpSums.length > 0 && (
        <div style={{
          marginTop: '20px',
          padding: '16px',
          backgroundColor: '#f8fafc',
          borderRadius: '8px',
          border: '1px solid #e2e8f0'
        }}>
          <h4 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '12px', color: '#374151' }}>
            Summary
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', fontSize: '14px' }}>
            <div>
              <span style={{ color: '#6b7280' }}>Total Income</span>
              <div style={{ fontWeight: '600', color: '#059669' }}>
                {formatCurrency(
                  lumpSums
                    .filter(ls => ls.lump_sum_type === 'income')
                    .reduce((sum, ls) => sum + ls.amount, 0)
                )}
              </div>
            </div>
            <div>
              <span style={{ color: '#6b7280' }}>Total Expenses</span>
              <div style={{ fontWeight: '600', color: '#dc2626' }}>
                {formatCurrency(
                  lumpSums
                    .filter(ls => ls.lump_sum_type === 'expense')
                    .reduce((sum, ls) => sum + ls.amount, 0)
                )}
              </div>
            </div>
            <div>
              <span style={{ color: '#6b7280' }}>Net Impact</span>
              <div style={{ fontWeight: '600', color: '#374151' }}>
                {formatCurrency(
                  lumpSums.reduce((sum, ls) => 
                    sum + (ls.lump_sum_type === 'income' ? ls.amount : -ls.amount), 0)
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}