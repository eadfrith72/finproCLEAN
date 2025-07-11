import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { clientApi } from '../api/client';

interface StepProps {
  isActive: boolean;
  isCompleted: boolean;
  stepNumber: number;
  title: string;
  description: string;
}

const StepIndicator = ({ isActive, isCompleted, stepNumber, title, description }: StepProps) => (
  <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px' }}>
    <div style={{
      width: '48px',
      height: '48px',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isCompleted ? '#10b981' : isActive ? '#3b82f6' : '#e5e7eb',
      color: isCompleted || isActive ? 'white' : '#6b7280',
      fontSize: '18px',
      fontWeight: '600',
      marginRight: '16px',
      transition: 'all 0.3s ease'
    }}>
      {isCompleted ? '✓' : stepNumber}
    </div>
    <div>
      <div style={{
        fontSize: '16px',
        fontWeight: '600',
        color: isActive ? '#3b82f6' : isCompleted ? '#10b981' : '#374151'
      }}>
        {title}
      </div>
      <div style={{ fontSize: '14px', color: '#6b7280' }}>
        {description}
      </div>
    </div>
  </div>
);

const ProgressBar = ({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) => (
  <div style={{
    width: '100%',
    height: '8px',
    backgroundColor: '#e5e7eb',
    borderRadius: '4px',
    overflow: 'hidden',
    marginBottom: '32px'
  }}>
    <div style={{
      width: `${(currentStep / totalSteps) * 100}%`,
      height: '100%',
      backgroundColor: '#3b82f6',
      borderRadius: '4px',
      transition: 'width 0.5s ease'
    }} />
  </div>
);

const WelcomeStep = ({ onNext }: { onNext: () => void }) => (
  <div style={{
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: '16px',
    padding: '48px',
    textAlign: 'center',
    color: 'white',
    marginBottom: '32px'
  }}>
    <div style={{ fontSize: '64px', marginBottom: '24px' }}>🏠</div>
    <h1 style={{ fontSize: '32px', fontWeight: 'bold', margin: '0 0 16px 0' }}>
      Welcome to FinPro
    </h1>
    <p style={{ fontSize: '18px', opacity: 0.9, marginBottom: '32px', maxWidth: '600px', margin: '0 auto 32px auto' }}>
      Let's set up your new client in just a few simple steps. We'll create a client record for a household or family, 
      then add individual family members with their financial details.
    </p>
    <button
      onClick={onNext}
      style={{
        backgroundColor: 'white',
        color: '#667eea',
        border: 'none',
        padding: '16px 32px',
        borderRadius: '8px',
        fontSize: '16px',
        fontWeight: '600',
        cursor: 'pointer',
        transition: 'transform 0.2s ease',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)'
      }}
      onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
      onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
    >
      Get Started →
    </button>
  </div>
);

