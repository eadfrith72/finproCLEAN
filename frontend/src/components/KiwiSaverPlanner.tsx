import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { clientApi, apiClient } from '../api/client';

interface KiwiSaverPlannerProps {
  clientId?: number;
}

interface MemberInfo {
  id: number;
  first_name: string;
  last_name: string;
  annual_income: number;
  kiwisaver_member: boolean;
  kiwisaver_contribution_rate: number;
  date_of_birth: string;
  employment_status?: string;
}

interface ProjectionData {
  member_info: {
    name: string;
    age: number;
    maturity_age: number;
    years_to_maturity: number;
  };
  account_info: {
    provider: string;
    current_balance: number;
    contribution_rate: number;
    employer_contribution_rate: number;
    voluntary_contributions: number;
    risk_profile: string;
  };
  projections: {
    final_target: number;
    final_low: number;
    final_target_today: number;
    final_low_today: number;
    total_member_contributions: number;
    total_employer_contributions: number;
    total_tax_credits: number;
  };
  chart_data: {
    labels: number[];
    target_values: number[];
    low_values: number[];
    own_contributions: number[];
  };
}

const KiwiSaverChart = ({ data }: { data: ProjectionData['chart_data'] }) => {
  const maxValue = Math.max(...data.target_values, ...data.low_values, ...data.own_contributions);
  const chartWidth = 800;
  const chartHeight = 400;
  const padding = 60;
  
  // Create SVG path for line chart
  const createPath = (values: number[]) => {
    if (values.length === 0) return '';
    
    const points = values.map((value, index) => {
      const x = padding + (index / (values.length - 1)) * (chartWidth - 2 * padding);
      const y = chartHeight - padding - (value / maxValue) * (chartHeight - 2 * padding);
      return `${x},${y}`;
    });
    
    return `M ${points.join(' L ')}`;
  };

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '24px',
      boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
      border: '1px solid #f1f5f9'
    }}>
      <h3 style={{
        fontSize: '18px',
        fontWeight: '600',
        marginBottom: '20px',
        color: '#1f2937',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        📈 KiwiSaver Growth Projection
      </h3>
      
      <div style={{ position: 'relative', width: '100%', overflow: 'auto' }}>
        <svg 
          width={chartWidth} 
          height={chartHeight} 
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ width: '100%', height: 'auto', minWidth: `${chartWidth}px` }}>
          {/* Grid lines */}
          {[0.2, 0.4, 0.6, 0.8, 1.0].map((ratio) => {
            const y = chartHeight - padding - ratio * (chartHeight - 2 * padding);
            return (
              <line
                key={ratio}
                x1={padding}
                y1={y}
                x2={chartWidth - padding}
                y2={y}
                stroke="#f1f5f9"
                strokeWidth="1"
              />
            );
          })}
          
          {/* Target returns line */}
          <path
            d={createPath(data.target_values)}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="3"
          />
          
          {/* Low returns line */}
          <path
            d={createPath(data.low_values)}
            fill="none"
            stroke="#ef4444"
            strokeWidth="3"
          />
          
          {/* Own contributions line */}
          <path
            d={createPath(data.own_contributions)}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="3"
          />
          
          {/* Y-axis labels */}
          {[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((ratio) => {
            const y = chartHeight - padding - ratio * (chartHeight - 2 * padding);
            const value = maxValue * ratio;
            return (
              <text
                key={ratio}
                x={padding - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="12"
                fill="#6b7280"
              >
                ${Math.round(value / 1000)}k
              </text>
            );
          })}
          
          {/* X-axis labels */}
          {data.labels.filter((_, index) => 
            index === 0 || 
            index === Math.floor(data.labels.length / 4) ||
            index === Math.floor(data.labels.length / 2) ||
            index === Math.floor(3 * data.labels.length / 4) ||
            index === data.labels.length - 1
          ).map((age, filteredIndex, filteredArray) => {
            const originalIndex = data.labels.indexOf(age);
            const x = padding + (originalIndex / (data.labels.length - 1)) * (chartWidth - 2 * padding);
            return (
              <text
                key={age}
                x={x}
                y={chartHeight - padding + 20}
                textAnchor="middle"
                fontSize="12"
                fill="#6b7280"
              >
                Age {age}
              </text>
            );
          })}
          
        </svg>
      </div>
      
      {/* Legend */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        gap: '24px',
        marginTop: '20px',
        fontSize: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '16px',
            height: '3px',
            backgroundColor: '#3b82f6'
          }} />
          <span style={{ color: '#1f2937' }}>Target Returns</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '16px',
            height: '3px',
            backgroundColor: '#ef4444'
          }} />
          <span style={{ color: '#1f2937' }}>Low Returns</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '16px',
            height: '3px',
            backgroundColor: '#f59e0b'
          }} />
          <span style={{ color: '#1f2937' }}>Own Contributions</span>
        </div>
      </div>
    </div>
  );
};

