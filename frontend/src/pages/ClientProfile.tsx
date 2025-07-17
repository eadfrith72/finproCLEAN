import { useQuery } from '@tanstack/react-query';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { clientApi, apiClient } from '../api/client';
import FamilyMembers from '../components/FamilyMembers';
import KiwiSaverPlanner from '../components/KiwiSaverPlanner';
import IncomeStreams from '../components/IncomeStreams';
import ExpenseManagement from '../components/ExpenseManagement';
import LumpSums from '../components/LumpSums';
import RecurringExpenses from '../components/RecurringExpenses';
import KiwiSaverAccounts from '../components/KiwiSaverAccounts';
import RiskAssessmentHistory from '../components/RiskAssessmentHistory';
import MortgagePlanner from '../components/MortgagePlanner';

interface TabProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const TabNavigation = ({ activeTab, setActiveTab }: TabProps) => {
  const tabs = [
    { id: 'personal', label: 'Overview', icon: '📋', description: 'Client details' },
    { id: 'family', label: 'Family', icon: '👥', description: 'Members & dependents' },
    { id: 'risk', label: 'Risk', icon: '⚖️', description: 'Risk assessments' },
    { id: 'income', label: 'Income', icon: '📈', description: 'Revenue streams' },
    { id: 'expenses', label: 'Expenses', icon: '📊', description: 'Spending & costs' },
    { id: 'mortgage', label: 'Mortgages', icon: '🏠', description: 'Property loans' },
    { id: 'lumpsum', label: 'Lump Sums', icon: '💰', description: 'One-off payments' },
    { id: 'recurring', label: 'Recurring', icon: '🔄', description: 'Future expenses' },
    { id: 'kiwisaver', label: 'KiwiSaver', icon: '🥝', description: 'Retirement savings' },
    { id: 'goals', label: 'Goals', icon: '🎯', description: 'Financial targets' },
    { id: 'retirement', label: 'Planning', icon: '📊', description: 'Retirement strategy' }
  ];

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '8px',
      marginBottom: '32px',
      boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
      border: '1px solid #f1f5f9',
      overflowX: 'auto'
    }}>
      <div style={{ 
        display: 'flex',
        gap: '4px',
        minWidth: 'fit-content'
      }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '16px 20px',
              border: 'none',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: '600',
              color: activeTab === tab.id ? 'white' : '#64748b',
              background: activeTab === tab.id 
                ? '#4f46e5'
                : 'transparent',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 0.3s ease',
              minWidth: '100px',
              boxShadow: activeTab === tab.id ? '0 4px 12px rgba(59, 130, 246, 0.3)' : 'none'
            }}
            onMouseEnter={(e) => {
              if (activeTab !== tab.id) {
                e.currentTarget.style.backgroundColor = '#f8fafc';
                e.currentTarget.style.color = '#475569';
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== tab.id) {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = '#64748b';
              }
            }}
          >
            <span style={{ fontSize: '20px', marginBottom: '2px' }}>{tab.icon}</span>
            <span style={{ fontSize: '13px', fontWeight: '600' }}>{tab.label}</span>
            <span style={{ 
              fontSize: '11px', 
              fontWeight: '400',
              opacity: activeTab === tab.id ? 0.9 : 0.7,
              color: activeTab === tab.id ? 'white' : '#94a3b8'
            }}>
              {tab.description}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

const PersonalDetailsTab = ({ client }: { client: any }) => {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-NZ');
  };

  const calculateAge = (dateOfBirth: string) => {
    const today = new Date();
    const birth = new Date(dateOfBirth);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
      {/* Personal Information */}
      <div className="card">
        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
          Personal Information
        </h3>
        <div style={{ display: 'grid', gap: '16px' }}>
          <div>
            <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
              Full Name
            </label>
            <div style={{ fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
              {client.full_name}
            </div>
          </div>
          
          {client.preferred_name && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Preferred Name
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                {client.preferred_name}
              </div>
            </div>
          )}
          
          {client.date_of_birth && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Date of Birth
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                {formatDate(client.date_of_birth)} (Age: {calculateAge(client.date_of_birth)})
              </div>
            </div>
          )}
          
          {client.gender && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Gender
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                {client.gender}
              </div>
            </div>
          )}
          
          {client.marital_status && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Marital Status
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937', textTransform: 'capitalize' }}>
                {client.marital_status}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Contact Information */}
      <div className="card">
        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
          Contact Information
        </h3>
        <div style={{ display: 'grid', gap: '16px' }}>
          {client.email && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Email
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                <a href={`mailto:${client.email}`} style={{ color: '#2563eb', textDecoration: 'none' }}>
                  {client.email}
                </a>
              </div>
            </div>
          )}
          
          {client.phone && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Phone
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                <a href={`tel:${client.phone}`} style={{ color: '#2563eb', textDecoration: 'none' }}>
                  {client.phone}
                </a>
              </div>
            </div>
          )}
          
          {client.mobile && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Mobile
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                <a href={`tel:${client.mobile}`} style={{ color: '#2563eb', textDecoration: 'none' }}>
                  {client.mobile}
                </a>
              </div>
            </div>
          )}
          
          {/* Address */}
          {client.addresses && client.addresses.length > 0 && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Address
              </label>
              {client.addresses.map((address: any, index: number) => (
                <div key={index} style={{ fontSize: '16px', color: '#1f2937', marginTop: '4px' }}>
                  {address.street_address && <div>{address.street_address}</div>}
                  <div>
                    {[address.suburb, address.city, address.postcode].filter(Boolean).join(', ')}
                  </div>
                  {address.country && <div>{address.country}</div>}
                  {address.address_type !== 'residential' && (
                    <div style={{ fontSize: '12px', color: '#6b7280', textTransform: 'capitalize' }}>
                      ({address.address_type})
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Employment Information */}
      <div className="card">
        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
          Employment & Financial
        </h3>
        <div style={{ display: 'grid', gap: '16px' }}>
          {client.employment_status && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Employment Status
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937', textTransform: 'capitalize' }}>
                {client.employment_status.replace('_', ' ')}
              </div>
            </div>
          )}
          
          {client.occupation && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Occupation
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                {client.occupation}
              </div>
            </div>
          )}
          
          {client.employer && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Employer
              </label>
              <div style={{ fontSize: '16px', color: '#1f2937' }}>
                {client.employer}
              </div>
            </div>
          )}
          
          {client.annual_income && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Annual Income
              </label>
              <div style={{ fontSize: '16px', fontWeight: '500', color: '#059669' }}>
                {new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(client.annual_income)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Risk & Investment Profile */}
      <div className="card">
        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
          Risk & Investment Profile
        </h3>
        <div style={{ display: 'grid', gap: '16px' }}>
          <div>
            <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
              Current Risk Profile
            </label>
            <div style={{ fontSize: '16px', color: '#1f2937', textTransform: 'capitalize' }}>
              {client.initial_risk_profile?.replace('_', ' ') || 'Not set'}
            </div>
          </div>
          
          <div>
            <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
              Retirement Risk Profile
            </label>
            <div style={{ fontSize: '16px', color: '#1f2937', textTransform: 'capitalize' }}>
              {client.retired_risk_profile?.replace('_', ' ') || 'Not set'}
            </div>
          </div>
          
          <div>
            <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
              Expected Retirement Age
            </label>
            <div style={{ fontSize: '16px', color: '#1f2937' }}>
              {client.expected_retirement_age || 65} years
            </div>
          </div>
          
          {client.target_retirement_income && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                Target Retirement Income
              </label>
              <div style={{ fontSize: '16px', fontWeight: '500', color: '#059669' }}>
                {new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(client.target_retirement_income)} per year
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


const FinancialSummaryCard = ({ client }: { client: any }) => {
  // Fetch income streams to calculate total income
  const { data: incomeStreams = [] } = useQuery({
    queryKey: ['income-streams', client?.id],
    queryFn: () => clientApi.getIncomeStreams(client.id).then(res => res.data),
    enabled: !!client?.id
  });

  const { data: expenseCategories = [] } = useQuery({
    queryKey: ['expense-categories', client?.id],
    queryFn: async () => {
      const response = await apiClient.get(`/retirement/${client.id}/expenses`);
      return response.data;
    },
    enabled: !!client?.id
  });

  const { data: lumpSums = [] } = useQuery({
    queryKey: ['lump-sums', client?.id],
    queryFn: async () => {
      const response = await apiClient.get(`/retirement/${client.id}/lump-sums`);
      return response.data;
    },
    enabled: !!client?.id
  });

  const { data: recurringExpenses = [] } = useQuery({
    queryKey: ['recurring-expenses', client?.id],
    queryFn: async () => {
      const response = await apiClient.get(`/retirement/${client.id}/recurring-expenses`);
      return response.data;
    },
    enabled: !!client?.id
  });

  // Helper function to convert to annual amount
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
  
  // Calculate total income from income streams
  const totalIncome = incomeStreams.reduce((sum: number, stream: any) => {
    return sum + getAnnualAmount(stream.current_amount || 0, stream.frequency || 'monthly');
  }, 0);
  
  const totalExpenses = expenseCategories.reduce((sum: number, expense: any) => 
    sum + getAnnualAmount(expense.current_amount || 0, expense.frequency || 'annually'), 0
  );

  // Calculate lump sum totals (income vs expenses)
  const lumpSumIncome = lumpSums
    .filter((ls: any) => ls.lump_sum_type === 'income')
    .reduce((sum: number, ls: any) => sum + (ls.amount || 0), 0);
    
  const lumpSumExpenses = lumpSums
    .filter((ls: any) => ls.lump_sum_type === 'expense')
    .reduce((sum: number, ls: any) => sum + (ls.amount || 0), 0);

  // Calculate recurring expenses (annual amount)
  const totalRecurringExpenses = recurringExpenses.reduce((sum: number, expense: any) => 
    sum + getAnnualAmount(expense.amount || 0, expense.frequency || 'annually'), 0
  );
  
  const surplus = totalIncome - totalExpenses;
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(amount);
  };

  return (
    <div className="card" style={{ marginBottom: '30px' }}>
      <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
        Financial Summary
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        <div style={{
          backgroundColor: '#d1fae5',
          padding: '16px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#065f46', marginBottom: '8px' }}>
            Total Annual Income
          </div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#059669' }}>
            {formatCurrency(totalIncome)}
          </div>
        </div>
        
        <div style={{
          backgroundColor: '#fee2e2',
          padding: '16px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#991b1b', marginBottom: '8px' }}>
            Total Annual Expenses
          </div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#dc2626' }}>
            {formatCurrency(totalExpenses)}
          </div>
        </div>
        
        <div style={{
          backgroundColor: surplus >= 0 ? '#dbeafe' : '#fef2f2',
          padding: '16px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ 
            fontSize: '12px', 
            fontWeight: '600', 
            color: surplus >= 0 ? '#1e40af' : '#991b1b', 
            marginBottom: '8px' 
          }}>
            Annual {surplus >= 0 ? 'Surplus' : 'Deficit'}
          </div>
          <div style={{ 
            fontSize: '24px', 
            fontWeight: 'bold', 
            color: surplus >= 0 ? '#2563eb' : '#dc2626' 
          }}>
            {formatCurrency(Math.abs(surplus))}
          </div>
        </div>

        <div style={{
          backgroundColor: '#f0f4ff',
          padding: '16px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#3730a3', marginBottom: '8px' }}>
            Lump Sum Income
          </div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#4f46e5' }}>
            {formatCurrency(lumpSumIncome)}
          </div>
        </div>

        <div style={{
          backgroundColor: '#fef3c7',
          padding: '16px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#92400e', marginBottom: '8px' }}>
            Lump Sum Expenses
          </div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#d97706' }}>
            {formatCurrency(lumpSumExpenses)}
          </div>
        </div>

        <div style={{
          backgroundColor: '#fef9e7',
          padding: '16px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#ca8a04', marginBottom: '8px' }}>
            Recurring Expenses (Annual)
          </div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#eab308' }}>
            {formatCurrency(totalRecurringExpenses)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function ClientProfile() {
  const { id } = useParams<{ id: string }>();
  const clientId = parseInt(id || '0');
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('personal');

  // Set active tab from URL parameter
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const { data: client, isLoading, error } = useQuery({
    queryKey: ['client', clientId],
    queryFn: () => clientApi.getClient(clientId).then(res => res.data),
    enabled: !!clientId
  });

  const { data: familyMembers = [] } = useQuery({
    queryKey: ['familyMembers', clientId],
    queryFn: () => clientApi.getFamilyMembers(clientId).then(res => res.data),
    enabled: !!clientId,
  });

  if (isLoading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '400px',
        fontSize: '16px',
        color: '#6b7280'
      }}>
        Loading client data...
      </div>
    );
  }

  if (error || !client) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '400px',
        fontSize: '16px',
        color: '#dc2626'
      }}>
        Error loading client data. Please try again.
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '30px' }}>
        <Link
          to="/clients"
          style={{ 
            color: '#6b7280', 
            textDecoration: 'none', 
            fontSize: '14px',
            display: 'inline-flex',
            alignItems: 'center',
            marginBottom: '10px'
          }}
        >
          ← Back to Clients
        </Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 'bold', margin: 0, color: '#1f2937' }}>
              {client.full_name}
            </h1>
            <p style={{ color: '#6b7280', margin: '4px 0 0 0' }}>
              Client ID: {client.id}
              {client.email && ` • ${client.email}`}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <Link
              to={`/clients/${clientId}/kiwisaver-planner`}
              className="btn btn-primary"
              style={{ 
                backgroundColor: '#10b981',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              🥝 KiwiSaver Planner
            </Link>
            <Link
              to={`/clients/${clientId}/retirement`}
              className="btn btn-primary"
              style={{ 
                backgroundColor: '#059669',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              📊 Retirement Planner
            </Link>
            <Link
              to={`/clients/${clientId}/investment-planner`}
              className="btn btn-primary"
              style={{ 
                backgroundColor: '#7c3aed',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              💼 Investment Planner
            </Link>
            <Link
              to={`/clients/${client.id}/risk-assessment`}
              className="btn"
              style={{ 
                backgroundColor: '#3b82f6',
                border: '1px solid #3b82f6',
                color: 'white',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              📊 Risk Assessment
            </Link>
            <button
              className="btn"
              style={{ 
                backgroundColor: '#f3f4f6',
                border: '1px solid #d1d5db',
                color: '#374151'
              }}
            >
              ✏️ Edit Client
            </button>
          </div>
        </div>
      </div>

      {/* Financial Summary */}
      <FinancialSummaryCard client={client} />

      {/* Tab Navigation */}
      <TabNavigation activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Tab Content */}
      <div>
        {activeTab === 'personal' && <PersonalDetailsTab client={client} />}
        {activeTab === 'family' && <FamilyMembers clientId={clientId} />}
        {activeTab === 'risk' && <RiskAssessmentHistory clientId={clientId} familyMembers={familyMembers} />}
        {activeTab === 'income' && <IncomeStreams clientId={clientId} />}
        {activeTab === 'expenses' && <ExpenseManagement clientId={clientId} />}
        {activeTab === 'mortgage' && <MortgagePlanner clientId={clientId} />}
        {activeTab === 'lumpsum' && <LumpSums clientId={clientId} />}
        {activeTab === 'recurring' && <RecurringExpenses clientId={clientId} />}
        {activeTab === 'kiwisaver' && <KiwiSaverAccounts clientId={clientId} />}
        {activeTab === 'goals' && (
          <div className="card">
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
              Financial Goals
            </h3>
            <p style={{ color: '#6b7280' }}>Financial goals management coming soon...</p>
          </div>
        )}
        {activeTab === 'retirement' && (
          <div className="card">
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
              Retirement Planning
            </h3>
            <div style={{ textAlign: 'center', padding: '40px' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>🏖️</div>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
                Ready for Retirement Planning
              </h3>
              <p style={{ color: '#6b7280', marginBottom: '20px' }}>
                Access the full retirement planner to create projections and scenarios
              </p>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <Link
                  to={`/clients/${clientId}/retirement`}
                  className="btn btn-primary"
                  style={{ 
                    backgroundColor: '#059669',
                    textDecoration: 'none'
                  }}
                >
                  Retirement Planner
                </Link>
                <Link
                  to={`/clients/${clientId}/investment-planner`}
                  className="btn btn-primary"
                  style={{ 
                    backgroundColor: '#7c3aed',
                    textDecoration: 'none'
                  }}
                >
                  Investment Planner
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}