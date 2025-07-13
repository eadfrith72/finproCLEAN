import { type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import logoImage from '../assets/logo_black_colour.png';

interface LayoutProps {
  children: ReactNode;
  minimal?: boolean;
}

export default function Layout({ children, minimal = false }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, hasPermission, logout } = useAuth();

  // Check if we're on the dashboard or other pages that should have minimal layout
  const isDashboard = location.pathname === '/' || location.pathname === '/dashboard';
  const showMinimal = minimal || isDashboard;

  if (showMinimal) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#f7f8fb' }}>
        {/* FinPro Logo in top left */}
        <div style={{
          position: 'absolute',
          top: '20px',
          left: '40px',
          zIndex: 10
        }}>
          <Link 
            to="/" 
            style={{ 
              display: 'flex',
              alignItems: 'center',
              textDecoration: 'none'
            }}
          >
            <img 
              src="./logo_black_colour.png" 
              alt="FinPro - Beautiful Financial Advice Software" 
              style={{ 
                height: '40px',
                width: 'auto',
                display: 'block'
              }}
              onError={(e) => {
                console.error('FinPro logo failed to load from:', e.currentTarget.src);
                console.log('Attempting alternative path...');
                
                // Try alternative path
                if (e.currentTarget.src.includes('./logo_black_colour.png')) {
                  e.currentTarget.src = '/logo_black_colour.png';
                  return;
                }
                
                // Create fallback text if all paths fail
                const fallback = document.createElement('div');
                fallback.innerHTML = '<span style="font-family: Raleway, sans-serif; font-size: 24px; font-weight: 700; color: #33b531;">FinPRO</span>';
                fallback.style.display = 'flex';
                fallback.style.alignItems = 'center';
                e.currentTarget.parentNode?.replaceChild(fallback, e.currentTarget);
              }}
              onLoad={() => console.log('FinPro logo loaded successfully from:', document.querySelector('img[alt*="FinPro"]')?.src)}
            />
          </Link>
        </div>
        
        {/* Minimal header with user menu */}
        <div style={{
          position: 'absolute',
          top: '20px',
          right: '40px',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
          zIndex: 10
        }}>
          <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '12px 20px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>
                {user?.first_name} {user?.last_name}
              </div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>
                {user?.role?.replace('_', ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
              </div>
            </div>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #33b531 0%, #28a428 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: '600',
              fontSize: '16px'
            }}>
              {user?.first_name?.[0]}{user?.last_name?.[0]}
            </div>
          </div>
          <button
            onClick={logout}
            style={{
              background: 'white',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 16px',
              fontSize: '14px',
              color: '#6b7280',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#33b531';
              e.currentTarget.style.transform = 'scale(1.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#6b7280';
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            Logout
          </button>
        </div>
        {children}
      </div>
    );
  }

  // Regular layout with navigation for non-dashboard pages
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f7f8fb' }}>
      <nav style={{ 
        backgroundColor: 'white', 
        borderBottom: '1px solid #d8d8d8',
        padding: '0 20px'
      }}>
        <div style={{ 
          maxWidth: '1200px', 
          margin: '0 auto', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          height: '64px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Link 
              to="/" 
              style={{ 
                display: 'flex',
                alignItems: 'center',
                textDecoration: 'none'
              }}
            >
              <img 
                src="/logo_black_colour.png" 
                alt="FinPro - Beautiful Financial Advice Software" 
                style={{ 
                  height: '40px',
                  width: 'auto',
                  display: 'block'
                }}
                onError={(e) => {
                  console.error('FinPro logo failed to load, showing fallback');
                  // Create fallback text
                  const fallback = document.createElement('div');
                  fallback.innerHTML = '<span style="font-family: Raleway, sans-serif; font-size: 24px; font-weight: 700;"><span style="color: #33b531;">Fin</span><span style="color: #2d3748;">PRO</span></span>';
                  fallback.style.display = 'flex';
                  fallback.style.alignItems = 'center';
                  e.currentTarget.parentNode?.replaceChild(fallback, e.currentTarget);
                }}
                onLoad={() => console.log('FinPro logo loaded successfully')}
              />
            </Link>
            <div style={{ marginLeft: '40px', display: 'flex', gap: '30px' }}>
              <button
                onClick={() => navigate('/')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#33b531',
                  textDecoration: 'none',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  padding: '0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                ← Back to Dashboard
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>
                {user?.first_name} {user?.last_name}
              </div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>
                {user?.firm?.name}
              </div>
            </div>
            <button
              onClick={logout}
              style={{
                background: 'none',
                border: '1px solid #d8d8d8',
                borderRadius: '6px',
                padding: '8px 16px',
                fontSize: '14px',
                color: '#6b7280',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = '#33b531';
                e.currentTarget.style.color = '#33b531';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = '#d8d8d8';
                e.currentTarget.style.color = '#6b7280';
              }}
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <main className="container">
        {children}
      </main>
    </div>
  );
}