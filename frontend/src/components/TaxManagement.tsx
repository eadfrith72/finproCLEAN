import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import PersonalTaxRates from './tax/PersonalTaxRates';
import CorporateTaxRates from './tax/CorporateTaxRates';
import ComprehensiveTaxSettings from './tax/ComprehensiveTaxSettings';

type TabType = 'personal' | 'corporate' | 'settings';

export default function TaxManagement() {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('personal');
  const [hasData, setHasData] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkForExistingData();
  }, []);

  const checkForExistingData = async () => {
    try {
      const response = await axios.get('http://localhost:8002/api/tax/personal-rates', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setHasData(response.data.length > 0);
    } catch (error) {
      console.error('Error checking for tax data:', error);
    } finally {
      setLoading(false);
    }
  };

  const createDefaultData = async () => {
    setLoading(true);
    try {
      await axios.post('http://localhost:8002/api/tax/personal-rates/create-defaults', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setHasData(true);
      window.location.reload(); // Refresh to load new data
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Error creating default tax data');
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'personal' as TabType, label: 'Personal Tax', icon: '📊' },
    { id: 'corporate' as TabType, label: 'Corporate Tax', icon: '🏛️' },
    { id: 'settings' as TabType, label: 'Tax Settings', icon: '⚙️' }
  ];

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
        <div style={{ marginBottom: '32px' }}>
          <h1 style={{ fontSize: '28px', fontWeight: 'bold', color: '#1f2937', marginBottom: '8px' }}>
            Tax Management
          </h1>
          <p style={{ fontSize: '16px', color: '#6b7280' }}>
            Configure all tax rates and settings for your firm
          </p>
        </div>

        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          padding: '48px',
          textAlign: 'center',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            background: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '36px',
            margin: '0 auto 24px'
          }}>
            📊
          </div>
          <h2 style={{ fontSize: '24px', fontWeight: '600', marginBottom: '12px' }}>
            No Tax Configuration Found
          </h2>
          <p style={{ fontSize: '16px', color: '#6b7280', marginBottom: '24px', maxWidth: '500px', margin: '0 auto 24px' }}>
            Set up your tax configuration to start calculating accurate tax amounts for your clients. 
            This includes personal tax rates, corporate tax rates, GST, and other tax settings.
          </p>
          <button
            onClick={createDefaultData}
            disabled={loading}
            style={{
              backgroundColor: '#4f46e5',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: '500',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? "Creating..." : "Create Default NZ Tax Configuration"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 'bold', color: '#1f2937', marginBottom: '8px' }}>
          Tax Management
        </h1>
        <p style={{ fontSize: '16px', color: '#6b7280' }}>
          Configure all tax rates and settings for your firm
        </p>
      </div>

      {/* Tab Navigation */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '24px',
        borderBottom: '2px solid #e5e7eb',
        paddingBottom: '0'
      }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '12px 24px',
              border: 'none',
              background: 'none',
              fontSize: '16px',
              fontWeight: '500',
              color: activeTab === tab.id ? '#4f46e5' : '#6b7280',
              borderBottom: activeTab === tab.id ? '2px solid #4f46e5' : '2px solid transparent',
              marginBottom: '-2px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s ease'
            }}
          >
            <span style={{ fontSize: '20px' }}>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={{ backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)' }}>
        {activeTab === 'personal' && <PersonalTaxRates />}
        {activeTab === 'corporate' && <CorporateTaxRates />}
        {activeTab === 'settings' && <ComprehensiveTaxSettings />}
      </div>
    </div>
  );
}