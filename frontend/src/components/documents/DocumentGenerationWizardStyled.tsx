import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  getTemplates, 
  generateDocument,
  getTemplateCategories,
  type DocumentTemplate,
  type TemplateCategory,
  DocumentTemplateType,
  getTemplateTypeLabel
} from '../../api/documents';
import { apiClient } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';

interface Client {
  id: number;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
}

interface WizardStep {
  id: string;
  title: string;
  description: string;
  icon: string;
}

const WIZARD_STEPS: WizardStep[] = [
  {
    id: 'client',
    title: 'Select Client',
    description: 'Choose the client for this document',
    icon: '👤'
  },
  {
    id: 'template',
    title: 'Choose Template',
    description: 'Select a document template',
    icon: '📄'
  },
  {
    id: 'details',
    title: 'Document Details',
    description: 'Add title and description',
    icon: '📝'
  },
  {
    id: 'review',
    title: 'Review & Generate',
    description: 'Review and generate the document',
    icon: '✅'
  }
];

export default function DocumentGenerationWizardStyled() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  
  const initialClientId = searchParams.get('clientId');
  
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [categories, setCategories] = useState<TemplateCategory[]>([]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Load clients
  useEffect(() => {
    loadClients();
    loadCategories();
  }, []);

  // Load templates when category changes
  useEffect(() => {
    if (selectedCategory !== null || currentStep === 1) {
      loadTemplates();
    }
  }, [selectedCategory, currentStep]);

  // Set client if provided in URL
  useEffect(() => {
    if (initialClientId && clients.length > 0) {
      const client = clients.find(c => c.id === parseInt(initialClientId));
      if (client) {
        setSelectedClient(client);
        setCurrentStep(1); // Skip to template selection
      }
    }
  }, [initialClientId, clients]);

  const loadClients = async () => {
    try {
      const response = await apiClient.get('/clients/');
      setClients(response.data);
    } catch (error) {
      console.error('Failed to load clients:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await getTemplateCategories();
      setCategories(data);
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const loadTemplates = async () => {
    try {
      const data = await getTemplates({ 
        category_id: selectedCategory || undefined,
        is_active: true,
        include_system: true 
      });
      setTemplates(data);
    } catch (error) {
      console.error('Failed to load templates:', error);
    }
  };

  const handleGenerateDocument = async () => {
    if (!selectedClient || !selectedTemplate) return;

    setGenerating(true);
    try {
      const document = await generateDocument({
        client_id: selectedClient.id,
        template_id: selectedTemplate.id,
        title: documentTitle || `${selectedTemplate.name} for ${selectedClient.first_name} ${selectedClient.last_name}`,
        description: documentDescription
      });

      // Navigate to document editor
      navigate(`/documents/${document.id}/edit`);
    } catch (error) {
      console.error('Failed to generate document:', error);
      alert('Failed to generate document. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const filteredClients = clients.filter(client => {
    const searchLower = clientSearch.toLowerCase();
    return (
      client.first_name.toLowerCase().includes(searchLower) ||
      client.last_name.toLowerCase().includes(searchLower) ||
      (client.email && client.email.toLowerCase().includes(searchLower))
    );
  });

  const canProceed = () => {
    switch (currentStep) {
      case 0: return selectedClient !== null;
      case 1: return selectedTemplate !== null;
      case 2: return documentTitle.trim() !== '';
      case 3: return true;
      default: return false;
    }
  };

  const stepperStyle = {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '48px',
    position: 'relative' as const
  };

  const stepStyle = (index: number) => ({
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    position: 'relative' as const,
    zIndex: 1,
    cursor: index <= currentStep ? 'pointer' : 'default'
  });

  const stepCircleStyle = (index: number) => ({
    width: '48px',
    height: '48px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '24px',
    marginBottom: '8px',
    background: index === currentStep ? '#4f46e5' : index < currentStep ? '#10b981' : '#e5e7eb',
    color: index <= currentStep ? 'white' : '#9ca3af',
    transition: 'all 0.3s ease'
  });

  const lineStyle = {
    position: 'absolute' as const,
    top: '24px',
    left: '10%',
    right: '10%',
    height: '2px',
    background: '#e5e7eb',
    zIndex: 0
  };

  const progressLineStyle = {
    position: 'absolute' as const,
    top: '24px',
    left: '10%',
    height: '2px',
    background: '#10b981',
    transition: 'width 0.3s ease',
    width: `${(currentStep / (WIZARD_STEPS.length - 1)) * 80}%`,
    zIndex: 0
  };

  return (
    <div style={{ padding: '32px' }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: '48px' }}>
          <button
            onClick={() => navigate('/documents')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#6b7280',
              fontSize: '14px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              marginBottom: '16px'
            }}
          >
            ← Back to Documents
          </button>
          <h1 style={{ fontSize: '36px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
            Generate New Document
          </h1>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>
            Follow the steps below to create a new document for your client
          </p>
        </div>

        {/* Stepper */}
        <div style={stepperStyle}>
          <div style={lineStyle}></div>
          <div style={progressLineStyle}></div>
          {WIZARD_STEPS.map((step, index) => (
            <div
              key={step.id}
              style={stepStyle(index)}
              onClick={() => index <= currentStep && setCurrentStep(index)}
            >
              <div style={stepCircleStyle(index)}>
                {step.icon}
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '14px', fontWeight: '600', color: index <= currentStep ? '#1f2937' : '#9ca3af' }}>
                  {step.title}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280' }}>
                  {step.description}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div style={{
          background: 'white',
          borderRadius: '16px',
          padding: '32px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          minHeight: '400px'
        }}>
          {/* Step 1: Select Client */}
          {currentStep === 0 && (
            <div>
              <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '24px' }}>
                Select a Client
              </h2>
              
              <input
                type="text"
                placeholder="🔍 Search clients..."
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px',
                  marginBottom: '24px'
                }}
              />

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
                {filteredClients.map(client => (
                  <div
                    key={client.id}
                    onClick={() => setSelectedClient(client)}
                    style={{
                      padding: '20px',
                      border: selectedClient?.id === client.id ? '2px solid #4f46e5' : '1px solid #e5e7eb',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      background: selectedClient?.id === client.id ? '#eff6ff' : 'white'
                    }}
                    onMouseEnter={(e) => {
                      if (selectedClient?.id !== client.id) {
                        e.currentTarget.style.borderColor = '#d1d5db';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedClient?.id !== client.id) {
                        e.currentTarget.style.borderColor = '#e5e7eb';
                      }
                    }}
                  >
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '4px' }}>
                      {client.first_name} {client.last_name}
                    </div>
                    {client.email && (
                      <div style={{ fontSize: '14px', color: '#6b7280' }}>
                        📧 {client.email}
                      </div>
                    )}
                    {client.phone && (
                      <div style={{ fontSize: '14px', color: '#6b7280' }}>
                        📱 {client.phone}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Choose Template */}
          {currentStep === 1 && (
            <div>
              <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '24px' }}>
                Choose a Template
              </h2>

              {/* Category Filter */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Filter by Category
                </label>
                <select
                  value={selectedCategory || ''}
                  onChange={(e) => setSelectedCategory(e.target.value ? parseInt(e.target.value) : null)}
                  style={{
                    padding: '10px 16px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'white',
                    cursor: 'pointer',
                    minWidth: '200px'
                  }}
                >
                  <option value="">All Categories</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
                {templates.map(template => (
                  <div
                    key={template.id}
                    onClick={() => setSelectedTemplate(template)}
                    style={{
                      padding: '20px',
                      border: selectedTemplate?.id === template.id ? '2px solid #4f46e5' : '1px solid #e5e7eb',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      background: selectedTemplate?.id === template.id ? '#eff6ff' : 'white'
                    }}
                    onMouseEnter={(e) => {
                      if (selectedTemplate?.id !== template.id) {
                        e.currentTarget.style.borderColor = '#d1d5db';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedTemplate?.id !== template.id) {
                        e.currentTarget.style.borderColor = '#e5e7eb';
                      }
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '8px' }}>
                      <div style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
                        {template.name}
                      </div>
                      {template.is_system_template && (
                        <span style={{
                          padding: '2px 8px',
                          background: '#f3f4f6',
                          color: '#6b7280',
                          borderRadius: '4px',
                          fontSize: '12px'
                        }}>
                          System
                        </span>
                      )}
                    </div>
                    {template.description && (
                      <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>
                        {template.description}
                      </div>
                    )}
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      Type: {getTemplateTypeLabel(template.template_type as DocumentTemplateType)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Document Details */}
          {currentStep === 2 && (
            <div>
              <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '24px' }}>
                Document Details
              </h2>

              <div style={{ maxWidth: '600px' }}>
                <div style={{ marginBottom: '24px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                    Document Title *
                  </label>
                  <input
                    type="text"
                    value={documentTitle}
                    onChange={(e) => setDocumentTitle(e.target.value)}
                    placeholder={`${selectedTemplate?.name} for ${selectedClient?.first_name} ${selectedClient?.last_name}`}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                    Description (Optional)
                  </label>
                  <textarea
                    value={documentDescription}
                    onChange={(e) => setDocumentDescription(e.target.value)}
                    placeholder="Add any additional notes or context for this document..."
                    rows={4}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '14px',
                      resize: 'vertical'
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Review */}
          {currentStep === 3 && (
            <div>
              <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '24px' }}>
                Review & Generate
              </h2>

              <div style={{
                background: '#f9fafb',
                borderRadius: '12px',
                padding: '24px',
                marginBottom: '32px'
              }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
                  Document Summary
                </h3>
                
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#6b7280' }}>Client:</span>
                    <span style={{ fontWeight: '500', color: '#1f2937' }}>
                      {selectedClient?.first_name} {selectedClient?.last_name}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#6b7280' }}>Template:</span>
                    <span style={{ fontWeight: '500', color: '#1f2937' }}>
                      {selectedTemplate?.name}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#6b7280' }}>Title:</span>
                    <span style={{ fontWeight: '500', color: '#1f2937' }}>
                      {documentTitle || `${selectedTemplate?.name} for ${selectedClient?.first_name} ${selectedClient?.last_name}`}
                    </span>
                  </div>
                  
                  {documentDescription && (
                    <div>
                      <span style={{ color: '#6b7280' }}>Description:</span>
                      <div style={{ marginTop: '4px', color: '#1f2937' }}>
                        {documentDescription}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div style={{
                padding: '20px',
                background: '#eff6ff',
                borderRadius: '8px',
                marginBottom: '24px'
              }}>
                <p style={{ color: '#1e40af', fontSize: '14px' }}>
                  ℹ️ The document will be generated with data from {selectedClient?.first_name}'s profile and populated using the selected template. You'll be able to edit and customize the content after generation.
                </p>
              </div>

              {generating && (
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <div style={{ fontSize: '18px', color: '#6b7280' }}>
                    Generating your document...
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: '32px'
        }}>
          <button
            onClick={() => currentStep > 0 ? setCurrentStep(currentStep - 1) : navigate('/documents')}
            style={{
              padding: '12px 24px',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: '500',
              background: 'white',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            {currentStep === 0 ? 'Cancel' : '← Previous'}
          </button>

          <button
            onClick={() => {
              if (currentStep < WIZARD_STEPS.length - 1) {
                setCurrentStep(currentStep + 1);
              } else {
                handleGenerateDocument();
              }
            }}
            disabled={!canProceed() || generating}
            style={{
              padding: '12px 24px',
              background: canProceed() && !generating ? '#4f46e5' : '#e5e7eb',
              color: canProceed() && !generating ? 'white' : '#9ca3af',
              border: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: '500',
              cursor: canProceed() && !generating ? 'pointer' : 'not-allowed',
              transition: 'all 0.2s ease'
            }}
          >
            {currentStep === WIZARD_STEPS.length - 1 
              ? (generating ? 'Generating...' : '🚀 Generate Document')
              : 'Next →'}
          </button>
        </div>
      </div>
    </div>
  );
}