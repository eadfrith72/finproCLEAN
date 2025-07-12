import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';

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
  const { user } = useAuth();
  
  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const token = localStorage.getItem('auth_token');
      const headers = { Authorization: `Bearer ${token}` };
      
      const [clients, staff] = await Promise.all([
        axios.get('http://localhost:8002/api/clients/', { headers }),
        axios.get('http://localhost:8002/api/staff/', { headers })
      ]);
      
      return {
        clientCount: clients.data.length,
        staffCount: staff.data.length
      };
    }
  });

  const clientCards: DashboardCard[] = [
    {
      title: 'Clients',
      description: 'Manage your client base and households',
      icon: '👥',
      color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      link: '/clients',
      stats: stats?.clientCount?.toString()
    },
    {
      title: 'Risk Assessments',
      description: 'Configure risk profiles and questionnaires',
      icon: '📊',
      color: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      link: '/risk-profiles'
    },
    {
      title: 'Retirement Planning',
      description: 'Quick access to retirement projections',
      icon: '🏖️',
      color: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      link: '/clients'
    }
  ];

  const firmSetupCards: DashboardCard[] = [
    {
      title: 'Firm Settings',
      description: 'Business details and preferences',
      icon: '🏢',
      color: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      link: '/settings'
    },
    {
      title: 'Staff Management',
      description: 'Manage team members and permissions',
      icon: '👔',
      color: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
      link: '/staff',
      stats: stats?.staffCount?.toString()
    }
  ];

  const assumptionCards: DashboardCard[] = [
    {
      title: 'Tax Rates',
      description: 'Configure personal income tax rates and brackets',
      icon: '💰',
      color: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
      link: '/tax-rates'
    },
    {
      title: 'Investment Returns',
      description: 'Set default return assumptions by risk profile',
      icon: '📈',
      color: 'linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)',
      link: '/settings?tab=returns'
    },
    {
      title: 'KiwiSaver Defaults',
      description: 'Government contributions and default rates',
      icon: '🇳🇿',
      color: 'linear-gradient(135deg, #cfd9df 0%, #e2ebf0 100%)',
      link: '/settings?tab=kiwisaver'
    },
    {
      title: 'Inflation & Economics',
      description: 'Economic assumptions for projections',
      icon: '📉',
      color: 'linear-gradient(135deg, #a3bded 0%, #6991c7 100%)',
      link: '/settings?tab=economics'
    },
    {
      title: 'Life Expectancy',
      description: 'Retirement age and longevity assumptions',
      icon: '👴',
      color: 'linear-gradient(135deg, #9795f0 0%, #fbc8d4 100%)',
      link: '/settings?tab=retirement'
    },
    {
      title: 'NZ Super Rates',
      description: 'Government pension amounts',
      icon: '🏛️',
      color: 'linear-gradient(135deg, #a7a6cb 0%, #8989ba 100%)',
      link: '/settings?tab=super'
    },
    {
      title: 'Compliance',
      description: 'Review requirements and documentation',
      icon: '📋',
      color: 'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
      link: '/settings?tab=compliance'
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
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: '24px'
      }}>
        {cards.map((card) => (
          <div
            key={card.title}
            onClick={() => navigate(card.link)}
            style={{
              background: card.color,
              borderRadius: '20px',
              padding: '32px',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.1)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-8px) scale(1.02)';
              e.currentTarget.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0) scale(1)';
              e.currentTarget.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.1)';
            }}
          >
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ 
                fontSize: '48px', 
                marginBottom: '16px',
                filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))'
              }}>
                {card.icon}
              </div>
              <h3 style={{ 
                fontSize: '22px', 
                fontWeight: '600', 
                color: 'white',
                marginBottom: '8px',
                textShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}>
                {card.title}
                {card.stats && (
                  <span style={{
                    marginLeft: '12px',
                    fontSize: '28px',
                    fontWeight: '700',
                    opacity: 0.9
                  }}>
                    {card.stats}
                  </span>
                )}
              </h3>
              <p style={{ 
                fontSize: '16px', 
                color: 'rgba(255, 255, 255, 0.9)',
                lineHeight: '1.5',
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
      background: 'linear-gradient(to bottom right, #f8fafc, #e2e8f0)',
      padding: '40px'
    }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: '48px' }}>
          <h1 style={{ 
            fontSize: '40px', 
            fontWeight: '700', 
            color: '#1f2937',
            marginBottom: '8px'
          }}>
            Welcome back, {user?.first_name} 👋
          </h1>
          <p style={{ 
            fontSize: '18px', 
            color: '#6b7280' 
          }}>
            Manage your firm and help clients achieve their financial goals
          </p>
        </div>

        {/* Quick Stats Banner */}
        <div style={{
          background: 'white',
          borderRadius: '20px',
          padding: '32px',
          marginBottom: '48px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '32px'
        }}>
          <div>
            <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>Active Clients</p>
            <p style={{ fontSize: '32px', fontWeight: '700', color: '#1f2937' }}>{stats?.clientCount || 0}</p>
          </div>
          <div>
            <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>Team Members</p>
            <p style={{ fontSize: '32px', fontWeight: '700', color: '#1f2937' }}>{stats?.staffCount || 0}</p>
          </div>
          <div>
            <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>Risk Profiles</p>
            <p style={{ fontSize: '32px', fontWeight: '700', color: '#1f2937' }}>4</p>
          </div>
          <div>
            <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>Firm Status</p>
            <p style={{ fontSize: '24px', fontWeight: '600', color: '#10b981' }}>✓ Active</p>
          </div>
        </div>

        {/* Client Management Section */}
        {renderCardGrid(clientCards, 'Client Management')}

        {/* Firm Setup Section */}
        {renderCardGrid(firmSetupCards, 'Firm Configuration')}

        {/* Financial Assumptions Section */}
        {renderCardGrid(assumptionCards, 'Financial Assumptions')}

        {/* Quick Actions */}
        <div style={{
          background: 'white',
          borderRadius: '20px',
          padding: '32px',
          marginTop: '48px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)'
        }}>
          <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '20px' }}>Quick Actions</h3>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <button
              onClick={() => navigate('/clients/new')}
              style={{
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '10px',
                fontSize: '16px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'transform 0.2s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              ➕ Add New Client
            </button>
            <button
              onClick={() => navigate('/staff')}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '10px',
                fontSize: '16px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'transform 0.2s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              📧 Invite Team Member
            </button>
            <button
              onClick={() => navigate('/settings')}
              style={{
                background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '10px',
                fontSize: '16px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'transform 0.2s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              ⚙️ Configure Assumptions
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}