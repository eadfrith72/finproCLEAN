import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clientApi } from '../api/client';
import FormField from './FormField';


interface FamilyMembersProps {
  clientId: number;
}

export default function FamilyMembers({ clientId }: FamilyMembersProps) {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    relationship_type: 'partner',
    date_of_birth: '',
    gender: 'male',
    is_dependent: false,
    is_financially_dependent: false,
    employment_status: 'employed',
    occupation: '',
    employer: '',
    annual_income: 0,
    expected_retirement_age: 65,
    kiwisaver_member: true,
    kiwisaver_contribution_rate: 3
  });

  const { data: familyMembers, isLoading } = useQuery({
    queryKey: ['clients', clientId, 'family-members'],
    queryFn: () => clientApi.getFamilyMembers(clientId).then(res => res.data)
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => clientApi.createFamilyMember(clientId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', clientId] });
      queryClient.invalidateQueries({ queryKey: ['clients', clientId, 'family-members'] });
      setIsAdding(false);
      setIsSubmitting(false);
      resetForm();
    },
    onError: (error: any) => {
      console.error('Error creating family member:', error);
      console.error('Error details:', error.response?.data);
      const errorMessage = error.response?.data?.detail || 'Unknown error occurred';
      alert(`Error creating family member: ${errorMessage}`);
      setIsSubmitting(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ memberId, data }: { memberId: number; data: any }) => 
      clientApi.updateFamilyMember(clientId, memberId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', clientId] });
      queryClient.invalidateQueries({ queryKey: ['clients', clientId, 'family-members'] });
      setEditingId(null);
      setIsAdding(false);
      setIsSubmitting(false);
      resetForm();
    },
    onError: (error: any) => {
      console.error('Error updating family member:', error);
      const errorMessage = error.response?.data?.detail || 'Unknown error occurred';
      alert(`Error updating family member: ${errorMessage}`);
      setIsSubmitting(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (memberId: number) => clientApi.deleteFamilyMember(clientId, memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', clientId] });
    },
    onError: (error: any) => {
      console.error('Error deleting family member:', error);
      const errorMessage = error.response?.data?.detail || 'Unknown error occurred';
      alert(`Error deleting family member: ${errorMessage}`);
    }
  });

  const resetForm = () => {
    setFormData({
      first_name: '',
      last_name: '',
      relationship_type: 'partner',
      date_of_birth: '',
      gender: 'male',
      is_dependent: false,
      is_financially_dependent: false,
      employment_status: 'employed',
      occupation: '',
      employer: '',
      annual_income: 0,
      expected_retirement_age: 65,
      kiwisaver_member: true,
      kiwisaver_contribution_rate: 3
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isSubmitting) {
      return;
    }
    
    setIsSubmitting(true);
    
    if (editingId) {
      updateMutation.mutate({ memberId: editingId, data: formData });
    } else {
      // Add addresses field required by the schema
      const submitData = {
        ...formData,
        addresses: []
      };
      createMutation.mutate(submitData);
    }
  };

  const handleEdit = (member: any) => {
    setFormData({
      first_name: member.first_name,
      last_name: member.last_name,
      relationship_type: member.relationship_type,
      date_of_birth: member.date_of_birth || '',
      gender: member.gender || 'male',
      is_dependent: member.is_dependent,
      is_financially_dependent: member.is_financially_dependent,
      employment_status: member.employment_status || 'employed',
      occupation: member.occupation || '',
      employer: member.employer || '',
      annual_income: member.annual_income || 0,
      expected_retirement_age: member.expected_retirement_age || 65,
      kiwisaver_member: member.kiwisaver_member || false,
      kiwisaver_contribution_rate: member.kiwisaver_contribution_rate || 3
    });
    setEditingId(member.id);
    setIsAdding(true);
  };

  const calculateAge = (dob: string | null) => {
    if (!dob) return null;
    const today = new Date();
    const birthDate = new Date(dob);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  if (isLoading) {
    return <div>Loading family members...</div>;
  }

  return (
    <div>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '24px',
        padding: '0 4px'
      }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 4px 0', color: '#1f2937' }}>
            Family Members
          </h2>
          <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
            Manage household members and their financial details
          </p>
        </div>
        {!isAdding && (
          <button 
            onClick={() => setIsAdding(true)}
            style={{
              padding: '12px 24px',
              border: 'none',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: '600',
              color: 'white',
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)',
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
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.3)';
            }}
          >
            <span>👥</span>
            Add Family Member
          </button>
        )}
      </div>

      {/* Family Members Grid */}
      {!isAdding && familyMembers?.length > 0 && (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', 
          gap: '20px', 
          marginBottom: '32px' 
        }}>
          {familyMembers.map((member: any) => (
            <div 
              key={member.id} 
              style={{
                backgroundColor: 'white',
                borderRadius: '16px',
                padding: '24px',
                boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
                border: '1px solid #f1f5f9',
                transition: 'all 0.3s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.12)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 24px rgba(0, 0, 0, 0.06)';
              }}
            >
              {/* Member Header */}
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: member.is_dependent 
                    ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' 
                    : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: '12px',
                  fontSize: '20px'
                }}>
                  👤
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ 
                    fontSize: '16px', 
                    fontWeight: '600', 
                    color: '#1f2937',
                    marginBottom: '2px'
                  }}>
                    {member.first_name} {member.last_name}
                  </div>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span style={{ 
                      fontSize: '13px', 
                      color: '#6b7280',
                      textTransform: 'capitalize'
                    }}>
                      {member.relationship_type}
                    </span>
                    {member.is_dependent && (
                      <span style={{ 
                        fontSize: '11px',
                        backgroundColor: '#fef3c7',
                        color: '#92400e',
                        padding: '2px 8px',
                        borderRadius: '8px',
                        fontWeight: '500'
                      }}>
                        Dependent
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Member Details */}
              <div style={{ marginBottom: '20px' }}>
                {member.date_of_birth && (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    marginBottom: '8px',
                    fontSize: '14px',
                    color: '#6b7280'
                  }}>
                    <span style={{ marginRight: '8px' }}>📅</span>
                    Age {calculateAge(member.date_of_birth)}
                  </div>
                )}
                
                {!member.is_dependent && member.annual_income > 0 && (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    marginBottom: '8px',
                    fontSize: '14px',
                    color: '#6b7280'
                  }}>
                    <span style={{ marginRight: '8px' }}>💰</span>
                    ${member.annual_income.toLocaleString()} annually
                  </div>
                )}
                
                {member.kiwisaver_member && (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    marginBottom: '8px',
                    fontSize: '14px',
                    color: '#6b7280'
                  }}>
                    <span style={{ marginRight: '8px' }}>🥝</span>
                    KiwiSaver ({member.kiwisaver_contribution_rate}%)
                  </div>
                )}

                {member.employment_status && !member.is_dependent && (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    fontSize: '14px',
                    color: '#6b7280'
                  }}>
                    <span style={{ marginRight: '8px' }}>💼</span>
                    {member.employment_status.replace('_', ' ')}
                    {member.occupation && ` - ${member.occupation}`}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => handleEdit(member)}
                  style={{
                    flex: 1,
                    padding: '10px 16px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '500',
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
                  ✏️ Edit
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Are you sure you want to remove ${member.first_name}?`)) {
                      deleteMutation.mutate(member.id);
                    }
                  }}
                  style={{
                    padding: '10px 12px',
                    border: '1px solid #fecaca',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: '#dc2626',
                    backgroundColor: '#fef2f2',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#fee2e2';
                    e.currentTarget.style.borderColor = '#fca5a5';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#fef2f2';
                    e.currentTarget.style.borderColor = '#fecaca';
                  }}
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Form */}
      {isAdding && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '20px',
          padding: '32px',
          boxShadow: '0 12px 48px rgba(0, 0, 0, 0.12)',
          border: '1px solid #f1f5f9',
          marginBottom: '32px',
          maxWidth: '100%',
          overflow: 'hidden'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            marginBottom: '32px',
            paddingBottom: '20px',
            borderBottom: '2px solid #f8fafc'
          }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: '20px',
              fontSize: '24px'
            }}>
              👥
            </div>
            <div>
              <h3 style={{
                fontSize: '24px',
                fontWeight: '700',
                margin: '0 0 4px 0',
                color: '#1f2937'
              }}>
                {editingId ? 'Edit Family Member' : 'Add New Family Member'}
              </h3>
              <p style={{
                fontSize: '16px',
                color: '#6b7280',
                margin: 0
              }}>
                {editingId ? 'Update member information' : 'Enter details for the new household member'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ width: '100%', boxSizing: 'border-box' }}>
            {/* Personal Information Grid */}
            <div style={{ marginBottom: '40px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '32px', width: '100%', boxSizing: 'border-box' }}>
                <FormField
                  label="First Name"
                  name="first_name"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  required
                  icon="👤"
                  placeholder="Enter first name"
                />

                <FormField
                  label="Last Name"
                  name="last_name"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  required
                  icon="👤"
                  placeholder="Enter last name"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', width: '100%', boxSizing: 'border-box' }}>
                <div>
                  <label style={{
                    fontSize: '14px',
                    fontWeight: '600',
                    color: '#1f2937',
                    display: 'block',
                    marginBottom: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    Relationship *
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                    {[
                      { value: 'partner', label: 'Partner/Spouse', icon: '💑' },
                      { value: 'child', label: 'Child', icon: '👤' },
                      { value: 'parent', label: 'Parent', icon: '👨‍👩‍👧‍👦' },
                      { value: 'sibling', label: 'Sibling', icon: '👫' },
                      { value: 'other', label: 'Other', icon: '👤' }
                    ].map((option) => (
                      <label
                        key={option.value}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          padding: '16px 12px',
                          backgroundColor: formData.relationship_type === option.value ? '#dbeafe' : 'white',
                          border: formData.relationship_type === option.value ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                          borderRadius: '12px',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          textAlign: 'center'
                        }}
                        onMouseEnter={(e) => {
                          if (formData.relationship_type !== option.value) {
                            e.currentTarget.style.borderColor = '#9ca3af';
                            e.currentTarget.style.backgroundColor = '#f9fafb';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (formData.relationship_type !== option.value) {
                            e.currentTarget.style.borderColor = '#e5e7eb';
                            e.currentTarget.style.backgroundColor = 'white';
                          }
                        }}
                      >
                        <input
                          type="radio"
                          name="relationship_type"
                          value={option.value}
                          checked={formData.relationship_type === option.value}
                          onChange={(e) => setFormData({ ...formData, relationship_type: e.target.value })}
                          style={{ display: 'none' }}
                        />
                        <div style={{ fontSize: '24px', marginBottom: '8px' }}>{option.icon}</div>
                        <div style={{ 
                          fontSize: '13px', 
                          fontWeight: '600',
                          color: formData.relationship_type === option.value ? '#3b82f6' : '#6b7280'
                        }}>
                          {option.label}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <FormField
                  label="Date of Birth"
                  name="date_of_birth"
                  type="date"
                  value={formData.date_of_birth}
                  onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                  icon="📅"
                  helpText="Used to calculate age and retirement planning"
                />
              </div>

              {/* Gender Selection */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#374151',
                  marginBottom: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  👫 Gender
                </label>
                <div style={{ display: 'flex', gap: '12px' }}>
                  {[
                    { value: 'male', label: '👨 Male', emoji: '👨' },
                    { value: 'female', label: '👩 Female', emoji: '👩' }
                  ].map((option) => (
                    <label
                      key={option.value}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '12px 20px',
                        backgroundColor: formData.gender === option.value ? '#dbeafe' : '#f9fafb',
                        borderRadius: '12px',
                        border: formData.gender === option.value ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        fontSize: '14px',
                        fontWeight: '500',
                        color: formData.gender === option.value ? '#1e40af' : '#6b7280',
                        minWidth: '120px',
                        justifyContent: 'center'
                      }}
                    >
                      <input
                        type="radio"
                        name="gender"
                        value={option.value}
                        checked={formData.gender === option.value}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                        style={{ display: 'none' }}
                      />
                      <span style={{ fontSize: '16px' }}>{option.emoji}</span>
                      <span>{option.label.replace(/👨|👩\s/, '')}</span>
                    </label>
                  ))}
                </div>
                <p style={{
                  fontSize: '12px',
                  color: '#6b7280',
                  marginTop: '8px',
                  margin: '8px 0 0 0'
                }}>
                  Used for life expectancy calculations in retirement planning
                </p>
              </div>
            </div>

            {/* Dependency Status Card */}
            <div style={{
              gridColumn: 'span 2',
              backgroundColor: '#f8fafc',
              borderRadius: '16px',
              padding: '24px',
              border: '2px solid #e2e8f0',
              marginBottom: '32px'
            }}>
              <h4 style={{
                fontSize: '16px',
                fontWeight: '600',
                color: '#1f2937',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                👤 Dependency Status
              </h4>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '12px 16px',
                  backgroundColor: 'white',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  border: formData.is_dependent ? '2px solid #3b82f6' : '2px solid #e5e7eb'
                }}>
                  <input
                    type="checkbox"
                    checked={formData.is_dependent}
                    onChange={(e) => {
                      const isDependent = e.target.checked;
                      setFormData({ 
                        ...formData, 
                        is_dependent: isDependent,
                        is_financially_dependent: isDependent ? formData.is_financially_dependent : false
                      });
                    }}
                    style={{
                      marginRight: '12px',
                      width: '18px',
                      height: '18px'
                    }}
                  />
                  <div>
                    <span style={{ fontSize: '15px', fontWeight: '500', color: '#1f2937' }}>
                      This person is a dependent
                    </span>
                    <div style={{ fontSize: '13px', color: '#6b7280', marginTop: '2px' }}>
                      Minors or family members who rely on others for support
                    </div>
                  </div>
                </label>

                {formData.is_dependent && (
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '12px 16px',
                    backgroundColor: 'white',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    marginLeft: '32px',
                    transition: 'all 0.2s ease',
                    border: formData.is_financially_dependent ? '2px solid #f59e0b' : '2px solid #e5e7eb'
                  }}>
                    <input
                      type="checkbox"
                      checked={formData.is_financially_dependent}
                      onChange={(e) => setFormData({ ...formData, is_financially_dependent: e.target.checked })}
                      style={{
                        marginRight: '12px',
                        width: '18px',
                        height: '18px'
                      }}
                    />
                    <div>
                      <span style={{ fontSize: '15px', fontWeight: '500', color: '#1f2937' }}>
                        Financially dependent
                      </span>
                      <div style={{ fontSize: '13px', color: '#6b7280', marginTop: '2px' }}>
                        Requires ongoing financial support
                      </div>
                    </div>
                  </label>
                )}
              </div>
            </div>

            {/* Employment & Income Section */}
            {!formData.is_dependent && (
              <>
                <div style={{
                  gridColumn: 'span 2',
                  backgroundColor: '#f0f9ff',
                  borderRadius: '16px',
                  padding: '24px',
                  border: '2px solid #bae6fd',
                  marginBottom: '24px'
                }}>
                  <h4 style={{
                    fontSize: '16px',
                    fontWeight: '600',
                    color: '#1f2937',
                    marginBottom: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    💼 Employment & Income
                  </h4>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                    {/* Employment Status */}
                    <div>
                      <label style={{
                        fontSize: '14px',
                        fontWeight: '600',
                        color: '#1f2937',
                        display: 'block',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        Employment Status
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
                        {[
                          { value: 'employed', label: 'Employed', icon: '💼' },
                          { value: 'self_employed', label: 'Self Employed', icon: '🏢' },
                          { value: 'unemployed', label: 'Unemployed', icon: '🔍' },
                          { value: 'retired', label: 'Retired', icon: '🏖️' },
                          { value: 'student', label: 'Student', icon: '📚' }
                        ].map((option) => (
                          <label
                            key={option.value}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              padding: '16px 12px',
                              backgroundColor: formData.employment_status === option.value ? '#dbeafe' : 'white',
                              border: formData.employment_status === option.value ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                              borderRadius: '12px',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                              textAlign: 'center'
                            }}
                            onMouseEnter={(e) => {
                              if (formData.employment_status !== option.value) {
                                e.currentTarget.style.borderColor = '#9ca3af';
                                e.currentTarget.style.backgroundColor = '#f9fafb';
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (formData.employment_status !== option.value) {
                                e.currentTarget.style.borderColor = '#e5e7eb';
                                e.currentTarget.style.backgroundColor = 'white';
                              }
                            }}
                          >
                            <input
                              type="radio"
                              name="employment_status"
                              value={option.value}
                              checked={formData.employment_status === option.value}
                              onChange={(e) => setFormData({ ...formData, employment_status: e.target.value })}
                              style={{ display: 'none' }}
                            />
                            <div style={{ fontSize: '24px', marginBottom: '8px' }}>{option.icon}</div>
                            <div style={{ 
                              fontSize: '12px', 
                              fontWeight: '600',
                              color: formData.employment_status === option.value ? '#3b82f6' : '#6b7280'
                            }}>
                              {option.label}
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Occupation and Income */}
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '32px', width: '100%', boxSizing: 'border-box' }}>
                      <FormField
                        label="Occupation"
                        name="occupation"
                        value={formData.occupation}
                        onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                        icon="📊"
                        placeholder="e.g. Software Engineer"
                      />

                      <FormField
                        label="Annual Income"
                        name="annual_income"
                        type="number"
                        value={formData.annual_income}
                        onChange={(e) => setFormData({ ...formData, annual_income: parseInt(e.target.value) || 0 })}
                        icon="💰"
                        placeholder="0"
                        helpText="NZD per year before tax"
                      />
                    </div>
                  </div>
                </div>

                {/* Retirement Planning Section */}
                <div style={{
                  gridColumn: 'span 2',
                  backgroundColor: '#f0fdf4',
                  borderRadius: '16px',
                  padding: '24px',
                  border: '2px solid #bbf7d0',
                  marginBottom: '24px'
                }}>
                  <h4 style={{
                    fontSize: '16px',
                    fontWeight: '600',
                    color: '#1f2937',
                    marginBottom: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    🏖️ Retirement Planning
                  </h4>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '24px', alignItems: 'end' }}>
                    <FormField
                      label="Expected Retirement Age"
                      name="expected_retirement_age"
                      type="number"
                      value={formData.expected_retirement_age}
                      onChange={(e) => setFormData({ ...formData, expected_retirement_age: parseInt(e.target.value) || 65 })}
                      min="50"
                      max="100"
                      icon="🗓️"
                      helpText="Typically between 60-70 years"
                    />

                    <div style={{ marginBottom: '16px' }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '16px 20px',
                        backgroundColor: 'white',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        border: formData.kiwisaver_member ? '2px solid #10b981' : '2px solid #e5e7eb',
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                      }}>
                        <input
                          type="checkbox"
                          checked={formData.kiwisaver_member}
                          onChange={(e) => setFormData({ ...formData, kiwisaver_member: e.target.checked })}
                          style={{
                            marginRight: '12px',
                            width: '18px',
                            height: '18px'
                          }}
                        />
                        <div>
                          <span style={{ fontSize: '15px', fontWeight: '600', color: '#1f2937' }}>
                            🥝 KiwiSaver Member
                          </span>
                          <div style={{ fontSize: '13px', color: '#6b7280', marginTop: '2px' }}>
                            NZ retirement savings scheme
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                  {formData.kiwisaver_member && (
                    <div style={{ marginTop: '24px' }}>
                      <label style={{
                        fontSize: '14px',
                        fontWeight: '600',
                        color: '#1f2937',
                        display: 'block',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        KiwiSaver Contribution Rate
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
                        {[
                          { value: 3, label: '3%', subtitle: 'Minimum' },
                          { value: 4, label: '4%', subtitle: 'Common' },
                          { value: 6, label: '6%', subtitle: 'Popular' },
                          { value: 8, label: '8%', subtitle: 'Higher' },
                          { value: 10, label: '10%', subtitle: 'Maximum' }
                        ].map((option) => (
                          <label
                            key={option.value}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              padding: '16px 12px',
                              backgroundColor: formData.kiwisaver_contribution_rate === option.value ? '#dcfce7' : 'white',
                              border: formData.kiwisaver_contribution_rate === option.value ? '2px solid #10b981' : '2px solid #e5e7eb',
                              borderRadius: '12px',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                              textAlign: 'center'
                            }}
                            onMouseEnter={(e) => {
                              if (formData.kiwisaver_contribution_rate !== option.value) {
                                e.currentTarget.style.borderColor = '#9ca3af';
                                e.currentTarget.style.backgroundColor = '#f9fafb';
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (formData.kiwisaver_contribution_rate !== option.value) {
                                e.currentTarget.style.borderColor = '#e5e7eb';
                                e.currentTarget.style.backgroundColor = 'white';
                              }
                            }}
                          >
                            <input
                              type="radio"
                              name="kiwisaver_contribution_rate"
                              value={option.value}
                              checked={formData.kiwisaver_contribution_rate === option.value}
                              onChange={(e) => setFormData({ ...formData, kiwisaver_contribution_rate: parseInt(e.target.value) })}
                              style={{ display: 'none' }}
                            />
                            <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px', color: formData.kiwisaver_contribution_rate === option.value ? '#10b981' : '#1f2937' }}>
                              {option.label}
                            </div>
                            <div style={{ 
                              fontSize: '11px', 
                              fontWeight: '500',
                              color: formData.kiwisaver_contribution_rate === option.value ? '#059669' : '#6b7280'
                            }}>
                              {option.subtitle}
                            </div>
                          </label>
                        ))}
                      </div>
                      <p style={{ fontSize: '13px', color: '#6b7280', marginTop: '12px', textAlign: 'center' }}>
                        Percentage of gross salary contributed to KiwiSaver
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Form Actions */}
            <div style={{
              display: 'flex',
              gap: '16px',
              justifyContent: 'flex-end',
              marginTop: '32px',
              paddingTop: '24px',
              borderTop: '2px solid #f8fafc'
            }}>
              <button
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setEditingId(null);
                  setIsSubmitting(false);
                  resetForm();
                }}
                style={{
                  padding: '16px 32px',
                  fontSize: '16px',
                  fontWeight: '600',
                  backgroundColor: 'white',
                  border: '2px solid #e5e7eb',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  color: '#6b7280'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#9ca3af';
                  e.currentTarget.style.color = '#374151';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#e5e7eb';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || createMutation.isPending || updateMutation.isPending}
                style={{
                  padding: '16px 32px',
                  fontSize: '16px',
                  fontWeight: '600',
                  color: 'white',
                  background: editingId 
                    ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                    : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: (isSubmitting || createMutation.isPending || updateMutation.isPending) ? 'not-allowed' : 'pointer',
                  transition: 'all 0.3s ease',
                  boxShadow: editingId
                    ? '0 4px 16px rgba(245, 158, 11, 0.3)'
                    : '0 4px 16px rgba(16, 185, 129, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  opacity: (isSubmitting || createMutation.isPending || updateMutation.isPending) ? 0.7 : 1
                }}
                onMouseEnter={(e) => {
                  if (!isSubmitting && !createMutation.isPending && !updateMutation.isPending) {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = editingId
                    ? '0 8px 24px rgba(245, 158, 11, 0.4)'
                    : '0 8px 24px rgba(16, 185, 129, 0.4)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isSubmitting && !createMutation.isPending && !updateMutation.isPending) {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = editingId
                    ? '0 4px 16px rgba(245, 158, 11, 0.3)'
                    : '0 4px 16px rgba(16, 185, 129, 0.3)';
                  }
                }}
              >
                {isSubmitting || createMutation.isPending || updateMutation.isPending ? (
                  <>⏳ Saving...</>
                ) : (
                  <>{editingId ? 'Update' : 'Add'} Family Member</>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Empty State */}
      {!isAdding && (!familyMembers || familyMembers.length === 0) && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
          <p>No family members added yet.</p>
        </div>
      )}
    </div>
  );
}