import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { clientApi } from '../api/client';

export default function AddClient() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [formData, setFormData] = useState({
    first_name: '',        // This will be the client/family name (e.g., "Smith")
    last_name: 'Family',   // Default to "Family" (e.g., "Smith Family")
    preferred_name: '',    // Optional display name
    email: '',            // Primary contact email
    phone: '',            // Primary contact phone
    mobile: '',           // Primary mobile
    notes: ''             // General client notes
  });

  const createClientMutation = useMutation({
    mutationFn: (data: any) => clientApi.createClient(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      // Navigate to family tab to encourage adding family members
      navigate(`/clients/${response.data.id}?tab=family`);
    },
    onError: (error: any) => {
      console.error('Error creating client:', error);
      console.error('Error details:', error.response?.data);
      const errorMessage = error.response?.data?.detail || 'Unknown error occurred';
      alert(`Error creating client: ${errorMessage}`);
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    if (!formData.first_name) {
      alert('Client/Family name is required.');
      return;
    }

    // Prepare data for submission - this represents the household/family unit
    const submitData = {
      first_name: formData.first_name,
      last_name: formData.last_name || 'Family',
      preferred_name: formData.preferred_name || null,
      email: formData.email || null,
      phone: formData.phone || null,
      mobile: formData.mobile || null,
      notes: formData.notes || null,
      // Set default values for required fields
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

    console.log('Submitting client data:', submitData);
    createClientMutation.mutate(submitData);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '30px' }}>
        <button
          onClick={() => navigate('/clients')}
          style={{ 
            background: 'none',
            border: 'none',
            color: '#6b7280', 
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            marginBottom: '10px'
          }}
        >
          ← Back to Clients
        </button>
        <h1 style={{ fontSize: '28px', fontWeight: 'bold', margin: 0, color: '#1f2937' }}>
          Add New Client
        </h1>
        <p style={{ color: '#6b7280', margin: '4px 0 0 0' }}>
          Create a new client record for a household or family unit. You'll add individual family members after creating the client.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card">
        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
          Client Information
        </h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500', color: '#374151', display: 'block', marginBottom: '6px' }}>
              Client/Family Name *
            </label>
            <input
              type="text"
              name="first_name"
              value={formData.first_name}
              onChange={handleChange}
              required
              placeholder="e.g., Smith, Johnson, Brown"
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            />
            <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
              This will create "{formData.first_name} {formData.last_name}"
            </div>
          </div>
          
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500', color: '#374151', display: 'block', marginBottom: '6px' }}>
              Suffix
            </label>
            <input
              type="text"
              name="last_name"
              value={formData.last_name}
              onChange={handleChange}
              placeholder="Family, Household, Trust"
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            />
          </div>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ fontSize: '14px', fontWeight: '500', color: '#374151', display: 'block', marginBottom: '6px' }}>
            Display Name (Optional)
          </label>
          <input
            type="text"
            name="preferred_name"
            value={formData.preferred_name}
            onChange={handleChange}
            placeholder="Alternative name to display"
            style={{
              width: '100%',
              padding: '8px 12px',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: '14px'
            }}
          />
        </div>

        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937', marginTop: '30px' }}>
          Contact Information
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', marginBottom: '20px' }}>
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500', color: '#374151', display: 'block', marginBottom: '6px' }}>
              Primary Email
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="contact@example.com"
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            />
          </div>
          
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500', color: '#374151', display: 'block', marginBottom: '6px' }}>
              Primary Phone
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="09-123-4567"
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            />
          </div>
          
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500', color: '#374151', display: 'block', marginBottom: '6px' }}>
              Mobile
            </label>
            <input
              type="tel"
              name="mobile"
              value={formData.mobile}
              onChange={handleChange}
              placeholder="021-123-4567"
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            />
          </div>
        </div>

        <div style={{ 
          backgroundColor: '#f9fafb', 
          padding: '16px', 
          borderRadius: '8px', 
          border: '1px solid #e5e7eb',
          marginBottom: '20px'
        }}>
          <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937', margin: '0 0 8px 0' }}>
            📝 Next Steps
          </h4>
          <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
            After creating this client, you'll be able to add individual family members with their personal details, 
            employment information, and financial data in the Family Members tab.
          </p>
        </div>

        <div style={{ marginBottom: '30px' }}>
          <label style={{ fontSize: '14px', fontWeight: '500', color: '#374151', display: 'block', marginBottom: '6px' }}>
            Notes
          </label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            rows={3}
            style={{
              width: '100%',
              padding: '8px 12px',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: '14px',
              resize: 'vertical'
            }}
            placeholder="Additional notes about the client..."
          />
        </div>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={() => navigate('/clients')}
            style={{
              padding: '10px 20px',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: '500',
              color: '#374151',
              backgroundColor: '#f9fafb',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createClientMutation.isPending}
            className="btn btn-primary"
            style={{
              padding: '10px 20px',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: '500',
              backgroundColor: '#2563eb',
              color: 'white',
              border: 'none',
              cursor: createClientMutation.isPending ? 'not-allowed' : 'pointer',
              opacity: createClientMutation.isPending ? 0.6 : 1
            }}
          >
            {createClientMutation.isPending ? 'Creating...' : 'Create Client'}
          </button>
        </div>
      </form>
    </div>
  );
}