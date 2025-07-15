import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../api/client';
import { useEffect } from 'react';

interface DashboardCard {
  title: string;
  description: string;
  icon: string;
  color: string;
  link: string;
  stats?: string;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  
  useEffect(() => {
    console.log('AdminDashboard mounted, user:', user, 'token:', token ? 'present' : 'missing');
  }, [user, token]);
  
  // Fetch statistics
  const { data: stats, error, isLoading, isError } = useQuery({
    queryKey: ['dashboard-stats'],
    enabled: !!user && !!token, // Only run when both user and token are available
    staleTime: 0, // Force fresh fetch
    retry: 1,
    queryFn: async () => {
      console.log('Fetching dashboard stats...');
      try {
        const [clients, staff, riskProfiles] = await Promise.all([
          apiClient.get('/clients/'),
          apiClient.get('/staff/'),
          apiClient.get('/risk/profiles')
        ]);
        
        console.log('Dashboard API responses:', {
          clients: clients.data,
          clientsLength: Array.isArray(clients.data) ? clients.data.length : 'Not an array',
          staff: staff.data,
          staffLength: Array.isArray(staff.data) ? staff.data.length : 'Not an array',
          riskProfiles: riskProfiles.data,
          riskProfilesLength: Array.isArray(riskProfiles.data) ? riskProfiles.data.length : 'Not an array'
        });
        
        // Handle different possible response structures
        const clientData = Array.isArray(clients.data) ? clients.data : (clients.data?.items || clients.data?.results || []);
        const staffData = Array.isArray(staff.data) ? staff.data : (staff.data?.items || staff.data?.results || []);
        const riskProfileData = Array.isArray(riskProfiles.data) ? riskProfiles.data : (riskProfiles.data?.items || riskProfiles.data?.results || []);
        
        const result = {
          clientCount: clientData.length,
          staffCount: staffData.length,
          riskProfileCount: riskProfileData.length,
          firmStatus: 'active' // Default to active for now
        };
        
        console.log('Returning stats:', result);
        return result;
      } catch (err) {
        console.error('Error fetching dashboard stats:', err);
        throw err;
      }
    }
  });
  
  // Log query state
  console.log('Dashboard query state:', {
    isLoading,
    isError,
    error,
    stats,
    hasToken: !!localStorage.getItem('auth_token')
  });
  
  // Log any errors
  if (error) {
    console.error('Dashboard query error:', error);
  }

  const clientCards: DashboardCard[] = [
    {
      title: 'Clients',
      description: 'Manage your client base and households',
      icon: '👨‍👩‍👧‍👦',
      color: 'linear-gradient(135deg, #33b531 0%, #28a428 100%)',
      link: '/clients',
      stats: stats?.clientCount?.toString()
    },
    {
      title: 'Documents',
      description: 'Generate and manage client documents',
      icon: '📄',
      color: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
      link: '/documents'
    },
    {
      title: 'Risk Assessments',
      description: 'Configure risk profiles and questionnaires',
      icon: '📋',
      color: 'linear-gradient(135deg, #527e8a 0%, #436b70 100%)',
      link: '/risk-profiles'
    }
  ];

  const firmSetupCards: DashboardCard[] = [
    {
      title: 'Firm Settings',
      description: 'Business details and preferences',
      icon: '⚙️',
      color: 'linear-gradient(135deg, #73819a 0%, #62718a 100%)',
      link: '/settings'
    },
    {
      title: 'Staff Management',
      description: 'Manage team members and permissions',
      icon: '👥',
      color: 'linear-gradient(135deg, #6e7f79 0%, #5d6e68 100%)',
      link: '/staff',
      stats: stats?.staffCount?.toString()
    }
  ];

  const assumptionCards: DashboardCard[] = [
    {
      title: 'Tax Rates',
      description: 'Configure personal income tax rates and brackets',
      icon: '📊',
      color: 'linear-gradient(135deg, #936e52 0%, #7f5d42 100%)',
      link: '/tax-rates'
    },
    {
      title: 'Risk Profiles',
      description: 'Manage firm risk profiles and return assumptions',
      icon: '📈',
      color: 'linear-gradient(135deg, #63836e 0%, #52725d 100%)',
      link: '/risk-profiles'
    },
    {
      title: 'KiwiSaver Defaults',
      description: 'Government contributions and default rates',
      icon: '🥝',
      color: 'linear-gradient(135deg, #657fa0 0%, #546e87 100%)',
      link: '/settings?tab=kiwisaver'
    },
    {
      title: 'Inflation & Economics',
      description: 'Economic assumptions for projections',
      icon: '📉',
      color: 'linear-gradient(135deg, #a67457 0%, #926347 100%)',
      link: '/settings?tab=economics'
    },
    {
      title: 'Life Expectancy',
      description: 'Retirement age and longevity assumptions',
      icon: '⏰',
      color: 'linear-gradient(135deg, #856b9e 0%, #745a8b 100%)',
      link: '/settings?tab=retirement'
    },
    {
      title: 'NZ Super Rates',
      description: 'Government pension amounts',
      icon: '🏛️',
      color: 'linear-gradient(135deg, #748391 0%, #637280 100%)',
      link: '/settings?tab=super'
    },
    {
      title: 'Compliance',
      description: 'Review requirements and documentation',
      icon: '✓',
      color: 'linear-gradient(135deg, #628369 0%, #517258 100%)',
      link: '/settings?tab=compliance'
    }
  ];

