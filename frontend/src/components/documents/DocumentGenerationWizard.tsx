import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  DocumentTextIcon,
  UserIcon,
  DocumentDuplicateIcon,
  CheckCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon
} from '@heroicons/react/24/outline';
import { 
  getTemplates, 
  generateDocument,
  getTemplateCategories,
  type DocumentTemplate,
  type TemplateCategory,
  DocumentTemplateType,
  getTemplateTypeLabel
} from '../../api/documents';
import { getClients, type Client } from '../../api/clients';
import { useAuth } from '../../contexts/AuthContext';

interface WizardStep {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<any>;
}

const WIZARD_STEPS: WizardStep[] = [
  {
    id: 'client',
    title: 'Select Client',
    description: 'Choose the client for this document',
    icon: UserIcon
  },
  {
    id: 'template',
    title: 'Choose Template',
    description: 'Select a document template',
    icon: DocumentTextIcon
  },
  {
    id: 'details',
    title: 'Document Details',
    description: 'Add title and description',
    icon: DocumentDuplicateIcon
  },
  {
    id: 'review',
    title: 'Review & Generate',
    description: 'Review and generate the document',
    icon: CheckCircleIcon
  }
];

export default function DocumentGenerationWizard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  
  // Initialize with client ID from URL if provided
  const initialClientId = searchParams.get('clientId');
  
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [clientSearch, setClientSearch] = useState('');

  // Fetch clients
  const { data: clients = [] } = useQuery({
    queryKey: ['clients'],
    queryFn: () => getClients()
  });

  // Fetch categories
  const { data: categories = [] } = useQuery({
    queryKey: ['template-categories'],
    queryFn: () => getTemplateCategories()
  });

  // Fetch templates
  const { data: templates = [] } = useQuery({
    queryKey: ['templates', selectedCategory],
    queryFn: () => getTemplates({ 
      category_id: selectedCategory || undefined,
      is_active: true,
      include_system: true 
    })
  });

  // Generate document mutation
  const generateMutation = useMutation({
    mutationFn: generateDocument,
    onSuccess: (document) => {
      // Navigate to document editor
      navigate(`/documents/${document.id}/edit`);
    }
  });

  // Filter clients based on search
  const filteredClients = Array.isArray(clients) ? clients.filter((client: Client) => 
    `${client.first_name} ${client.last_name}`.toLowerCase().includes(clientSearch.toLowerCase()) ||
    client.email?.toLowerCase().includes(clientSearch.toLowerCase())
  ) : [];

  // Pre-select client if ID provided
  useEffect(() => {
    if (initialClientId && Array.isArray(clients) && clients.length > 0) {
      const client = clients.find((c: Client) => c.id === parseInt(initialClientId));
      if (client) {
        setSelectedClient(client);
        setCurrentStep(1); // Skip to template selection
      }
    }
  }, [initialClientId, clients]);

  // Auto-generate title when template is selected
  useEffect(() => {
    if (selectedTemplate && selectedClient && !documentTitle) {
      const date = new Date().toLocaleDateString('en-GB', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
      });
      setDocumentTitle(`${selectedTemplate.name} - ${selectedClient.first_name} ${selectedClient.last_name} - ${date}`);
    }
  }, [selectedTemplate, selectedClient]);

  const handleNext = () => {
    if (currentStep < WIZARD_STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleGenerate = async () => {
    if (!selectedClient || !selectedTemplate) return;

    await generateMutation.mutateAsync({
      template_id: selectedTemplate.id,
      client_id: selectedClient.id,
      title: documentTitle,
      description: documentDescription
    });
  };

  const canProceed = () => {
    switch (currentStep) {
      case 0:
        return selectedClient !== null;
      case 1:
        return selectedTemplate !== null;
      case 2:
        return documentTitle.trim() !== '';
      case 3:
        return true;
      default:
        return false;
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Search Clients
              </label>
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredClients.map((client) => (
                <div
                  key={client.id}
                  onClick={() => setSelectedClient(client)}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    selectedClient?.id === client.id
                      ? 'border-indigo-500 bg-indigo-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{client.first_name} {client.last_name}</p>
                      <p className="text-sm text-gray-500">{client.email}</p>
                    </div>
                    {selectedClient?.id === client.id && (
                      <CheckCircleIcon className="h-5 w-5 text-indigo-600" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 1:
        return (
          <div className="space-y-4">
            {/* Category Filter */}
            <div className="flex space-x-2 overflow-x-auto pb-2">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-3 py-1 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === null
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-3 py-1 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                    selectedCategory === category.id
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>

            {/* Templates Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
              {templates.map((template) => (
                <div
                  key={template.id}
                  onClick={() => setSelectedTemplate(template)}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    selectedTemplate?.id === template.id
                      ? 'border-indigo-500 bg-indigo-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{template.name}</h4>
                      {template.description && (
                        <p className="text-sm text-gray-500 mt-1">{template.description}</p>
                      )}
                      <div className="flex items-center space-x-2 mt-2">
                        <span className="text-xs text-gray-500">
                          {getTemplateTypeLabel(template.template_type as DocumentTemplateType)}
                        </span>
                        {template.is_system_template && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                            System
                          </span>
                        )}
                      </div>
                    </div>
                    {selectedTemplate?.id === template.id && (
                      <CheckCircleIcon className="h-5 w-5 text-indigo-600 flex-shrink-0 ml-2" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Document Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={documentTitle}
                onChange={(e) => setDocumentTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                required
              />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <textarea
                value={documentDescription}
                onChange={(e) => setDocumentDescription(e.target.value)}
                rows={4}
                placeholder="Add any notes or description for this document..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <div>
                <p className="text-sm font-medium text-gray-500">Client</p>
                <p className="text-gray-900">{selectedClient?.first_name} {selectedClient?.last_name}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Template</p>
                <p className="text-gray-900">{selectedTemplate?.name}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Document Title</p>
                <p className="text-gray-900">{documentTitle}</p>
              </div>
              {documentDescription && (
                <div>
                  <p className="text-sm font-medium text-gray-500">Description</p>
                  <p className="text-gray-900">{documentDescription}</p>
                </div>
              )}
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                The document will be generated using the selected template and populated with data from {selectedClient?.first_name} {selectedClient?.last_name}'s profile. 
                You'll be able to review and edit the document before finalizing.
              </p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Generate Document</h1>
        <p className="mt-1 text-sm text-gray-600">
          Create a new document from a template
        </p>
      </div>

      {/* Progress Steps */}
      <nav className="mb-8">
        <ol className="flex items-center">
          {WIZARD_STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.id} className={`relative ${index !== WIZARD_STEPS.length - 1 ? 'pr-8 sm:pr-20 flex-1' : ''}`}>
                <div className="flex items-center">
                  <div
                    className={`relative flex h-8 w-8 items-center justify-center rounded-full ${
                      index < currentStep
                        ? 'bg-indigo-600'
                        : index === currentStep
                        ? 'bg-indigo-600'
                        : 'bg-gray-300'
                    }`}
                  >
                    {index < currentStep ? (
                      <CheckCircleIcon className="h-5 w-5 text-white" />
                    ) : (
                      <Icon className="h-5 w-5 text-white" />
                    )}
                  </div>
                  {index !== WIZARD_STEPS.length - 1 && (
                    <div className="absolute top-4 w-full -translate-y-1/2">
                      <div className={`h-0.5 ${index < currentStep ? 'bg-indigo-600' : 'bg-gray-300'}`} />
                    </div>
                  )}
                </div>
                <div className="mt-2">
                  <p className={`text-xs font-medium ${
                    index <= currentStep ? 'text-gray-900' : 'text-gray-500'
                  }`}>
                    {step.title}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step Content */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">
          {WIZARD_STEPS[currentStep].title}
        </h2>
        <p className="text-sm text-gray-600 mb-6">
          {WIZARD_STEPS[currentStep].description}
        </p>
        
        {renderStepContent()}
      </div>

      {/* Navigation Buttons */}
      <div className="flex justify-between">
        <button
          onClick={() => navigate('/documents')}
          className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        
        <div className="flex space-x-3">
          {currentStep > 0 && (
            <button
              onClick={handleBack}
              className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-2" />
              Back
            </button>
          )}
          
          {currentStep < WIZARD_STEPS.length - 1 ? (
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400"
            >
              Next
              <ArrowRightIcon className="h-4 w-4 ml-2" />
            </button>
          ) : (
            <button
              onClick={handleGenerate}
              disabled={generateMutation.isPending || !canProceed()}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400"
            >
              {generateMutation.isPending ? 'Generating...' : 'Generate Document'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}