const ClientInfoStep = ({ 
  formData, 
  setFormData, 
  onNext, 
  onBack 
}: { 
  formData: any;
  setFormData: (data: any) => void;
  onNext: () => void;
  onBack: () => void;
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.first_name) {
      alert('Client/Family name is required.');
      return;
    }
    onNext();
  };

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '32px',
      boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
      border: '1px solid #f1f5f9',
      maxWidth: '100%',
      overflow: 'hidden'
    }}>
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>👨‍👩‍👧‍👦</div>
        <h2 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0', color: '#1f2937' }}>
          Client Information
        </h2>
        <p style={{ color: '#6b7280', fontSize: '16px' }}>
          Tell us about this client household or family
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{ width: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '32px', width: '100%', boxSizing: 'border-box' }}>
          <div style={{ position: 'relative' }}>
            <label style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#1f2937',
              display: 'block',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Client/Family Name *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                required
                placeholder="e.g., Smith, Johnson, Brown"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '16px 20px',
                  border: '2px solid #f1f5f9',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '500',
                  transition: 'all 0.3s ease',
                  outline: 'none',
                  backgroundColor: '#fafbfc',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.backgroundColor = 'white';
                  e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#f1f5f9';
                  e.target.style.backgroundColor = '#fafbfc';
                  e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                }}
              />
              <div style={{
                position: 'absolute',
                top: '50%',
                right: '16px',
                transform: 'translateY(-50%)',
                fontSize: '18px',
                opacity: 0.5
              }}>
                🏠
              </div>
            </div>
            <div style={{ 
              fontSize: '13px', 
              color: '#6b7280', 
              marginTop: '8px',
              fontStyle: 'italic',
              backgroundColor: '#f8fafc',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0'
            }}>
              Preview: "{formData.first_name} {formData.last_name}"
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <label style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#1f2937',
              display: 'block',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Suffix
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                placeholder="Family, Household, Trust"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '16px 20px',
                  border: '2px solid #f1f5f9',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '500',
                  transition: 'all 0.3s ease',
                  outline: 'none',
                  backgroundColor: '#fafbfc',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.backgroundColor = 'white';
                  e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#f1f5f9';
                  e.target.style.backgroundColor = '#fafbfc';
                  e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                }}
              />
              <div style={{
                position: 'absolute',
                top: '50%',
                right: '16px',
                transform: 'translateY(-50%)',
                fontSize: '18px',
                opacity: 0.5
              }}>
                🏷️
              </div>
            </div>
            <div style={{ 
              fontSize: '13px', 
              color: '#6b7280', 
              marginTop: '8px',
              padding: '4px 0'
            }}>
              Common: Family, Household, Trust
            </div>
          </div>
        </div>

        <div style={{ marginBottom: '32px' }}>
          <label style={{
            fontSize: '14px',
            fontWeight: '600',
            color: '#1f2937',
            display: 'block',
            marginBottom: '10px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
          }}>
            Display Name (Optional)
          </label>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              name="preferred_name"
              value={formData.preferred_name}
              onChange={handleChange}
              placeholder="Alternative name to display"
              style={{
                width: '100%',
                padding: '16px 20px 16px 50px',
                border: '2px solid #f1f5f9',
                borderRadius: '12px',
                fontSize: '16px',
                fontWeight: '500',
                transition: 'all 0.3s ease',
                outline: 'none',
                backgroundColor: '#fafbfc',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#3b82f6';
                e.target.style.backgroundColor = 'white';
                e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#f1f5f9';
                e.target.style.backgroundColor = '#fafbfc';
                e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
              }}
            />
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '16px',
              transform: 'translateY(-50%)',
              fontSize: '18px',
              opacity: 0.5
            }}>
              ✨
            </div>
          </div>
          <div style={{ 
            fontSize: '13px', 
            color: '#6b7280', 
            marginTop: '8px',
            padding: '4px 0'
          }}>
            This will be shown in lists and reports if provided
          </div>
        </div>

        <div style={{ display: 'flex', gap: '20px', justifyContent: 'space-between', marginTop: '40px' }}>
          <button
            type="button"
            onClick={onBack}
            style={{
              padding: '16px 32px',
              border: '2px solid #e2e8f0',
              borderRadius: '12px',
              fontSize: '16px',
              fontWeight: '600',
              color: '#64748b',
              backgroundColor: 'white',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#cbd5e1';
              e.currentTarget.style.color = '#475569';
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#e2e8f0';
              e.currentTarget.style.color = '#64748b';
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
            }}
          >
            ← Back
          </button>
          <button
            type="submit"
            style={{
              padding: '16px 32px',
              border: 'none',
              borderRadius: '12px',
              fontSize: '16px',
              fontWeight: '600',
              color: 'white',
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 4px 16px rgba(59, 130, 246, 0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 8px 24px rgba(59, 130, 246, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(59, 130, 246, 0.3)';
            }}
          >
            Continue →
          </button>
        </div>
      </form>
    </div>
  );
};