  const investmentCards: DashboardCard[] = [
    {
      title: 'Asset Classes',
      description: 'Define asset types and risk characteristics',
      icon: '💼',
      color: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
      link: '/asset-classes'
    },
    {
      title: 'Approved Investments',
      description: 'Manage approved investment products',
      icon: '📌',
      color: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
      link: '/approved-investments'
    },
    {
      title: 'Model Portfolios',
      description: 'Create portfolios with target allocations',
      icon: '🎯',
      color: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
      link: '/model-portfolios'
    }
  ];

  const renderCardGrid = (cards: DashboardCard[], title: string) => (
    <div style={{ marginBottom: '48px' }}>
      <h2 style={{ 
        fontSize: '24px', 
        fontWeight: '600', 
        color: '#1f2937',
        marginBottom: '24px'
      }}>
        {title}
      </h2>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
        gap: '14px'
      }}>
        {cards.map((card) => (
          <div
            key={card.title}
            onClick={() => navigate(card.link)}
            style={{
              background: card.color,
              borderRadius: '10px',
              padding: '14px',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 3px 8px rgba(0, 0, 0, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.1)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(0, 0, 0, 0.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.1)';
            }}
          >
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ 
                fontSize: '28px', 
                marginBottom: '10px',
                filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))'
              }}>
                {card.icon}
              </div>
              <h3 style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                color: 'white',
                marginBottom: '4px',
                textShadow: '0 1px 2px rgba(0,0,0,0.2)'
              }}>
                {card.title}
                {card.stats && (
                  <span style={{
                    marginLeft: '8px',
                    fontSize: '18px',
                    fontWeight: '700',
                    opacity: 0.9
                  }}>
                    {card.stats}
                  </span>
                )}
              </h3>
              <p style={{ 
                fontSize: '13px', 
                color: 'rgba(255, 255, 255, 0.85)',
                lineHeight: '1.3',
                textShadow: '0 1px 2px rgba(0,0,0,0.1)'
              }}>
                {card.description}
              </p>
            </div>
            
            {/* Decorative background element */}
            <div style={{
              position: 'absolute',
              top: '-50%',
              right: '-20%',
              width: '200%',
              height: '200%',
              background: 'rgba(255, 255, 255, 0.1)',
              borderRadius: '50%',
              transform: 'rotate(45deg)'
            }} />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{ 
      minHeight: '100vh',
      background: '#f7f8fb',
      padding: '32px',
      fontFamily: 'Raleway, sans-serif'
    }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: '48px' }}>
          <h1 style={{ 
            fontSize: '32px', 
            fontWeight: '700', 
            color: '#1f2937',
            marginBottom: '8px'
          }}>
            Welcome back, {user?.first_name}
          </h1>
          <p style={{ 
            fontSize: '18px', 
            color: '#6b7280' 
          }}>
            Manage your firm and help clients achieve their financial goals
          </p>
        </div>

        {/* Quick Stats Banner */}
        {isLoading && (
          <div style={{
            background: 'white',
            borderRadius: '16px',
            padding: '24px',
            marginBottom: '40px',
            textAlign: 'center',
            color: '#6b7280',
            maxWidth: '800px',
            margin: '0 auto 40px auto'
          }}>
            Loading statistics...
          </div>
        )}
        {!isLoading && (
        <div style={{
          background: 'white',
          borderRadius: '12px',
          padding: '12px 20px',
          marginBottom: '32px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '20px',
          maxWidth: '720px',
          margin: '0 auto 32px auto'
        }}>
          <div>
            <p style={{ color: '#6b7280', fontSize: '11px', marginBottom: '1px' }}>Active Clients</p>
            <p style={{ fontSize: '20px', fontWeight: '700', color: '#1f2937' }}>{stats?.clientCount || 0}</p>
          </div>
          <div>
            <p style={{ color: '#6b7280', fontSize: '11px', marginBottom: '1px' }}>Team Members</p>
            <p style={{ fontSize: '20px', fontWeight: '700', color: '#1f2937' }}>{stats?.staffCount || 0}</p>
          </div>
          <div>
            <p style={{ color: '#6b7280', fontSize: '11px', marginBottom: '1px' }}>Risk Profiles</p>
            <p style={{ fontSize: '20px', fontWeight: '700', color: '#1f2937' }}>{stats?.riskProfileCount || 0}</p>
          </div>
          <div>
            <p style={{ color: '#6b7280', fontSize: '11px', marginBottom: '1px' }}>Firm Status</p>
            <p style={{ fontSize: '16px', fontWeight: '600', color: stats?.firmStatus?.toLowerCase() === 'active' ? '#10b981' : '#ef4444' }}>
              {stats?.firmStatus?.toLowerCase() === 'active' ? '✓ Active' : '⚠ Inactive'}
            </p>
          </div>
        </div>
        )}

        {/* Client Management Section */}
        {renderCardGrid(clientCards, 'Client Management')}

        {/* Firm Setup Section */}
        {renderCardGrid(firmSetupCards, 'Firm Configuration')}

        {/* Financial Assumptions Section */}
        {renderCardGrid(assumptionCards, 'Financial Assumptions')}

        {/* Investment Management Section */}
        {renderCardGrid(investmentCards, 'Investment Management')}
      </div>
    </div>
  );
}