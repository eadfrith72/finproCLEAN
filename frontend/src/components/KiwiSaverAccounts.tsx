import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import FormField from './FormField';

interface KiwiSaverAccount {
  id: number;
  provider: string;
  account_number: string;
  current_balance: number;
  contribution_rate: number;
  employer_contribution_rate: number;
  voluntary_contributions: number | null;
  investment_fund: string;
  risk_profile: string;
  start_date: string;
  projected_balance_65: number | null;
  fees_percentage: number;
  is_active: boolean;
  use_in_retirement_summary: boolean;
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

interface KiwiSaverAccountsProps {
  clientId: number;
}

const providers = [
  'ANZ', 'ASB', 'BNZ', 'Westpac', 'Kiwibank',
  'AMP', 'Fisher Funds', 'Generate', 'Milford',
  'Simplicity', 'Booster', 'Mercer', 'Other'
];

const riskProfiles = [
  { value: 'conservative', label: 'Conservative', color: '#10b981' },
  { value: 'balanced', label: 'Balanced', color: '#3b82f6' },
  { value: 'growth', label: 'Growth', color: '#8b5cf6' },
  { value: 'aggressive', label: 'Aggressive', color: '#ef4444' }
];

export default function KiwiSaverAccounts({ clientId }: KiwiSaverAccountsProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    provider: '',
    account_number: '',
    current_balance: 0,
    contribution_rate: 3,
    employer_contribution_rate: 3,
    voluntary_contributions: null as number | null,
    investment_fund: '',
    risk_profile: 'balanced',
    fees_percentage: 1.0,
    is_active: true,
    use_in_retirement_summary: true,
    family_member_id: null as number | null
  });

  // Fetch accounts
  const { data: accounts = [], isLoading, error } = useQuery({
    queryKey: ['kiwisaver-accounts', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/clients/${clientId}/kiwisaver-accounts/`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    }
  });

  // Fetch family members
  const { data: familyMembers = [] } = useQuery({
    queryKey: ['family-members', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/clients/${clientId}/family-members/`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    }
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await axios.post(
        `http://localhost:8002/api/clients/${clientId}/kiwisaver-accounts/`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kiwisaver-accounts', clientId] });
      resetForm();
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof formData }) => {
      const response = await axios.put(
        `http://localhost:8002/api/clients/${clientId}/kiwisaver-accounts/${id}/`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kiwisaver-accounts', clientId] });
      resetForm();
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(
        `http://localhost:8002/api/clients/${clientId}/kiwisaver-accounts/${id}/`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kiwisaver-accounts', clientId] });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (account: KiwiSaverAccount) => {
    setFormData({
      provider: account.provider,
      account_number: account.account_number,
      current_balance: account.current_balance,
      contribution_rate: account.contribution_rate,
      employer_contribution_rate: account.employer_contribution_rate,
      voluntary_contributions: account.voluntary_contributions,
      investment_fund: account.investment_fund,
      risk_profile: account.risk_profile,
      fees_percentage: account.fees_percentage,
      is_active: account.is_active,
      use_in_retirement_summary: account.use_in_retirement_summary,
      family_member_id: account.family_member_id
    });
    setEditingId(account.id);
    setIsAdding(false);
  };

  const handleCancel = () => {
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      provider: '',
      account_number: '',
      current_balance: 0,
      contribution_rate: 3,
      employer_contribution_rate: 3,
      voluntary_contributions: null,
      investment_fund: '',
      risk_profile: 'balanced',
      fees_percentage: 1.0,
      is_active: true,
      use_in_retirement_summary: true,
      family_member_id: null
    });
    setIsAdding(false);
    setEditingId(null);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(amount);
  };

  const getRiskProfileBadge = (riskProfile: string) => {
    const profile = riskProfiles.find(p => p.value === riskProfile);
    if (!profile) return null;
    
    return (
      <span style={{
        padding: '4px 12px',
        borderRadius: '16px',
        fontSize: '12px',
        fontWeight: '600',
        backgroundColor: `${profile.color}20`,
        color: profile.color,
        textTransform: 'capitalize'
      }}>
        {profile.label}
      </span>
    );
  };

  // Calculate total balance
  const totalBalance = accounts.reduce((sum: number, account: KiwiSaverAccount) => 
    sum + (account.is_active ? account.current_balance : 0), 0
  );

  // Calculate total contributions
  const activeMemberIds = new Set(accounts.filter((a: KiwiSaverAccount) => a.is_active).map((a: KiwiSaverAccount) => a.family_member_id || 'client'));
  const totalContributions = activeMemberIds.size > 0 ? activeMemberIds.size * 521.43 : 0; // Government contribution per person

  if (isLoading) return <div>Loading KiwiSaver accounts...</div>;
  if (error) return <div>Error loading KiwiSaver accounts</div>;

  return (
    <div>
      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div style={{
          padding: '20px',
          borderRadius: '12px',
          backgroundColor: '#dbeafe',
          border: '1px solid #bfdbfe'
        }}>
          <div style={{ fontSize: '14px', fontWeight: '500', color: '#1e40af', marginBottom: '8px' }}>
            Total Balance
          </div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1d4ed8' }}>
            {formatCurrency(totalBalance)}
          </div>
        </div>
        
        <div style={{
          padding: '20px',
          borderRadius: '12px',
          backgroundColor: '#dcfce7',
          border: '1px solid #bbf7d0'
        }}>
          <div style={{ fontSize: '14px', fontWeight: '500', color: '#14532d', marginBottom: '8px' }}>
            Annual Govt Contribution
          </div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#15803d' }}>
            {formatCurrency(totalContributions)}
          </div>
        </div>
        
        <div style={{
          padding: '20px',
          borderRadius: '12px',
          backgroundColor: '#fef3c7',
          border: '1px solid #fde68a'
        }}>
          <div style={{ fontSize: '14px', fontWeight: '500', color: '#78350f', marginBottom: '8px' }}>
            Active Accounts
          </div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#92400e' }}>
            {accounts.filter((a: KiwiSaverAccount) => a.is_active).length}
          </div>
        </div>
      </div>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h3 style={{ fontSize: '20px', fontWeight: '600', margin: '0 0 4px 0', color: '#1f2937' }}>
            KiwiSaver Accounts
          </h3>
          <p style={{ fontSize: '14px', color: '#6b7280' }}>
            Manage KiwiSaver retirement savings accounts
          </p>
        </div>
        {!isAdding && !editingId && (
          <button
            onClick={() => setIsAdding(true)}
            className="btn btn-primary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            ➕ Add Account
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
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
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
                {editingId ? 'Edit KiwiSaver Account' : 'Add New KiwiSaver Account'}
              </h3>
              <p style={{
                fontSize: '16px',
                color: '#6b7280',
                margin: 0
              }}>
                {editingId ? 'Update account information' : 'Enter details for the new KiwiSaver account'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Account Holder"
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
              
              <FormField
                label="Provider"
                name="provider"
                value={formData.provider}
                onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                required
                icon="🏦"
                options={[
                  { value: '', label: 'Select provider...' },
                  ...providers.map(provider => ({
                    value: provider,
                    label: provider
                  }))
                ]}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Account Number"
                name="account_number"
                value={formData.account_number}
                onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                placeholder="Optional"
                icon="🔢"
              />
              
              <FormField
                label="Current Balance"
                name="current_balance"
                type="number"
                value={formData.current_balance}
                onChange={(e) => setFormData({ ...formData, current_balance: parseFloat(e.target.value) || 0 })}
                min="0"
                required
                icon="💰"
                helpText="Current account balance"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Employee Contribution"
                name="contribution_rate"
                value={formData.contribution_rate.toString()}
                onChange={(e) => setFormData({ ...formData, contribution_rate: parseFloat(e.target.value) })}
                icon="💼"
                options={[
                  { value: '3', label: '3%' },
                  { value: '4', label: '4%' },
                  { value: '6', label: '6%' },
                  { value: '8', label: '8%' },
                  { value: '10', label: '10%' }
                ]}
              />
              
              <FormField
                label="Employer Contribution"
                name="employer_contribution_rate"
                type="number"
                value={formData.employer_contribution_rate}
                onChange={(e) => setFormData({ ...formData, employer_contribution_rate: parseFloat(e.target.value) || 0 })}
                min="0"
                max="10"
                icon="🏢"
                helpText="Employer contribution %"
              />
              
              <FormField
                label="Voluntary Contributions"
                name="voluntary_contributions"
                type="number"
                value={formData.voluntary_contributions || ''}
                onChange={(e) => setFormData({ ...formData, voluntary_contributions: e.target.value ? parseFloat(e.target.value) : null })}
                min="0"
                placeholder="$ per year"
                icon="➕"
                helpText="Additional annual contributions"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '32px', marginBottom: '32px' }}>
              <FormField
                label="Investment Fund"
                name="investment_fund"
                value={formData.investment_fund}
                onChange={(e) => setFormData({ ...formData, investment_fund: e.target.value })}
                placeholder="e.g., Growth Fund"
                icon="📊"
              />
              
              <FormField
                label="Risk Profile"
                name="risk_profile"
                value={formData.risk_profile}
                onChange={(e) => setFormData({ ...formData, risk_profile: e.target.value })}
                icon="⚖️"
                options={riskProfiles.map(profile => ({
                  value: profile.value,
                  label: profile.label
                }))}
              />
              
              <FormField
                label="Annual Fees %"
                name="fees_percentage"
                type="number"
                value={formData.fees_percentage}
                onChange={(e) => setFormData({ ...formData, fees_percentage: parseFloat(e.target.value) || 0 })}
                min="0"
                max="5"
                icon="💸"
                helpText="Annual management fees"
              />
            </div>

            <div style={{
              backgroundColor: '#f8fafc',
              borderRadius: '16px',
              padding: '24px',
              border: '2px solid #e2e8f0',
              marginBottom: '32px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '12px 16px',
                  backgroundColor: 'white',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  border: formData.is_active ? '2px solid #3b82f6' : '2px solid #e5e7eb'
                }}>
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    style={{
                      marginRight: '12px',
                      width: '18px',
                      height: '18px',
                      cursor: 'pointer'
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
                      Active Account
                    </div>
                    <div style={{ fontSize: '14px', color: '#6b7280', marginTop: '2px' }}>
                      Account is currently active
                    </div>
                  </div>
                </label>
                
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '12px 16px',
                  backgroundColor: 'white',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  border: formData.use_in_retirement_summary ? '2px solid #3b82f6' : '2px solid #e5e7eb'
                }}>
                  <input
                    type="checkbox"
                    checked={formData.use_in_retirement_summary}
                    onChange={(e) => setFormData({ ...formData, use_in_retirement_summary: e.target.checked })}
                    style={{
                      marginRight: '12px',
                      width: '18px',
                      height: '18px',
                      cursor: 'pointer'
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
                      Include in Retirement Planning
                    </div>
                    <div style={{ fontSize: '14px', color: '#6b7280', marginTop: '2px' }}>
                      Include in retirement projections
                    </div>
                  </div>
                </label>
              </div>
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
                {createMutation.isPending || updateMutation.isPending ? 'Saving...' : (editingId ? 'Update' : 'Add')} Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Accounts List */}
      <div style={{ display: 'grid', gap: '16px' }}>
        {accounts.map((account: KiwiSaverAccount) => (
          <div 
            key={account.id} 
            style={{
              padding: '20px',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              backgroundColor: account.is_active ? 'white' : '#f9fafb',
              opacity: account.is_active ? 1 : 0.7
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <h4 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                    {account.provider}
                  </h4>
                  {getRiskProfileBadge(account.risk_profile)}
                  {!account.is_active && (
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: '500',
                      backgroundColor: '#fee2e2',
                      color: '#991b1b'
                    }}>
                      Inactive
                    </span>
                  )}
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Account Holder</div>
                    <div style={{ fontSize: '14px', fontWeight: '500', color: '#1f2937' }}>
                      {account.family_member ? 
                        `${account.family_member.first_name} ${account.family_member.last_name}` : 
                        'Client (Household)'
                      }
                    </div>
                  </div>
                  
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Current Balance</div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#059669' }}>
                      {formatCurrency(account.current_balance)}
                    </div>
                  </div>
                  
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Contributions</div>
                    <div style={{ fontSize: '14px', fontWeight: '500', color: '#1f2937' }}>
                      {account.contribution_rate}% + {account.employer_contribution_rate}% (employer)
                    </div>
                  </div>
                  
                  {account.voluntary_contributions && (
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Voluntary</div>
                      <div style={{ fontSize: '14px', fontWeight: '500', color: '#1f2937' }}>
                        {formatCurrency(account.voluntary_contributions)}/year
                      </div>
                    </div>
                  )}
                  
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Fund</div>
                    <div style={{ fontSize: '14px', fontWeight: '500', color: '#1f2937' }}>
                      {account.investment_fund || 'Not specified'}
                    </div>
                  </div>
                  
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Fees</div>
                    <div style={{ fontSize: '14px', fontWeight: '500', color: '#1f2937' }}>
                      {account.fees_percentage}% p.a.
                    </div>
                  </div>
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '8px', marginLeft: '16px' }}>
                <button
                  onClick={() => handleEdit(account)}
                  className="btn"
                  style={{
                    padding: '6px 12px',
                    fontSize: '14px',
                    backgroundColor: '#f3f4f6',
                    color: '#374151'
                  }}
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    if (confirm('Are you sure you want to delete this account?')) {
                      deleteMutation.mutate(account.id);
                    }
                  }}
                  className="btn"
                  style={{
                    padding: '6px 12px',
                    fontSize: '14px',
                    backgroundColor: '#fee2e2',
                    color: '#991b1b'
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {accounts.length === 0 && !isAdding && (
        <div style={{
          textAlign: 'center',
          padding: '40px',
          backgroundColor: '#f9fafb',
          borderRadius: '8px',
          border: '1px dashed #e5e7eb'
        }}>
          <p style={{ fontSize: '16px', color: '#6b7280', marginBottom: '16px' }}>
            No KiwiSaver accounts found. Add one to get started.
          </p>
          <button
            onClick={() => setIsAdding(true)}
            className="btn btn-primary"
          >
            Add First Account
          </button>
        </div>
      )}
    </div>
  );
}