const ContactInfoStep = ({ 
  formData, 
  setFormData, 
  onNext, 
  onBack 
}: { 
  formData: any;
  setFormData: (data: any) => void;
  onNext: () => void;
  onBack: () => void;
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNext();
  };

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '32px',
      boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
      border: '1px solid #f1f5f9',
      maxWidth: '100%',
      overflow: 'hidden'
    }}>
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>📞</div>
        <h2 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0', color: '#1f2937' }}>
          Contact Information
        </h2>
        <p style={{ color: '#6b7280', fontSize: '16px' }}>
          How can we reach this client?
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{ width: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px', marginBottom: '32px', width: '100%', boxSizing: 'border-box' }}>
          <div style={{ position: 'relative' }}>
            <label style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#1f2937',
              display: 'block',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Primary Email
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="contact@example.com"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '16px 20px 16px 50px',
                  border: '2px solid #f1f5f9',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '500',
                  transition: 'all 0.3s ease',
                  outline: 'none',
                  backgroundColor: '#fafbfc',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.backgroundColor = 'white';
                  e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#f1f5f9';
                  e.target.style.backgroundColor = '#fafbfc';
                  e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                }}
              />
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '16px',
                transform: 'translateY(-50%)',
                fontSize: '18px',
                opacity: 0.5
              }}>
                📧
              </div>
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <label style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#1f2937',
              display: 'block',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Primary Phone
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="09-123-4567"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '16px 20px 16px 50px',
                  border: '2px solid #f1f5f9',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '500',
                  transition: 'all 0.3s ease',
                  outline: 'none',
                  backgroundColor: '#fafbfc',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.backgroundColor = 'white';
                  e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#f1f5f9';
                  e.target.style.backgroundColor = '#fafbfc';
                  e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                }}
              />
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '16px',
                transform: 'translateY(-50%)',
                fontSize: '18px',
                opacity: 0.5
              }}>
                📞
              </div>
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <label style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#1f2937',
              display: 'block',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Mobile
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="tel"
                name="mobile"
                value={formData.mobile}
                onChange={handleChange}
                placeholder="021-123-4567"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  padding: '16px 20px 16px 50px',
                  border: '2px solid #f1f5f9',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '500',
                  transition: 'all 0.3s ease',
                  outline: 'none',
                  backgroundColor: '#fafbfc',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.backgroundColor = 'white';
                  e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#f1f5f9';
                  e.target.style.backgroundColor = '#fafbfc';
                  e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                }}
              />
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '16px',
                transform: 'translateY(-50%)',
                fontSize: '18px',
                opacity: 0.5
              }}>
                📱
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: '32px' }}>
          <label style={{
            fontSize: '14px',
            fontWeight: '600',
            color: '#1f2937',
            display: 'block',
            marginBottom: '10px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
          }}>
            Notes
          </label>
          <div style={{ position: 'relative' }}>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              rows={4}
              placeholder="Additional notes about this client..."
              style={{
                width: '100%',
                padding: '16px 20px 16px 50px',
                border: '2px solid #f1f5f9',
                borderRadius: '12px',
                fontSize: '16px',
                fontWeight: '500',
                resize: 'vertical',
                transition: 'all 0.3s ease',
                outline: 'none',
                backgroundColor: '#fafbfc',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                fontFamily: 'inherit',
                minHeight: '120px'
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#3b82f6';
                e.target.style.backgroundColor = 'white';
                e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#f1f5f9';
                e.target.style.backgroundColor = '#fafbfc';
                e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
              }}
            />
            <div style={{
              position: 'absolute',
              top: '16px',
              left: '16px',
              fontSize: '18px',
              opacity: 0.5
            }}>
              📝
            </div>
          </div>
          <div style={{ 
            fontSize: '13px', 
            color: '#6b7280', 
            marginTop: '8px',
            padding: '4px 0'
          }}>
            Any important information about this client
          </div>
        </div>

        <div style={{ display: 'flex', gap: '20px', justifyContent: 'space-between', marginTop: '40px' }}>
          <button
            type="button"
            onClick={onBack}
            style={{
              padding: '16px 32px',
              border: '2px solid #e2e8f0',
              borderRadius: '12px',
              fontSize: '16px',
              fontWeight: '600',
              color: '#64748b',
              backgroundColor: 'white',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#cbd5e1';
              e.currentTarget.style.color = '#475569';
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#e2e8f0';
              e.currentTarget.style.color = '#64748b';
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
            }}
          >
            ← Back
          </button>
          <button
            type="submit"
            style={{
              padding: '16px 32px',
              border: 'none',
              borderRadius: '12px',
              fontSize: '16px',
              fontWeight: '600',
              color: 'white',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 8px 24px rgba(16, 185, 129, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(16, 185, 129, 0.3)';
            }}
          >
            🚀 Create Client
          </button>
        </div>
      </form>
    </div>
  );
};

const CompletionStep = ({ 
  clientName, 
  onAddFamily,
  onGoToClient
}: { 
  clientName: string;
  onAddFamily: () => void;
  onGoToClient: () => void;
}) => (
  <div style={{
    backgroundColor: 'white',
    borderRadius: '16px',
    padding: '48px',
    boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
    border: '1px solid #f1f5f9',
    textAlign: 'center'
  }}>
    <div style={{ fontSize: '64px', marginBottom: '24px' }}>🎉</div>
    <h2 style={{ fontSize: '28px', fontWeight: 'bold', margin: '0 0 16px 0', color: '#1f2937' }}>
      Client Created Successfully!
    </h2>
    <p style={{ fontSize: '18px', color: '#6b7280', marginBottom: '32px' }}>
      <strong>{clientName}</strong> has been added to your client list.
    </p>

    <div style={{ 
      backgroundColor: '#f8fafc', 
      padding: '24px', 
      borderRadius: '12px', 
      marginBottom: '32px',
      border: '1px solid #e2e8f0'
    }}>
      <h3 style={{ fontSize: '18px', fontWeight: '600', margin: '0 0 12px 0', color: '#1f2937' }}>
        What's Next?
      </h3>
      <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
        Now you can add individual family members with their personal details, employment information, 
        and financial data to start building their retirement plan.
      </p>
    </div>

    <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
      <button
        onClick={onAddFamily}
        style={{
          padding: '16px 32px',
          border: 'none',
          borderRadius: '8px',
          fontSize: '16px',
          fontWeight: '600',
          color: 'white',
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          cursor: 'pointer',
          transition: 'transform 0.2s ease',
          boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
        }}
        onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
        onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
      >
        👥 Add Family Members
      </button>
      <button
        onClick={onGoToClient}
        style={{
          padding: '16px 32px',
          border: '2px solid #e5e7eb',
          borderRadius: '8px',
          fontSize: '16px',
          fontWeight: '600',
          color: '#374151',
          backgroundColor: 'white',
          cursor: 'pointer',
          transition: 'all 0.2s ease'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = '#3b82f6';
          e.currentTarget.style.color = '#3b82f6';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = '#e5e7eb';
          e.currentTarget.style.color = '#374151';
        }}
      >
        View Client Profile
      </button>
    </div>
  </div>
);

