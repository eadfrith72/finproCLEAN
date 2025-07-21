import React, { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { 
  DocumentTextIcon, 
  UserGroupIcon, 
  CalculatorIcon,
  DocumentMagnifyingGlassIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { clientApi } from '../../api/client';
import { getKiwiSaverSOATemplates, getKiwiSaverCalculations, generateKiwiSaverSOA } from '../../api/documents';
import { useToast } from '../../contexts/ToastContext';

interface WizardStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const steps: WizardStep[] = [
  {
    id: 'client',
    title: 'Select Client',
    description: 'Choose the client and family member',
    icon: <UserGroupIcon className="w-6 h-6" />
  },
  {
    id: 'review',
    title: 'Review Data',
    description: 'Review KiwiSaver account details',
    icon: <CalculatorIcon className="w-6 h-6" />
  },
  {
    id: 'template',
    title: 'Choose Template',
    description: 'Select SOA template',
    icon: <DocumentTextIcon className="w-6 h-6" />
  },
  {
    id: 'preview',
    title: 'Preview & Generate',
    description: 'Review and generate document',
    icon: <DocumentMagnifyingGlassIcon className="w-6 h-6" />
  }
];

export default function KiwiSaverSOAWizard({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [calculationData, setCalculationData] = useState<any>(null);
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);

  // Fetch clients
  const { data: clients = [], isLoading: clientsLoading, error: clientsError } = useQuery({
    queryKey: ['clients'],
    queryFn: () => clientApi.getClients().then(res => res.data)
  });

  // Debug logging
  useEffect(() => {
    if (clients.length > 0) {
      console.log('Clients loaded:', clients);
    }
    if (clientsError) {
      console.error('Error loading clients:', clientsError);
    }
  }, [clients, clientsError]);

  // Fetch family members when client is selected
  const { data: familyMembersData, isLoading: familyMembersLoading, error: familyMembersError } = useQuery({
    queryKey: ['family-members', selectedClient?.id],
    queryFn: async () => {
      console.log('Fetching family members for client:', selectedClient.id);
      const response = await clientApi.getFamilyMembers(selectedClient.id);
      console.log('Family members response:', response.data);
      return response.data;
    },
    enabled: !!selectedClient?.id
  });

  // Update family members when they are loaded
  useEffect(() => {
    console.log('Family members data changed:', familyMembersData);
    if (familyMembersError) {
      console.error('Error loading family members:', familyMembersError);
    }
    if (familyMembersData && Array.isArray(familyMembersData)) {
      console.log('Family members found:', familyMembersData.length);
      setFamilyMembers(familyMembersData);
      // Auto-select primary or first member
      const primaryMember = familyMembersData.find((m: any) => m.is_primary);
      if (primaryMember || familyMembersData[0]) {
        setSelectedMember(primaryMember || familyMembersData[0]);
      }
    }
  }, [familyMembersData, familyMembersError]);

  // Fetch KiwiSaver SOA templates
  const { data: templates = [], isLoading: templatesLoading } = useQuery({
    queryKey: ['kiwisaver-soa-templates'],
    queryFn: async () => {
      const response = await getKiwiSaverSOATemplates();
      return response.data;
    },
    enabled: currentStep === 2
  });

  // Fetch KiwiSaver calculations when client is selected
  const { data: calculations, isLoading: calculationsLoading, error: calculationsError } = useQuery({
    queryKey: ['kiwisaver-calculations', selectedClient?.id, selectedMember?.id],
    queryFn: async () => {
      console.log('Fetching KiwiSaver calculations for:', {
        clientId: selectedClient.id,
        memberId: selectedMember?.id
      });
      const response = await getKiwiSaverCalculations(
        selectedClient.id,
        selectedMember?.id
      );
      console.log('KiwiSaver calculations response:', response);
      return response.data.calculations;
    },
    enabled: !!selectedClient && !!selectedMember && currentStep === 1
  });

  // Debug logging for calculations
  useEffect(() => {
    if (calculationsError) {
      console.error('Error loading calculations:', calculationsError);
    }
  }, [calculationsError]);

  // Generate document mutation
  const generateMutation = useMutation({
    mutationFn: async () => {
      return generateKiwiSaverSOA({
        client_id: selectedClient.id,
        family_member_id: selectedMember?.id,
        template_id: selectedTemplate.id,
        title: `KiwiSaver Statement of Advice - ${selectedClient.full_name}`
      });
    },
    onSuccess: (response) => {
      showToast('KiwiSaver SOA generated successfully!', 'success');
      // Navigate to document view
      navigate(`/documents/${response.data.document_id}`);
      onClose();
    },
    onError: () => {
      showToast('Failed to generate document', 'error');
    }
  });

  const canProceed = () => {
    switch (currentStep) {
      case 0:
        // Allow proceeding if client is selected and either:
        // - A family member is selected, OR
        // - The client has no family members (but only after loading is complete)
        return selectedClient && !familyMembersLoading && (selectedMember || familyMembers.length === 0);
      case 1:
        return calculations && calculations.kiwisaver;
      case 2:
        return selectedTemplate;
      case 3:
        return true;
      default:
        return false;
    }
  };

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

  const handleGenerate = () => {
    generateMutation.mutate();
  };

  const renderStepContent = () => {
    console.log('Rendering step:', currentStep, 'Selected client:', selectedClient?.id, 'Selected member:', selectedMember?.id);
    switch (currentStep) {
      case 0:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Client
              </label>
              {clientsLoading ? (
                <div className="w-full px-4 py-3 border border-gray-300 rounded-xl text-gray-500">
                  Loading clients...
                </div>
              ) : clientsError ? (
                <div className="w-full px-4 py-3 border border-red-300 rounded-xl text-red-600">
                  Error loading clients
                </div>
              ) : (
                <select
                  value={selectedClient?.id || ''}
                  onChange={(e) => {
                    const client = clients.find((c: any) => c.id === parseInt(e.target.value));
                    console.log('Selected client data:', client);
                    setSelectedClient(client);
                    setSelectedMember(null); // Reset member selection
                    setFamilyMembers([]); // Reset family members until they're loaded
                  }}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">
                    {clients.length === 0 ? "No clients found" : "Choose a client..."}
                  </option>
                  {clients.map((client: any) => (
                    <option key={client.id} value={client.id}>
                      {client.full_name || `${client.first_name} ${client.last_name}`}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedClient && familyMembersLoading && (
              <div className="w-full px-4 py-3 border border-gray-300 rounded-xl text-gray-500">
                Loading family members...
              </div>
            )}

            {selectedClient && !familyMembersLoading && familyMembers.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Family Member
                </label>
                <div className="space-y-2">
                  {familyMembers.map((member: any) => (
                    <label
                      key={member.id}
                      className={`flex items-center p-4 border rounded-xl cursor-pointer transition-all ${
                        selectedMember?.id === member.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300 hover:border-gray-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="family_member"
                        value={member.id}
                        checked={selectedMember?.id === member.id}
                        onChange={() => setSelectedMember(member)}
                        className="mr-3"
                      />
                      <div>
                        <div className="font-medium">
                          {member.first_name} {member.last_name}
                          {member.is_primary && (
                            <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                              Primary
                            </span>
                          )}
                        </div>
                        {member.date_of_birth && (
                          <div className="text-sm text-gray-600">
                            Born: {format(new Date(member.date_of_birth), 'dd MMM yyyy')}
                          </div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {selectedClient && !familyMembersLoading && familyMembers.length === 0 && (
              <div className="w-full px-4 py-3 border border-yellow-300 rounded-xl text-yellow-700 bg-yellow-50">
                No family members found for this client. Please add family members in the client profile.
              </div>
            )}
          </div>
        );

      case 1:
        return (
          <div className="space-y-6">
            {calculationsLoading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              </div>
            ) : calculations && calculations.kiwisaver ? (
              <>
                <div className="bg-blue-50 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    KiwiSaver Account Summary
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-gray-600">Provider</span>
                      <p className="font-medium">{calculations.kiwisaver?.provider}</p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Current Balance</span>
                      <p className="font-medium">{calculations.kiwisaver?.current_balance}</p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Contribution Rate</span>
                      <p className="font-medium">{calculations.kiwisaver?.contribution_rate}</p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Risk Profile</span>
                      <p className="font-medium">{calculations.kiwisaver?.risk_profile}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-green-50 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Retirement Projections
                  </h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center">
                      <span className="text-sm text-gray-600">Conservative</span>
                      <p className="font-medium text-lg">{calculations.projection?.balance_low}</p>
                    </div>
                    <div className="text-center">
                      <span className="text-sm text-gray-600">Target</span>
                      <p className="font-medium text-lg text-green-600">
                        {calculations.projection?.balance_target}
                      </p>
                    </div>
                    <div className="text-center">
                      <span className="text-sm text-gray-600">Optimistic</span>
                      <p className="font-medium text-lg">{calculations.projection?.balance_high}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-purple-50 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Post-Retirement Analysis
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-gray-600">Weekly Spending Capacity</span>
                      <p className="font-medium">{calculations.retirement?.weekly_spending}</p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Years in Retirement</span>
                      <p className="font-medium">{calculations.retirement?.years_in_retirement} years</p>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-12">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-yellow-100 rounded-full mb-4">
                  <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  No KiwiSaver Account Found
                </h3>
                <p className="text-gray-600 mb-4">
                  {selectedMember ? `${selectedMember.first_name} ${selectedMember.last_name}` : 'This member'} doesn't have a KiwiSaver account set up yet.
                </p>
                <p className="text-sm text-gray-500">
                  Please add a KiwiSaver account for this member in the client profile before generating a Statement of Advice.
                </p>
                <button
                  onClick={() => navigate(`/clients/${selectedClient.id}?tab=kiwisaver`)}
                  className="mt-4 inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Go to Client Profile
                </button>
              </div>
            )}
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-gray-900">
              Select Document Template
            </h3>
            {templatesLoading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              </div>
            ) : templates.length > 0 ? (
              <div className="space-y-3">
                {templates.map((template: any) => (
                  <label
                    key={template.id}
                    className={`flex items-start p-4 border rounded-xl cursor-pointer transition-all ${
                      selectedTemplate?.id === template.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="template"
                      value={template.id}
                      checked={selectedTemplate?.id === template.id}
                      onChange={() => setSelectedTemplate(template)}
                      className="mr-3 mt-1"
                    />
                    <div className="flex-1">
                      <div className="font-medium">{template.name}</div>
                      {template.description && (
                        <div className="text-sm text-gray-600 mt-1">{template.description}</div>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        {template.is_system_template && (
                          <span className="bg-gray-100 px-2 py-1 rounded">System Template</span>
                        )}
                        {template.is_firm_default && (
                          <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded">
                            Firm Default
                          </span>
                        )}
                        <span>Updated: {format(new Date(template.updated_at), 'dd MMM yyyy')}</span>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <DocumentTextIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No KiwiSaver SOA templates available</p>
                <p className="text-sm text-gray-400 mt-2">
                  Please create a template first in the template management section
                </p>
              </div>
            )}
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Document Preview
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Document Type</span>
                  <span className="font-medium">KiwiSaver Statement of Advice</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Client</span>
                  <span className="font-medium">{selectedClient?.full_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Family Member</span>
                  <span className="font-medium">
                    {selectedMember?.first_name} {selectedMember?.last_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Template</span>
                  <span className="font-medium">{selectedTemplate?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Date</span>
                  <span className="font-medium">{format(new Date(), 'dd MMMM yyyy')}</span>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <p className="text-sm text-yellow-800">
                <strong>Note:</strong> The document will be generated with the latest KiwiSaver 
                calculations and projections. You can edit the document after generation if needed.
              </p>
            </div>

            <div className="flex items-center justify-center py-8">
              <button
                onClick={handleGenerate}
                disabled={generateMutation.isPending}
                className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg disabled:opacity-50"
              >
                {generateMutation.isPending ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                    Generating...
                  </>
                ) : (
                  <>
                    <CheckCircleIcon className="w-5 h-5 mr-2" />
                    Generate Document
                  </>
                )}
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-white">
                Generate KiwiSaver Statement of Advice
              </h2>
              <p className="text-white/80 mt-1">
                Create a personalized SOA document for your client
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white transition-colors"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="px-6 py-4 border-b">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full ${
                    index === currentStep
                      ? 'bg-blue-600 text-white'
                      : index < currentStep
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {index < currentStep ? (
                    <CheckCircleIcon className="w-6 h-6" />
                  ) : (
                    step.icon
                  )}
                </div>
                <div className="ml-3">
                  <p className={`text-sm font-medium ${
                    index === currentStep ? 'text-gray-900' : 'text-gray-500'
                  }`}>
                    {step.title}
                  </p>
                  <p className="text-xs text-gray-500">{step.description}</p>
                </div>
                {index < steps.length - 1 && (
                  <div className={`mx-4 h-0.5 w-16 ${
                    index < currentStep ? 'bg-green-500' : 'bg-gray-200'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 240px)' }}>
          {renderStepContent()}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t bg-gray-50 flex justify-between">
          <button
            onClick={handleBack}
            disabled={currentStep === 0}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeftIcon className="w-4 h-4 mr-2" />
            Back
          </button>
          
          {currentStep < steps.length - 1 ? (
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
              <ChevronRightIcon className="w-4 h-4 ml-2" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}