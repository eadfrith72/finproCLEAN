import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../api/client';

interface StaffMember {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  preferred_name?: string;
  job_title?: string;
  role: string;
  is_active: boolean;
  is_verified: boolean;
  last_login?: string;
  created_at: string;
  permissions: {
    can_create_clients: boolean;
    can_edit_firm_settings: boolean;
    can_manage_staff: boolean;
    can_view_all_clients: boolean;
    can_run_reports: boolean;
    can_access_assumptions: boolean;
  };
  fsp_number?: string;
  afsl_representative_number?: string;
}

interface Invitation {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  role: string;
  expires_at: string;
  is_pending: boolean;
  invited_by: {
    id: number;
    name: string;
    email: string;
  };
}

const StaffManagement: React.FC = () => {
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('staff');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [error, setError] = useState('');
  const { user, hasPermission } = useAuth();

  useEffect(() => {
    if (hasPermission('can_manage_staff')) {
      fetchStaffData();
    }
  }, [hasPermission]);

  const fetchStaffData = async () => {
    try {
      setIsLoading(true);
      const [staffResponse, invitationResponse] = await Promise.all([
        apiClient.get('/staff/'),
        apiClient.get('/staff/invitations')
      ]);
      
      setStaffMembers(staffResponse.data);
      setInvitations(invitationResponse.data);
    } catch (error: any) {
      setError('Failed to load staff data');
      console.error('Error fetching staff data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getRoleDisplayName = (role: string) => {
    const roleMap: Record<string, string> = {
      'firm_admin': 'Firm Admin',
      'adviser': 'Adviser',
      'assistant': 'Assistant',
      'client': 'Client'
    };
    return roleMap[role] || role;
  };

  const getRoleBadgeColor = (role: string) => {
    const colorMap: Record<string, string> = {
      'firm_admin': '#dc2626',
      'adviser': '#2563eb',
      'assistant': '#059669',
      'client': '#6b7280'
    };
    return colorMap[role] || '#6b7280';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-NZ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleDeactivateStaff = async (staffId: number) => {
    if (!confirm('Are you sure you want to deactivate this staff member?')) return;

    try {
      await apiClient.delete(`/staff/${staffId}`);
      await fetchStaffData();
    } catch (error: any) {
      alert('Failed to deactivate staff member');
    }
  };

  const handleCancelInvitation = async (invitationId: number) => {
    if (!confirm('Are you sure you want to cancel this invitation?')) return;

    try {
      await apiClient.delete(`/staff/invitations/${invitationId}`);
      await fetchStaffData();
    } catch (error: any) {
      alert('Failed to cancel invitation');
    }
  };

  const handleResendInvitation = async (invitationId: number) => {
    try {
      await apiClient.post(`/staff/invitations/${invitationId}/resend`);
      alert('Invitation resent successfully');
    } catch (error: any) {
      alert('Failed to resend invitation');
    }
  };

  if (!hasPermission('can_manage_staff')) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '400px',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <div style={{ fontSize: '48px', color: '#ef4444' }}>🔒</div>
        <div style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937' }}>
          Access Denied
        </div>
        <div style={{ fontSize: '16px', color: '#6b7280' }}>
          You don't have permission to manage staff members.
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '400px',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <div style={{ 
          width: '40px', 
          height: '40px', 
          border: '3px solid #e5e7eb',
          borderTop: '3px solid #3b82f6',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <div style={{ fontSize: '16px', color: '#6b7280' }}>
          Loading staff data...
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '32px' 
      }}>
        <div>
          <h1 style={{ 
            fontSize: '32px', 
            fontWeight: '700', 
            color: '#1f2937', 
            margin: '0 0 8px 0' 
          }}>
            Staff Management
          </h1>
          <p style={{ color: '#6b7280', fontSize: '16px', margin: 0 }}>
            Manage your firm's team members and invitations
          </p>
        </div>
        <button
          onClick={() => setShowInviteModal(true)}
          style={{
            padding: '12px 24px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          ✉️ Invite Staff
        </button>
      </div>

      {error && (
        <div style={{ 
          padding: '12px', 
          background: '#fef2f2', 
          border: '1px solid #fecaca',
          borderRadius: '8px',
          color: '#dc2626',
          marginBottom: '24px'
        }}>
          {error}
        </div>
      )}

      {/* Tabs */}
      <div style={{ 
        display: 'flex', 
        borderBottom: '2px solid #e5e7eb',
        marginBottom: '24px'
      }}>
        <button
          onClick={() => setActiveTab('staff')}
          style={{
            padding: '12px 24px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'staff' ? '3px solid #3b82f6' : '3px solid transparent',
            color: activeTab === 'staff' ? '#3b82f6' : '#6b7280',
            fontSize: '16px',
            fontWeight: '600',
            cursor: 'pointer'
          }}
        >
          Staff Members ({staffMembers.length})
        </button>
        <button
          onClick={() => setActiveTab('invitations')}
          style={{
            padding: '12px 24px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'invitations' ? '3px solid #3b82f6' : '3px solid transparent',
            color: activeTab === 'invitations' ? '#3b82f6' : '#6b7280',
            fontSize: '16px',
            fontWeight: '600',
            cursor: 'pointer'
          }}
        >
          Pending Invitations ({invitations.length})
        </button>
      </div>

      {/* Staff Members Tab */}
      {activeTab === 'staff' && (
        <div>
          {staffMembers.length === 0 ? (
            <div style={{ 
              textAlign: 'center', 
              padding: '48px',
              background: '#f9fafb',
              borderRadius: '12px',
              border: '2px dashed #d1d5db'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>👥</div>
              <h3 style={{ fontSize: '20px', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
                No Staff Members
              </h3>
              <p style={{ color: '#6b7280', marginBottom: '24px' }}>
                Invite team members to start collaborating
              </p>
              <button
                onClick={() => setShowInviteModal(true)}
                style={{
                  padding: '12px 24px',
                  background: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Invite First Staff Member
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '16px' }}>
              {staffMembers.map((member) => (
                <div key={member.id} style={{
                  background: 'white',
                  border: '1px solid #e5e7eb',
                  borderRadius: '12px',
                  padding: '24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '18px',
                      fontWeight: '600'
                    }}>
                      {member.first_name[0]}{member.last_name[0]}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                          {member.preferred_name || member.first_name} {member.last_name}
                        </h3>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: '600',
                          color: 'white',
                          background: getRoleBadgeColor(member.role)
                        }}>
                          {getRoleDisplayName(member.role)}
                        </span>
                        {!member.is_active && (
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: '600',
                            color: '#dc2626',
                            background: '#fee2e2'
                          }}>
                            Inactive
                          </span>
                        )}
                      </div>
                      <div style={{ color: '#6b7280', fontSize: '14px', marginBottom: '2px' }}>
                        {member.email}
                      </div>
                      {member.job_title && (
                        <div style={{ color: '#6b7280', fontSize: '14px', marginBottom: '2px' }}>
                          {member.job_title}
                        </div>
                      )}
                      <div style={{ color: '#9ca3af', fontSize: '12px' }}>
                        {member.last_login ? 
                          `Last login: ${formatDate(member.last_login)}` : 
                          'Never logged in'
                        }
                      </div>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {member.id !== user?.id && (
                      <>
                        <button
                          style={{
                            padding: '8px 16px',
                            background: '#f3f4f6',
                            color: '#374151',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                            fontSize: '14px',
                            cursor: 'pointer'
                          }}
                        >
                          Edit
                        </button>
                        {member.is_active && (
                          <button
                            onClick={() => handleDeactivateStaff(member.id)}
                            style={{
                              padding: '8px 16px',
                              background: '#fef2f2',
                              color: '#dc2626',
                              border: '1px solid #fecaca',
                              borderRadius: '6px',
                              fontSize: '14px',
                              cursor: 'pointer'
                            }}
                          >
                            Deactivate
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Invitations Tab */}
      {activeTab === 'invitations' && (
        <div>
          {invitations.length === 0 ? (
            <div style={{ 
              textAlign: 'center', 
              padding: '48px',
              background: '#f9fafb',
              borderRadius: '12px',
              border: '2px dashed #d1d5db'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>✉️</div>
              <h3 style={{ fontSize: '20px', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
                No Pending Invitations
              </h3>
              <p style={{ color: '#6b7280' }}>
                All invitations have been accepted or expired
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '16px' }}>
              {invitations.map((invitation) => (
                <div key={invitation.id} style={{
                  background: 'white',
                  border: '1px solid #e5e7eb',
                  borderRadius: '12px',
                  padding: '24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                        {invitation.first_name && invitation.last_name ? 
                          `${invitation.first_name} ${invitation.last_name}` : 
                          invitation.email
                        }
                      </h3>
                      <span style={{
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontWeight: '600',
                        color: 'white',
                        background: getRoleBadgeColor(invitation.role)
                      }}>
                        {getRoleDisplayName(invitation.role)}
                      </span>
                    </div>
                    <div style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>
                      {invitation.email}
                    </div>
                    <div style={{ color: '#9ca3af', fontSize: '12px' }}>
                      Invited by {invitation.invited_by.name} • Expires {formatDate(invitation.expires_at)}
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handleResendInvitation(invitation.id)}
                      style={{
                        padding: '8px 16px',
                        background: '#eff6ff',
                        color: '#2563eb',
                        border: '1px solid #dbeafe',
                        borderRadius: '6px',
                        fontSize: '14px',
                        cursor: 'pointer'
                      }}
                    >
                      Resend
                    </button>
                    <button
                      onClick={() => handleCancelInvitation(invitation.id)}
                      style={{
                        padding: '8px 16px',
                        background: '#fef2f2',
                        color: '#dc2626',
                        border: '1px solid #fecaca',
                        borderRadius: '6px',
                        fontSize: '14px',
                        cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <InviteStaffModal 
          onClose={() => setShowInviteModal(false)}
          onInviteSent={() => {
            setShowInviteModal(false);
            fetchStaffData();
          }}
        />
      )}
    </div>
  );
};

// Invite Staff Modal Component
interface InviteStaffModalProps {
  onClose: () => void;
  onInviteSent: () => void;
}

const InviteStaffModal: React.FC<InviteStaffModalProps> = ({ onClose, onInviteSent }) => {
  const [formData, setFormData] = useState({
    email: '',
    first_name: '',
    last_name: '',
    role: 'adviser',
    message: '',
    can_create_clients: true,
    can_edit_firm_settings: false,
    can_manage_staff: false,
    can_view_reports: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      await apiClient.post('/staff/invitations', formData);
      onInviteSent();
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Failed to send invitation');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const inputStyle = {
    width: '100%',
    maxWidth: '100%',
    padding: '12px 16px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
    fontFamily: 'inherit',
    background: 'white',
    boxSizing: 'border-box' as const,
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div style={{
        background: 'white',
        borderRadius: '12px',
        maxWidth: '600px',
        width: '100%',
        maxHeight: '90vh',
        overflow: 'auto'
      }}>
        <div style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', margin: 0 }}>
              Invite Staff Member
            </h2>
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '24px',
                cursor: 'pointer',
                color: '#6b7280'
              }}
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gap: '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    First Name *
                  </label>
                  <input
                    type="text"
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleInputChange}
                    required
                    style={inputStyle}
                    placeholder="John"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    Last Name *
                  </label>
                  <input
                    type="text"
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleInputChange}
                    required
                    style={inputStyle}
                    placeholder="Smith"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Email Address *
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  style={inputStyle}
                  placeholder="john@example.com"
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Role *
                </label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleInputChange}
                  required
                  style={inputStyle}
                >
                  <option value="adviser">Adviser</option>
                  <option value="assistant">Assistant</option>
                  <option value="firm_admin">Firm Admin</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Personal Message (Optional)
                </label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  rows={3}
                  style={inputStyle}
                  placeholder="Welcome to our team! We're excited to have you join us."
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600', color: '#374151' }}>
                  Permissions
                </label>
                <div style={{ display: 'grid', gap: '12px' }}>
                  {[
                    { key: 'can_create_clients', label: 'Create and manage clients' },
                    { key: 'can_view_reports', label: 'View reports and analytics' },
                    { key: 'can_edit_firm_settings', label: 'Edit firm settings' },
                    { key: 'can_manage_staff', label: 'Manage staff members' }
                  ].map(permission => (
                    <div key={permission.key} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="checkbox"
                        name={permission.key}
                        checked={formData[permission.key as keyof typeof formData] as boolean}
                        onChange={handleInputChange}
                        style={{ width: '16px', height: '16px' }}
                      />
                      <label style={{ fontSize: '14px', color: '#374151' }}>
                        {permission.label}
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              {error && (
                <div style={{ 
                  padding: '12px', 
                  background: '#fef2f2', 
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  color: '#dc2626',
                  fontSize: '14px'
                }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    padding: '12px 24px',
                    background: '#f3f4f6',
                    color: '#374151',
                    border: '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '16px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{
                    padding: '12px 24px',
                    background: isSubmitting ? '#6b7280' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '16px',
                    fontWeight: '600',
                    cursor: isSubmitting ? 'not-allowed' : 'pointer'
                  }}
                >
                  {isSubmitting ? 'Sending...' : 'Send Invitation'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default StaffManagement;