export default function ClientWizard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(0);
  const [createdClientId, setCreatedClientId] = useState<number | null>(null);
  
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: 'Family',
    preferred_name: '',
    email: '',
    phone: '',
    mobile: '',
    notes: ''
  });

  const createClientMutation = useMutation({
    mutationFn: (data: any) => clientApi.createClient(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setCreatedClientId(response.data.id);
      setCurrentStep(3);
    },
    onError: (error: any) => {
      console.error('Error creating client:', error);
      const errorMessage = error.response?.data?.detail || 'Unknown error occurred';
      alert(`Error creating client: ${errorMessage}`);
    }
  });

  const steps = [
    { title: 'Welcome', description: 'Get started with FinPro' },
    { title: 'Client Info', description: 'Basic client information' },
    { title: 'Contact Details', description: 'How to reach the client' },
    { title: 'Complete', description: 'All done!' }
  ];

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleCreateClient = () => {
    const submitData = {
      first_name: formData.first_name,
      last_name: formData.last_name || 'Family',
      preferred_name: formData.preferred_name || null,
      email: formData.email || null,
      phone: formData.phone || null,
      mobile: formData.mobile || null,
      notes: formData.notes || null,
      date_of_birth: null,
      gender: null,
      marital_status: null,
      employment_status: null,
      occupation: null,
      employer: null,
      annual_income: null,
      expected_retirement_age: 65,
      target_retirement_income: null,
      current_net_worth: 0,
      monthly_surplus: 0,
      is_active: true,
      family_members: [],
      addresses: []
    };

    createClientMutation.mutate(submitData);
  };

  const handleAddFamily = () => {
    if (createdClientId) {
      navigate(`/clients/${createdClientId}?tab=family`);
    }
  };

  const handleGoToClient = () => {
    if (createdClientId) {
      navigate(`/clients/${createdClientId}`);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
      padding: '20px'
    }}>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <button
            onClick={() => navigate('/clients')}
            style={{
              background: 'none',
              border: 'none',
              color: '#6b7280',
              fontSize: '14px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              marginBottom: '20px',
              transition: 'color 0.2s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = '#3b82f6'}
            onMouseLeave={(e) => e.currentTarget.style.color = '#6b7280'}
          >
            ← Back to Clients
          </button>
          <h1 style={{ fontSize: '32px', fontWeight: 'bold', margin: '0 0 8px 0', color: '#1f2937' }}>
            New Client Setup
          </h1>
          <p style={{ color: '#6b7280', fontSize: '16px', margin: 0 }}>
            Step {currentStep + 1} of {steps.length}
          </p>
        </div>

        {/* Progress Bar */}
        <ProgressBar currentStep={currentStep + 1} totalSteps={steps.length} />

        {/* Step Indicators */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          marginBottom: '40px'
        }}>
          {steps.map((step, index) => (
            <StepIndicator
              key={index}
              isActive={index === currentStep}
              isCompleted={index < currentStep}
              stepNumber={index + 1}
              title={step.title}
              description={step.description}
            />
          ))}
        </div>

        {/* Step Content */}
        {currentStep === 0 && <WelcomeStep onNext={handleNext} />}
        
        {currentStep === 1 && (
          <ClientInfoStep
            formData={formData}
            setFormData={setFormData}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}
        
        {currentStep === 2 && (
          <ContactInfoStep
            formData={formData}
            setFormData={setFormData}
            onNext={handleCreateClient}
            onBack={handleBack}
          />
        )}
        
        {currentStep === 3 && (
          <CompletionStep
            clientName={`${formData.first_name} ${formData.last_name}`}
            onAddFamily={handleAddFamily}
            onGoToClient={handleGoToClient}
          />
        )}

        {/* Loading State */}
        {createClientMutation.isPending && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}>
            <div style={{
              backgroundColor: 'white',
              padding: '32px',
              borderRadius: '16px',
              textAlign: 'center',
              boxShadow: '0 20px 64px rgba(0, 0, 0, 0.2)'
            }}>
              <div style={{ fontSize: '32px', marginBottom: '16px' }}>⏳</div>
              <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
                Creating client...
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}