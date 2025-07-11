import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';

interface Client {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  date_of_birth?: string;
  address?: {
    city?: string;
    state?: string;
  };
  family_members?: any[];
  income_streams?: any[];
  kiwisaver_accounts?: any[];
}

export default function UserDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  // Fetch user's clients
  const { data: clients, isLoading } = useQuery({
    queryKey: ['user-clients'],
    queryFn: async () => {
      const token = localStorage.getItem('auth_token');
      const response = await axios.get('http://localhost:8002/api/clients/', {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    }
  });

  const getAge = (dateOfBirth?: string) => {
    if (!dateOfBirth) return 'N/A';
    const birth = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  return (
    <div style={{ 
      minHeight: '100vh',
      background: 'linear-gradient(to bottom right, #f8fafc, #e2e8f0)',
      padding: '40px'
    }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: '48px' }}>
          <h1 style={{ 
            fontSize: '36px', 
            fontWeight: '700', 
            color: '#1f2937',
            marginBottom: '8px'
          }}>
            My Clients
          </h1>
          <p style={{ 
            fontSize: '18px', 
            color: '#6b7280' 
          }}>
            Manage your assigned clients and their financial planning
          </p>
        </div>

        {/* Quick Stats */}
        <div style={{
          background: 'white',
          borderRadius: '20px',
          padding: '24px',
          marginBottom: '32px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', gap: '48px' }}>
            <div>
              <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>Total Clients</p>
              <p style={{ fontSize: '28px', fontWeight: '700', color: '#1f2937' }}>{clients?.length || 0}</p>
            </div>
            <div>
              <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>Active Plans</p>
              <p style={{ fontSize: '28px', fontWeight: '700', color: '#1f2937' }}>
                {clients?.filter((c: any) => c.kiwisaver_accounts?.length > 0).length || 0}
              </p>
            </div>
          </div>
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
              transition: 'transform 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
            onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            <span style={{ fontSize: '20px' }}>➕</span> Add New Client
          </button>
        </div>

        {/* Clients Grid */}
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '60px' }}>
            <p style={{ fontSize: '18px', color: '#6b7280' }}>Loading clients...</p>
          </div>
        ) : clients && clients.length > 0 ? (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
            gap: '24px'
          }}>
            {clients.map((client: Client) => (
              <div
                key={client.id}
                style={{
                  background: 'white',
                  borderRadius: '16px',
                  padding: '24px',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
                  border: '1px solid transparent'
                }}
                onClick={() => navigate(`/clients/${client.id}`)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-4px)';
                  e.currentTarget.style.boxShadow = '0 12px 30px rgba(0, 0, 0, 0.12)';
                  e.currentTarget.style.borderColor = '#3b82f6';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.08)';
                  e.currentTarget.style.borderColor = 'transparent';
                }}
              >
                {/* Client Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: '20px' }}>
                  <div style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontSize: '20px',
                    fontWeight: '600',
                    marginRight: '16px'
                  }}>
                    {client.first_name[0]}{client.last_name[0]}
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ 
                      fontSize: '20px', 
                      fontWeight: '600', 
                      color: '#1f2937',
                      marginBottom: '4px'
                    }}>
                      {client.first_name} {client.last_name}
                    </h3>
                    <p style={{ fontSize: '14px', color: '#6b7280' }}>
                      Age: {getAge(client.date_of_birth)} • {client.address?.city || 'Location not set'}
                    </p>
                  </div>
                </div>

                {/* Client Details */}
                <div style={{ 
                  borderTop: '1px solid #e5e7eb', 
                  paddingTop: '16px',
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px'
                }}>
                  <div>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '4px' }}>Family Members</p>
                    <p style={{ fontSize: '16px', fontWeight: '600', color: '#374151' }}>
                      {client.family_members?.length || 0}
                    </p>
                  </div>
                  <div>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '4px' }}>Income Streams</p>
                    <p style={{ fontSize: '16px', fontWeight: '600', color: '#374151' }}>
                      {client.income_streams?.length || 0}
                    </p>
                  </div>
                  <div>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '4px' }}>KiwiSaver</p>
                    <p style={{ fontSize: '16px', fontWeight: '600', color: '#374151' }}>
                      {client.kiwisaver_accounts?.length > 0 ? '✓' : '✗'}
                    </p>
                  </div>
                  <div>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '4px' }}>Contact</p>
                    <p style={{ fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                      {client.email ? '✓' : '✗'} {client.phone ? '✓' : '✗'}
                    </p>
                  </div>
                </div>

                {/* Quick Actions */}
                <div style={{
                  marginTop: '20px',
                  paddingTop: '20px',
                  borderTop: '1px solid #e5e7eb',
                  display: 'flex',
                  gap: '12px'
                }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/clients/${client.id}`);
                    }}
                    style={{
                      flex: 1,
                      background: '#f3f4f6',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '500',
                      color: '#374151',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#e5e7eb';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#f3f4f6';
                    }}
                  >
                    View Profile
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/clients/${client.id}/retirement`);
                    }}
                    style={{
                      flex: 1,
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '500',
                      color: 'white',
                      cursor: 'pointer',
                      transition: 'transform 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    Planning Tools
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{
            background: 'white',
            borderRadius: '20px',
            padding: '60px',
            textAlign: 'center',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📋</div>
            <h3 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
              No Clients Yet
            </h3>
            <p style={{ fontSize: '16px', color: '#6b7280', marginBottom: '24px' }}>
              Start by adding your first client to begin financial planning
            </p>
            <button
              onClick={() => navigate('/clients/new')}
              style={{
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                color: 'white',
                border: 'none',
                padding: '12px 32px',
                borderRadius: '10px',
                fontSize: '16px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'transform 0.2s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              Add Your First Client
            </button>
          </div>
        )}
      </div>
    </div>
  );
}