export default function KiwiSaverPlanner({ clientId: propClientId }: KiwiSaverPlannerProps) {
  const { clientId: paramClientId } = useParams<{ clientId: string }>();
  const clientId = propClientId || parseInt(paramClientId || '0');
  const [selectedMember, setSelectedMember] = useState<MemberInfo | null>(null);
  const [formData, setFormData] = useState({
    employment_income: 0,
    bonus_or_other_income: 0,
    marginal_tax_rate: 30,
    voluntary_savings: 0,
    current_balance: 0,
    provider_name: '',
    risk_profile: 'Balanced',
    already_in_kiwisaver: false,
    employed: true,
    contribution_rate: 3,
    employer_contribution_rate: 3,
    maturity_age: 65
  });
  const [projectionData, setProjectionData] = useState<ProjectionData | null>(null);

  // Fetch family members who are KiwiSaver members
  const { data: familyMembers, isLoading } = useQuery({
    queryKey: ['clients', clientId, 'family-members'],
    queryFn: () => clientApi.getFamilyMembers(clientId).then(res => res.data)
  });

  // Calculate projection mutation
  const calculateProjection = useMutation({
    mutationFn: (params: { memberId: number; data: any }) => 
      apiClient.post(`/clients/${clientId}/kiwisaver/${params.memberId}/calculate`, params.data)
        .then(res => res.data),
    onSuccess: (data) => {
      setProjectionData(data);
    },
    onError: (error) => {
      console.error('Error calculating projection:', error);
    }
  });

  // Auto-select first KiwiSaver member
  useEffect(() => {
    if (familyMembers && !selectedMember) {
      const kiwiMembers = familyMembers.filter((member: MemberInfo) => member.kiwisaver_member);
      if (kiwiMembers.length > 0) {
        setSelectedMember(kiwiMembers[0]);
        setFormData(prev => ({
          ...prev,
          employment_income: kiwiMembers[0].annual_income || 0,
          contribution_rate: kiwiMembers[0].kiwisaver_contribution_rate || 3,
          employed: kiwiMembers[0].employment_status === 'employed' || kiwiMembers[0].employment_status === 'self_employed'
        }));
      }
    }
  }, [familyMembers, selectedMember]);

  const handleCalculate = () => {
    if (!selectedMember) return;

    const totalIncome = formData.employed ? 
      formData.employment_income + formData.bonus_or_other_income : 0;

    calculateProjection.mutate({
      memberId: selectedMember.id,
      data: {
        employment_income: totalIncome,
        marginal_tax_rate: formData.marginal_tax_rate,
        voluntary_savings: formData.voluntary_savings,
        current_balance: formData.current_balance,
        provider_name: formData.provider_name,
        risk_profile: formData.risk_profile,
        contribution_rate: formData.contribution_rate,
        employer_contribution_rate: formData.employed ? formData.employer_contribution_rate : 0,
        maturity_age: formData.maturity_age,
        already_in_kiwisaver: formData.already_in_kiwisaver
      }
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', { 
      style: 'currency', 
      currency: 'NZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  if (isLoading) {
    return <div>Loading KiwiSaver information...</div>;
  }

  const kiwiSaverMembers = familyMembers?.filter((member: MemberInfo) => member.kiwisaver_member) || [];

  if (kiwiSaverMembers.length === 0) {
    return (
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '48px',
        textAlign: 'center',
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
        border: '1px solid #f1f5f9'
      }}>
        <div style={{ fontSize: '64px', marginBottom: '24px' }}>🇳🇿</div>
        <h3 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
          No KiwiSaver Members
        </h3>
        <p style={{ color: '#6b7280', fontSize: '16px' }}>
          Add family members with KiwiSaver accounts to use the planner.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '24px',
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
        border: '1px solid #f1f5f9'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: '16px',
            fontSize: '24px'
          }}>
            🇳🇿
          </div>
          <div>
            <h2 style={{
              fontSize: '24px',
              fontWeight: '700',
              margin: '0 0 4px 0',
              color: '#1f2937'
            }}>
              KiwiSaver Planner
            </h2>
            <p style={{
              fontSize: '16px',
              color: '#6b7280',
              margin: 0
            }}>
              Project your KiwiSaver growth to retirement
            </p>
          </div>
        </div>

        {/* Member Selection */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{
            fontSize: '14px',
            fontWeight: '600',
            color: '#1f2937',
            display: 'block',
            marginBottom: '12px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
          }}>
            Select Family Member
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            {kiwiSaverMembers.map((member: MemberInfo) => (
              <label
                key={member.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '16px',
                  backgroundColor: selectedMember?.id === member.id ? '#dbeafe' : 'white',
                  border: selectedMember?.id === member.id ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  if (selectedMember?.id !== member.id) {
                    e.currentTarget.style.borderColor = '#9ca3af';
                    e.currentTarget.style.backgroundColor = '#f9fafb';
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedMember?.id !== member.id) {
                    e.currentTarget.style.borderColor = '#e5e7eb';
                    e.currentTarget.style.backgroundColor = 'white';
                  }
                }}
              >
                <input
                  type="radio"
                  name="selected_member"
                  value={member.id}
                  checked={selectedMember?.id === member.id}
                  onChange={() => {
                    setSelectedMember(member);
                    setFormData(prev => ({
                      ...prev,
                      employment_income: member.annual_income || 0,
                      contribution_rate: member.kiwisaver_contribution_rate || 3,
                      employed: member.employment_status === 'employed' || member.employment_status === 'self_employed'
                    }));
                  }}
                  style={{ display: 'none' }}
                />
                <div style={{ marginRight: '12px', fontSize: '20px' }}>👤</div>
                <div>
                  <div style={{ 
                    fontSize: '15px', 
                    fontWeight: '600',
                    color: selectedMember?.id === member.id ? '#3b82f6' : '#1f2937'
                  }}>
                    {member.first_name} {member.last_name}
                  </div>
                  <div style={{ fontSize: '13px', color: '#6b7280' }}>
                    {member.kiwisaver_contribution_rate}% contribution rate
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Input Form */}
      {selectedMember && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
          border: '1px solid #f1f5f9'
        }}>
          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            marginBottom: '20px',
            color: '#1f2937',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            📊 KiwiSaver Account Details
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '24px', marginBottom: '32px' }}>
            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '8px'
              }}>
                <input
                  type="checkbox"
                  checked={formData.already_in_kiwisaver}
                  onChange={(e) => setFormData({ ...formData, already_in_kiwisaver: e.target.checked })}
                  style={{
                    width: '18px',
                    height: '18px',
                    cursor: 'pointer'
                  }}
                />
                Already in KiwiSaver?
              </label>
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Initial / Current Balance
              </label>
              <input
                type="number"
                value={formData.current_balance || ''}
                onChange={(e) => setFormData({ ...formData, current_balance: parseFloat(e.target.value) || 0 })}
                disabled={!formData.already_in_kiwisaver}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  opacity: !formData.already_in_kiwisaver ? 0.5 : 1,
                  cursor: !formData.already_in_kiwisaver ? 'not-allowed' : 'text'
                }}
                onFocus={(e) => formData.already_in_kiwisaver && (e.target.style.borderColor = '#3b82f6')}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Advised Provider / Fund
              </label>
              <input
                type="text"
                value={formData.provider_name}
                onChange={(e) => setFormData({ ...formData, provider_name: e.target.value })}
                placeholder="e.g. Simplicity Growth"
                disabled={!formData.already_in_kiwisaver}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  opacity: !formData.already_in_kiwisaver ? 0.5 : 1,
                  cursor: !formData.already_in_kiwisaver ? 'not-allowed' : 'text'
                }}
                onFocus={(e) => formData.already_in_kiwisaver && (e.target.style.borderColor = '#3b82f6')}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Risk To Use
              </label>
              <select
                value={formData.risk_profile}
                onChange={(e) => setFormData({ ...formData, risk_profile: e.target.value })}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  cursor: 'pointer',
                  backgroundColor: 'white'
                }}
                onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              >
                <option value="Conservative">Conservative</option>
                <option value="Balanced">Balanced</option>
                <option value="Balanced-Growth">Balanced-Growth</option>
                <option value="Growth">Growth</option>
                <option value="Aggressive">Aggressive</option>
              </select>
            </div>
          </div>

          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            marginBottom: '20px',
            color: '#1f2937',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            💼 Employment & Income
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '24px', marginBottom: '32px' }}>
            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Employed?
              </label>
              <select
                value={formData.employed ? 'yes' : 'no'}
                onChange={(e) => setFormData({ ...formData, employed: e.target.value === 'yes' })}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  cursor: 'pointer',
                  backgroundColor: 'white'
                }}
                onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              >
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Employment Income - Main Job
              </label>
              <input
                type="number"
                value={formData.employment_income || ''}
                onChange={(e) => setFormData({ ...formData, employment_income: parseFloat(e.target.value) || 0 })}
                disabled={!formData.employed}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  opacity: !formData.employed ? 0.5 : 1,
                  cursor: !formData.employed ? 'not-allowed' : 'text'
                }}
                onFocus={(e) => formData.employed && (e.target.style.borderColor = '#3b82f6')}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Employment Income - Bonus or Other Job
              </label>
              <input
                type="number"
                value={formData.bonus_or_other_income || ''}
                onChange={(e) => setFormData({ ...formData, bonus_or_other_income: parseFloat(e.target.value) || 0 })}
                disabled={!formData.employed}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  opacity: !formData.employed ? 0.5 : 1,
                  cursor: !formData.employed ? 'not-allowed' : 'text'
                }}
                onFocus={(e) => formData.employed && (e.target.style.borderColor = '#3b82f6')}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Marginal Tax Rate (%)
              </label>
              <input
                type="number"
                value={formData.marginal_tax_rate || ''}
                onChange={(e) => setFormData({ ...formData, marginal_tax_rate: parseFloat(e.target.value) || 0 })}
                placeholder="30"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease'
                }}
                onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

          </div>

          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            marginBottom: '20px',
            color: '#1f2937',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            💰 Contribution Settings
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '24px', marginBottom: '24px' }}>
            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Contribution Rate (%)
              </label>
              <input
                type="number"
                value={formData.contribution_rate || ''}
                onChange={(e) => setFormData({ ...formData, contribution_rate: parseFloat(e.target.value) || 3 })}
                min="3"
                max="10"
                step="0.5"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease'
                }}
                onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Employer Contribution Rate (%)
              </label>
              <input
                type="number"
                value={formData.employer_contribution_rate || ''}
                onChange={(e) => setFormData({ ...formData, employer_contribution_rate: parseFloat(e.target.value) || 3 })}
                min="0"
                max="10"
                step="0.5"
                disabled={!formData.employed}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  opacity: !formData.employed ? 0.5 : 1,
                  cursor: !formData.employed ? 'not-allowed' : 'text'
                }}
                onFocus={(e) => formData.employed && (e.target.style.borderColor = '#3b82f6')}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Annual Voluntary Contributions
              </label>
              <input
                type="number"
                value={formData.voluntary_savings || ''}
                onChange={(e) => setFormData({ ...formData, voluntary_savings: parseFloat(e.target.value) || 0 })}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease'
                }}
                onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            <div>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#1f2937',
                display: 'block',
                marginBottom: '8px'
              }}>
                Matures at Age
              </label>
              <input
                type="number"
                value={formData.maturity_age || ''}
                onChange={(e) => setFormData({ ...formData, maturity_age: parseFloat(e.target.value) || 65 })}
                min="50"
                max="75"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '12px 16px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease'
                }}
                onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>
          </div>

          <button
            onClick={handleCalculate}
            disabled={calculateProjection.isPending}
            style={{
              padding: '16px 32px',
              fontSize: '16px',
              fontWeight: '600',
              color: 'white',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              border: 'none',
              borderRadius: '12px',
              cursor: calculateProjection.isPending ? 'not-allowed' : 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              opacity: calculateProjection.isPending ? 0.7 : 1
            }}
            onMouseEnter={(e) => {
              if (!calculateProjection.isPending) {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 8px 24px rgba(16, 185, 129, 0.4)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(16, 185, 129, 0.3)';
            }}
          >
            {calculateProjection.isPending ? '⏳ Calculating...' : '🧮 Calculate Projection'}
          </button>
        </div>
      )}

      {/* Results */}
      {projectionData && (
        <>
          {/* Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
            <div style={{
              backgroundColor: '#dcfce7',
              borderRadius: '16px',
              padding: '24px',
              border: '2px solid #bbf7d0'
            }}>
              <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#166534', marginBottom: '8px', textTransform: 'uppercase' }}>
                Target Scenario
              </h4>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#059669', marginBottom: '4px' }}>
                {formatCurrency(projectionData.projections.final_target)}
              </div>
              <div style={{ fontSize: '13px', color: '#059669' }}>
                {formatCurrency(projectionData.projections.final_target_today)} in today's dollars
              </div>
            </div>

            <div style={{
              backgroundColor: '#fef2f2',
              borderRadius: '16px',
              padding: '24px',
              border: '2px solid #fecaca'
            }}>
              <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#991b1b', marginBottom: '8px', textTransform: 'uppercase' }}>
                Conservative Scenario
              </h4>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#dc2626', marginBottom: '4px' }}>
                {formatCurrency(projectionData.projections.final_low)}
              </div>
              <div style={{ fontSize: '13px', color: '#dc2626' }}>
                {formatCurrency(projectionData.projections.final_low_today)} in today's dollars
              </div>
            </div>

            <div style={{
              backgroundColor: '#fef3c7',
              borderRadius: '16px',
              padding: '24px',
              border: '2px solid #fed7aa'
            }}>
              <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#92400e', marginBottom: '8px', textTransform: 'uppercase' }}>
                Your Contributions
              </h4>
              <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#d97706', marginBottom: '8px' }}>
                {formatCurrency(projectionData.projections.total_member_contributions)}
              </div>
              <div style={{ fontSize: '12px', color: '#92400e', marginBottom: '4px' }}>
                + {formatCurrency(projectionData.projections.total_employer_contributions)} employer
              </div>
              <div style={{ fontSize: '12px', color: '#92400e' }}>
                + {formatCurrency(projectionData.projections.total_tax_credits)} tax credits
              </div>
            </div>
          </div>

          {/* Chart */}
          <KiwiSaverChart data={projectionData.chart_data} />
        </>
      )}
    </div>
  );
}