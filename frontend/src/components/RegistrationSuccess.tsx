import React from 'react';
import { Link } from 'react-router-dom';

const RegistrationSuccess: React.FC = () => {
  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    }}>
      <div style={{ 
        maxWidth: '520px', 
        width: '100%', 
        background: 'white', 
        borderRadius: '16px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        overflow: 'hidden'
      }}>
        <div style={{ padding: '48px 32px', textAlign: 'center' }}>
          {/* Success Icon */}
          <div style={{ 
            width: '80px', 
            height: '80px', 
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 24px',
            fontSize: '36px'
          }}>
            ✓
          </div>

          {/* Success Message */}
          <h1 style={{ 
            fontSize: '28px', 
            fontWeight: '700', 
            color: '#1f2937', 
            marginBottom: '16px',
            margin: 0
          }}>
            Registration Successful!
          </h1>
          
          <p style={{ 
            color: '#6b7280', 
            fontSize: '16px', 
            lineHeight: '1.6',
            marginBottom: '32px'
          }}>
            Thank you for registering with FinPro. We've sent a verification email to your administrator email address.
          </p>

          {/* Next Steps */}
          <div style={{ 
            background: '#f9fafb',
            border: '1px solid #e5e7eb',
            borderRadius: '12px',
            padding: '24px',
            marginBottom: '32px',
            textAlign: 'left'
          }}>
            <h3 style={{ 
              fontSize: '18px', 
              fontWeight: '600', 
              color: '#1f2937',
              marginBottom: '16px'
            }}>
              Next Steps:
            </h3>
            <ol style={{ 
              color: '#374151',
              fontSize: '14px',
              lineHeight: '1.6',
              paddingLeft: '20px',
              margin: 0
            }}>
              <li style={{ marginBottom: '8px' }}>
                <strong>Check your email</strong> - We've sent a verification link to your administrator email
              </li>
              <li style={{ marginBottom: '8px' }}>
                <strong>Verify your account</strong> - Click the link in the email to activate your firm account
              </li>
              <li style={{ marginBottom: '8px' }}>
                <strong>Complete setup</strong> - Add your first clients and configure your firm settings
              </li>
              <li>
                <strong>Invite your team</strong> - Add advisers and assistants to your firm
              </li>
            </ol>
          </div>

          {/* Important Notes */}
          <div style={{ 
            background: '#eff6ff',
            border: '1px solid #dbeafe',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '32px'
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ fontSize: '20px', marginTop: '2px' }}>💡</div>
              <div style={{ textAlign: 'left' }}>
                <h4 style={{ 
                  fontSize: '16px', 
                  fontWeight: '600', 
                  color: '#1e40af',
                  margin: '0 0 8px 0'
                }}>
                  Important Notes:
                </h4>
                <ul style={{ 
                  color: '#374151',
                  fontSize: '14px',
                  lineHeight: '1.6',
                  paddingLeft: '20px',
                  margin: 0
                }}>
                  <li style={{ marginBottom: '4px' }}>
                    The verification email may take up to 5 minutes to arrive
                  </li>
                  <li style={{ marginBottom: '4px' }}>
                    Check your spam folder if you don't see the email
                  </li>
                  <li style={{ marginBottom: '4px' }}>
                    Your account will be active for 24 hours after verification
                  </li>
                  <li>
                    Contact support if you need assistance: support@finpro.com
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '16px',
            alignItems: 'center'
          }}>
            <Link 
              to="/login"
              style={{
                display: 'inline-block',
                padding: '14px 32px',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                textDecoration: 'none',
                borderRadius: '8px',
                fontSize: '16px',
                fontWeight: '600',
                transition: 'all 0.2s ease',
                width: '200px',
                textAlign: 'center'
              }}
            >
              Go to Login
            </Link>
            
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: '12px 24px',
                background: 'transparent',
                color: '#6b7280',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              Resend Verification Email
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegistrationSuccess;