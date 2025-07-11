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

  // Fetch KiwiSaver accounts
  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['kiwisaver-accounts', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/clients/${clientId}/kiwisaver`,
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
        `http://localhost:8002/api/clients/${clientId}/kiwisaver`,
        {
          ...data,
          start_date: new Date().toISOString().split('T')[0]
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kiwisaver-accounts', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      setIsAdding(false);
      resetForm();
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof formData }) => {
      const response = await axios.put(
        `http://localhost:8002/api/clients/${clientId}/kiwisaver/${id}`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kiwisaver-accounts', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      setEditingId(null);
      resetForm();
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(
        `http://localhost:8002/api/clients/${clientId}/kiwisaver/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kiwisaver-accounts', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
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
  };

  const handleEdit = (account: KiwiSaverAccount) => {
    setEditingId(account.id);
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

  const getRiskProfileBadge = (profile: string) => {
    const riskProfile = riskProfiles.find(p => p.value === profile);
    return (
      <span style={{
        padding: '2px 8px',
        borderRadius: '4px',
        fontSize: '12px',
        fontWeight: '500',
        backgroundColor: riskProfile ? `${riskProfile.color}20` : '#e5e7eb',
        color: riskProfile?.color || '#6b7280'
      }}>
        {riskProfile?.label || profile}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
          Loading KiwiSaver accounts...
        </div>
      </div>
    );
  }

  const totalBalance = accounts
    .filter((acc: KiwiSaverAccount) => acc.is_active)
    .reduce((sum, acc) => sum + acc.current_balance, 0);

  return (
    <div>
      {/* Summary Card */}
      <div className="card" style={{ 
        background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
        color: 'white',
        marginBottom: '20px'
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px' }}>
          <div>
            <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '4px' }}>
              Total KiwiSaver Balance
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold' }}>
              {formatCurrency(totalBalance)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '4px' }}>
              Active Accounts
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold' }}>
              {accounts.filter((acc: KiwiSaverAccount) => acc.is_active).length}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '4px' }}>
              Total Members
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold' }}>
              {new Set(accounts.map((acc: KiwiSaverAccount) => 
                acc.family_member_id || 'household'
              )).size}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', margin: 0, color: '#1f2937' }}>
            KiwiSaver Accounts
          </h3>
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
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Account Holder
                </label>
                <select
                  value={formData.family_member_id || ''}
                  onChange={(e) => setFormData({ ...formData, family_member_id: e.target.value ? parseInt(e.target.value) : null })}
                  className="form-field"
                >
                  <option value="">Client (Household)</option>
                  {familyMembers.map((member: FamilyMember) => (
                    <option key={member.id} value={member.id}>
                      {member.first_name} {member.last_name}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Provider *
                </label>
                <select
                  value={formData.provider}
                  onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                  className="form-field"
                  required
                >
                  <option value="">Select provider...</option>
                  {providers.map(provider => (
                    <option key={provider} value={provider}>{provider}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Account Number
                </label>
                <input
                  type="text"
                  value={formData.account_number}
                  onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                  className="form-field"
                  placeholder="Optional"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Current Balance *
                </label>
                <input
                  type="number"
                  value={formData.current_balance}
                  onChange={(e) => setFormData({ ...formData, current_balance: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                  min="0"
                  step="0.01"
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Employee Contribution %
                </label>
                <select
                  value={formData.contribution_rate}
                  onChange={(e) => setFormData({ ...formData, contribution_rate: parseFloat(e.target.value) })}
                  className="form-field"
                >
                  <option value="3">3%</option>
                  <option value="4">4%</option>
                  <option value="6">6%</option>
                  <option value="8">8%</option>
                  <option value="10">10%</option>
                </select>
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Employer Contribution %
                </label>
                <input
                  type="number"
                  value={formData.employer_contribution_rate}
                  onChange={(e) => setFormData({ ...formData, employer_contribution_rate: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                  min="0"
                  max="10"
                  step="0.5"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Voluntary Contributions
                </label>
                <input
                  type="number"
                  value={formData.voluntary_contributions || ''}
                  onChange={(e) => setFormData({ ...formData, voluntary_contributions: e.target.value ? parseFloat(e.target.value) : null })}
                  className="form-field"
                  min="0"
                  step="1"
                  placeholder="$ per year"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Investment Fund
                </label>
                <input
                  type="text"
                  value={formData.investment_fund}
                  onChange={(e) => setFormData({ ...formData, investment_fund: e.target.value })}
                  className="form-field"
                  placeholder="e.g., Growth Fund"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Risk Profile
                </label>
                <select
                  value={formData.risk_profile}
                  onChange={(e) => setFormData({ ...formData, risk_profile: e.target.value })}
                  className="form-field"
                >
                  {riskProfiles.map(profile => (
                    <option key={profile.value} value={profile.value}>
                      {profile.label}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                  Annual Fees %
                </label>
                <input
                  type="number"
                  value={formData.fees_percentage}
                  onChange={(e) => setFormData({ ...formData, fees_percentage: parseFloat(e.target.value) || 0 })}
                  className="form-field"
                  min="0"
                  max="5"
                  step="0.01"
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: '500' }}>
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                />
                Active Account
              </label>
              
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: '500' }}>
                <input
                  type="checkbox"
                  checked={formData.use_in_retirement_summary}
                  onChange={(e) => setFormData({ ...formData, use_in_retirement_summary: e.target.checked })}
                />
                Include in Retirement Planning
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                onClick={handleCancel}
                className="btn"
                style={{ backgroundColor: '#f3f4f6', color: '#374151' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="btn btn-primary"
              >
                {createMutation.isPending || updateMutation.isPending ? 'Saving...' : (editingId ? 'Update' : 'Add')} Account
              </button>
            </div>
          </form>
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
                  
                  <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '16px' }}>
                    {account.family_member 
                      ? `${account.family_member.first_name} ${account.family_member.last_name}`
                      : 'Household Account'
                    }
                    {account.account_number && ` • ${account.account_number}`}
                    {account.investment_fund && ` • ${account.investment_fund}`}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '2px' }}>
                        Current Balance
                      </div>
                      <div style={{ fontSize: '20px', fontWeight: '600', color: '#1f2937' }}>
                        {formatCurrency(account.current_balance)}
                      </div>
                    </div>
                    
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '2px' }}>
                        Contributions
                      </div>
                      <div style={{ fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
                        {account.contribution_rate}% + {account.employer_contribution_rate}% employer
                      </div>
                    </div>
                    
                    {account.voluntary_contributions && (
                      <div>
                        <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '2px' }}>
                          Voluntary
                        </div>
                        <div style={{ fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
                          {formatCurrency(account.voluntary_contributions)}/year
                        </div>
                      </div>
                    )}
                    
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '2px' }}>
                        Annual Fees
                      </div>
                      <div style={{ fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
                        {account.fees_percentage}%
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginLeft: '16px' }}>
                  <button
                    onClick={() => handleEdit(account)}
                    style={{
                      color: '#3b82f6',
                      backgroundColor: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '16px',
                      padding: '4px'
                    }}
                    title="Edit account"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Are you sure you want to delete this KiwiSaver account?')) {
                        deleteMutation.mutate(account.id);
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
                    title="Delete account"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {accounts.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No KiwiSaver accounts added yet. Click "Add Account" to get started.
          </div>
        )}

        {/* Government Contribution Info */}
        <div style={{
          marginTop: '24px',
          padding: '16px',
          backgroundColor: '#fef3c7',
          borderRadius: '8px',
          borderLeft: '4px solid #f59e0b'
        }}>
          <div style={{ fontWeight: '600', color: '#92400e', marginBottom: '4px' }}>
            Government Contribution
          </div>
          <div style={{ fontSize: '14px', color: '#78350f' }}>
            Members can receive up to $521.43 per year in government contributions (50 cents for every dollar contributed, up to $1,042.86 in member contributions).
          </div>
        </div>
      </div>
    </div>
  );
}