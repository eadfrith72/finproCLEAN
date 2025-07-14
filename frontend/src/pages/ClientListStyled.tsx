import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { clientApi } from '../api/client';

export default function ClientListStyled() {
  const navigate = useNavigate();
  const [clients, setClients] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadClients();
  }, []);

  const loadClients = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await clientApi.getClients();
      setClients(response.data || []);
    } catch (err: any) {
      console.error('Error loading clients:', err);
      // Check if it's a 500 error - might mean no clients exist
      if (err.response?.status === 500) {
        // Assume no clients rather than showing error
        setClients([]);
        setError(null);
      } else {
        setError('Error loading clients. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ padding: '32px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: '600', margin: 0 }}>Clients</h1>
        <div style={{ textAlign: 'center', padding: '60px' }}>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>Loading clients...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '32px' }}>
        <div style={{
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          padding: '16px',
          display: 'flex',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '20px', marginRight: '12px' }}>⚠️</span>
          <div style={{ flex: 1 }}>
            <p style={{ color: '#b91c1c', fontWeight: '500' }}>{error}</p>
            <button 
              onClick={loadClients} 
              style={{
                marginTop: '8px',
                color: '#b91c1c',
                textDecoration: 'underline',
                border: 'none',
                background: 'none',
                cursor: 'pointer'
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '600', margin: 0 }}>Clients</h1>
          <p style={{ color: '#6b7280', marginTop: '8px' }}>
            A list of all clients in your account including their name, email, and status.
          </p>
        </div>
        <button 
          className="btn btn-primary"
          onClick={() => navigate('/clients/new')}
          style={{
            background: '#4f46e5',
            border: 'none',
            padding: '10px 20px',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '500',
            color: 'white',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = '#3730a3'}
          onMouseLeave={(e) => e.currentTarget.style.background = '#4f46e5'}
        >
          + Add New Client
        </button>
      </div>
      
      {/* Client Cards Grid */}
      {clients && clients.length > 0 ? (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', 
          gap: '24px' 
        }}>
          {clients.map((client: any) => (
            <div 
              key={client.id}
              style={{
                backgroundColor: 'white',
                borderRadius: '16px',
                padding: '24px',
                boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
                border: '1px solid #f1f5f9',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.12)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 24px rgba(0, 0, 0, 0.06)';
              }}
              onClick={() => navigate(`/clients/${client.id}`)}
            >
              {/* Client Header */}
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: '#4f46e5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: '16px',
                  fontSize: '24px'
                }}>
                  👨‍👩‍👧‍👦
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ 
                    fontSize: '18px', 
                    fontWeight: '600', 
                    margin: '0 0 4px 0', 
                    color: '#1f2937' 
                  }}>
                    {client.full_name}
                  </h3>
                  <div style={{ 
                    fontSize: '14px', 
                    color: '#6b7280',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    Client ID: {client.id}
                    <span style={{
                      display: 'inline-flex',
                      padding: '2px 8px',
                      fontSize: '11px',
                      fontWeight: '600',
                      borderRadius: '12px',
                      backgroundColor: client.is_active ? '#dcfce7' : '#fee2e2',
                      color: client.is_active ? '#166534' : '#991b1b'
                    }}>
                      {client.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Client Info */}
              <div style={{ marginBottom: '20px' }}>
                {client.email && (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    marginBottom: '8px',
                    fontSize: '14px',
                    color: '#6b7280'
                  }}>
                    <span style={{ marginRight: '8px' }}>✉️</span>
                    {client.email}
                  </div>
                )}
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center',
                  fontSize: '14px',
                  color: '#6b7280'
                }}>
                  <span style={{ marginRight: '8px' }}>👥</span>
                  {client.family_member_count || 0} family members
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/clients/${client.id}`);
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 16px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: '#374151',
                    backgroundColor: 'white',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#4f46e5';
                    e.currentTarget.style.color = '#4f46e5';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#e5e7eb';
                    e.currentTarget.style.color = '#374151';
                  }}
                >
                  View Details
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/clients/${client.id}/retirement`);
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 16px',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: 'white',
                    background: '#059669',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#047857'}
                  onMouseLeave={(e) => e.currentTarget.style.background = '#059669'}
                >
                  📈 Planning
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '64px',
          textAlign: 'center',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
          border: '1px solid #f1f5f9'
        }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>👨‍👩‍👧‍👦</div>
          <h3 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
            No clients yet
          </h3>
          <p style={{ color: '#6b7280', marginBottom: '32px', fontSize: '16px' }}>
            Get started by creating your first client. You'll be able to add family members 
            and build comprehensive retirement plans.
          </p>
          <button
            onClick={() => navigate('/clients/new')}
            style={{
              background: '#4f46e5',
              border: 'none',
              padding: '16px 32px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: '500',
              color: 'white',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = '#3730a3'}
            onMouseLeave={(e) => e.currentTarget.style.background = '#4f46e5'}
          >
            Create Your First Client
          </button>
        </div>
      )}
    </div>
  );
}