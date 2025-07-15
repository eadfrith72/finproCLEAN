import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import FormField from './FormField';

interface IncomeStream {
  id: number;
  description: string;
  income_type: string;
  frequency: string;
  current_amount: number;
  future_amount: number | null;
  retired_amount: number | null;
  inflation_adjusted: string;
  client_id: number;
  family_member_id: number | null;
  family_member?: {
    id: number;
    first_name: string;
    last_name: string;
  };
}

interface FamilyMember {
  id: number;
  first_name: string;
  last_name: string;
  is_primary: boolean;
}

interface IncomeStreamsProps {
  clientId: number;
  onDataChange?: () => void;
}

export default function IncomeStreams({ clientId, onDataChange }: IncomeStreamsProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    description: '',
    income_type: 'employment',
    frequency: 'monthly',
    current_amount: 0,
    future_amount: null as number | null,
    retired_amount: null as number | null,
    inflation_adjusted: 'yes',
    family_member_id: null as number | null
  });

  // Fetch income streams
  const { data: incomeStreams = [], isLoading } = useQuery({
    queryKey: ['income-streams', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/income`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    }
  });

  // Fetch family members for association
  const { data: familyMembers = [] } = useQuery({
    queryKey: ['family-members', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/clients/${clientId}/family-members`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    }
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/income`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['income-streams', clientId] });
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
        `http://localhost:8002/api/retirement/${clientId}/income/${id}`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['income-streams', clientId] });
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
        `http://localhost:8002/api/retirement/${clientId}/income/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['income-streams', clientId] });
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
      income_type: 'employment',
      frequency: 'monthly',
      current_amount: 0,
      future_amount: null,
      retired_amount: null,
      inflation_adjusted: 'yes',
      family_member_id: null
    });
  };

  const handleEdit = (stream: IncomeStream) => {
    setEditingId(stream.id);
    setFormData({
      description: stream.description,
      income_type: stream.income_type,
      frequency: stream.frequency,
      current_amount: stream.current_amount,
      future_amount: stream.future_amount,
      retired_amount: stream.retired_amount,
      inflation_adjusted: stream.inflation_adjusted,
      family_member_id: stream.family_member_id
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

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
          Loading income streams...
        </div>
      </div>
    );
  }

  const totalAnnualIncome = incomeStreams.reduce((sum, stream) => 
    sum + getAnnualAmount(stream.current_amount, stream.frequency), 0
  );

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: '600', margin: 0, color: '#1f2937' }}>
            Income Streams
          </h3>
          <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>
            Total Annual Income: {formatCurrency(totalAnnualIncome)}
          </p>
        </div>
        {!isAdding && !editingId && (
          <button
            onClick={() => setIsAdding(true)}
            className="btn btn-primary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            ➕ Add Income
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
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: '20px',
              fontSize: '24px'
            }}>
              💰
            </div>
            <div>
              <h3 style={{
                fontSize: '24px',
                fontWeight: '700',
                margin: '0 0 4px 0',
                color: '#1f2937'
              }}>
                {editingId ? 'Edit Income Stream' : 'Add New Income Stream'}
              </h3>
              <p style={{
                fontSize: '16px',
                color: '#6b7280',
                margin: 0
              }}>
                {editingId ? 'Update income information' : 'Enter details for the new income source'}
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
                placeholder="e.g., Salary, Rental income"
                required
                icon="📝"
              />
              
              <FormField
                label="Family Member"
                name="family_member_id"
                value={formData.family_member_id || ''}
                onChange={(e) => setFormData({ ...formData, family_member_id: e.target.value ? parseInt(e.target.value) : null })}
                icon="👤"
                options={[
                  { value: '', label: 'Client (Household)' },
                  ...familyMembers.map((member: FamilyMember) => ({
                    value: member.id.toString(),
                    label: `${member.first_name} ${member.last_name}`
                  }))
                ]}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Income Type"
                name="income_type"
                value={formData.income_type}
                onChange={(e) => setFormData({ ...formData, income_type: e.target.value })}
                icon="💼"
                options={[
                  { value: 'employment', label: 'Employment' },
                  { value: 'investment', label: 'Investment' },
                  { value: 'pension', label: 'Pension' },
                  { value: 'business', label: 'Business' },
                  { value: 'rental', label: 'Rental' },
                  { value: 'other', label: 'Other' }
                ]}
              />
              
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
                icon="💵"
                helpText="Amount in current period"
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
                helpText="Expected future amount"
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
                {createMutation.isPending || updateMutation.isPending ? 'Saving...' : (editingId ? 'Update' : 'Add')} Income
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
              <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Owner</th>
              <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Type</th>
              <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Frequency</th>
              <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Current</th>
              <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Annual</th>
              <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', color: '#374151' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {incomeStreams.map((stream: IncomeStream) => (
              <tr key={stream.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                <td style={{ padding: '12px', fontWeight: '500' }}>
                  {stream.description}
                  {stream.inflation_adjusted === 'yes' && (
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
                  {stream.family_member 
                    ? `${stream.family_member.first_name} ${stream.family_member.last_name}`
                    : 'Household'
                  }
                </td>
                <td style={{ padding: '12px', textTransform: 'capitalize' }}>
                  {stream.income_type}
                </td>
                <td style={{ padding: '12px', textTransform: 'capitalize' }}>
                  {stream.frequency}
                </td>
                <td style={{ padding: '12px', textAlign: 'right', fontWeight: '500' }}>
                  {formatCurrency(stream.current_amount)}
                </td>
                <td style={{ padding: '12px', textAlign: 'right', fontWeight: '500', color: '#059669' }}>
                  {formatCurrency(getAnnualAmount(stream.current_amount, stream.frequency))}
                </td>
                <td style={{ padding: '12px', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                    <button
                      onClick={() => handleEdit(stream)}
                      style={{
                        color: '#3b82f6',
                        backgroundColor: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '16px',
                        padding: '4px'
                      }}
                      title="Edit income stream"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this income stream?')) {
                          deleteMutation.mutate(stream.id);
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
                      title="Delete income stream"
                    >
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {incomeStreams.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No income streams added yet. Click "Add Income" to get started.
          </div>
        )}
      </div>

      {incomeStreams.length > 0 && (
        <div style={{ 
          marginTop: '20px', 
          padding: '16px', 
          backgroundColor: '#f9fafb', 
          borderRadius: '8px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px'
        }}>
          <div>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Employment Income</div>
            <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
              {formatCurrency(
                incomeStreams
                  .filter((s: IncomeStream) => s.income_type === 'employment')
                  .reduce((sum, s) => sum + getAnnualAmount(s.current_amount, s.frequency), 0)
              )}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Investment Income</div>
            <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
              {formatCurrency(
                incomeStreams
                  .filter((s: IncomeStream) => s.income_type === 'investment')
                  .reduce((sum, s) => sum + getAnnualAmount(s.current_amount, s.frequency), 0)
              )}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Other Income</div>
            <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
              {formatCurrency(
                incomeStreams
                  .filter((s: IncomeStream) => !['employment', 'investment'].includes(s.income_type))
                  .reduce((sum, s) => sum + getAnnualAmount(s.current_amount, s.frequency), 0)
              )}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Total Annual Income</div>
            <div style={{ fontSize: '18px', fontWeight: '700', color: '#059669' }}>
              {formatCurrency(totalAnnualIncome)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}