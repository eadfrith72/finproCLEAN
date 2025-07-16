import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Save, PieChart, Plus, Trash2, Search, AlertTriangle, CheckCircle, Shuffle } from 'lucide-react';
import { investmentApi } from '../api/investments';
import { apiClient } from '../api/client';
import type { 
  ModelPortfolioCreate, 
  AssetAllocationItem, 
  AssetClass,
  ApprovedInvestment,
  PortfolioInvestmentSelectionCreate
} from '../api/investments';

interface RiskProfile {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
  asset_allocation?: Record<string, number>;
}

interface InvestmentSelection {
  approved_investment_id: number;
  asset_class_id: number;
  allocation_percentage: number; // This is percentage of the PORTFOLIO, not the asset class
  approved_investment?: ApprovedInvestment;
}

interface SimplePortfolioWizardProps {
  isOpen: boolean;
  onClose: () => void;
}

const SimplePortfolioWizard: React.FC<SimplePortfolioWizardProps> = ({ isOpen, onClose }) => {
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [selectedAssetClass, setSelectedAssetClass] = useState<number | null>(null);
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [investmentSelections, setInvestmentSelections] = useState<InvestmentSelection[]>([]);
  const [selectedInvestment, setSelectedInvestment] = useState<ApprovedInvestment | null>(null);
  const [allocationInput, setAllocationInput] = useState('');
  const [formData, setFormData] = useState<ModelPortfolioCreate>({
    name: '',
    code: '',
    portfolio_type: 'strategic',
    asset_allocation: [],
    rebalance_frequency: 'quarterly',
    rebalance_threshold: 5,
    minimum_investment: 0,
    is_active: true,
    is_default: false,
  });

  // Fetch asset classes
  const { data: assetClasses } = useQuery({
    queryKey: ['assetClasses'],
    queryFn: async () => {
      const response = await investmentApi.getAssetClasses({ is_active: true });
      return response.data;
    },
  });

  // Fetch risk profiles
  const { data: riskProfiles } = useQuery({
    queryKey: ['riskProfiles'],
    queryFn: async () => {
      const response = await apiClient.get<RiskProfile[]>('/risk/profiles');
      return response.data;
    },
  });

  // Fetch approved investments for modal
  const { data: approvedInvestments } = useQuery({
    queryKey: ['approvedInvestments', selectedAssetClass],
    queryFn: async () => {
      const response = await investmentApi.getApprovedInvestments({ 
        is_active: true,
        asset_class_id: selectedAssetClass || undefined
      });
      return response.data;
    },
    enabled: !!selectedAssetClass,
  });

  // Initialize allocations when asset classes are loaded
  useEffect(() => {
    if (assetClasses && formData.asset_allocation.length === 0) {
      const initialAllocations: AssetAllocationItem[] = assetClasses.map(ac => ({
        asset_class_id: ac.id,
        allocation: 0,
      }));
      setFormData(prev => ({ ...prev, asset_allocation: initialAllocations }));
    }
  }, [assetClasses, formData.asset_allocation.length]);

  // Update allocations when risk profile is selected
  useEffect(() => {
    if (formData.risk_profile_id && assetClasses) {
      const selectedProfile = riskProfiles?.find(rp => rp.id === formData.risk_profile_id);
      if (selectedProfile?.asset_allocation) {
        const newAllocations = assetClasses.map(ac => ({
          asset_class_id: ac.id,
          allocation: selectedProfile.asset_allocation?.[ac.id.toString()] || 0,
        }));
        setFormData(prev => ({ ...prev, asset_allocation: newAllocations }));
        // Clear investment selections when risk profile changes
        setInvestmentSelections([]);
      }
    }
  }, [formData.risk_profile_id, assetClasses, riskProfiles]);

  // Create portfolio mutation
  const createMutation = useMutation({
    mutationFn: async (data: { portfolio: ModelPortfolioCreate; selections: InvestmentSelection[] }) => {
      // First create the portfolio
      const portfolioResponse = await investmentApi.createModelPortfolio(data.portfolio);
      
      // Then add investment selections if any
      const portfolioId = portfolioResponse.data.id;
      for (const selection of data.selections) {
        // Convert portfolio percentage to asset class percentage
        const assetClassAllocation = data.portfolio.asset_allocation.find(
          a => a.asset_class_id === selection.asset_class_id
        )?.allocation || 0;
        
        const assetClassPercentage = assetClassAllocation > 0 
          ? (selection.allocation_percentage / assetClassAllocation) * 100
          : 0;

        await investmentApi.addPortfolioInvestmentSelection(portfolioId, {
          approved_investment_id: selection.approved_investment_id,
          asset_class_id: selection.asset_class_id,
          allocation_percentage: assetClassPercentage, // API expects percentage within asset class
        });
      }
      
      return portfolioResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      onClose();
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to create portfolio');
    },
  });

  const resetForm = () => {
    const initialAllocations = assetClasses?.map(ac => ({
      asset_class_id: ac.id,
      allocation: 0,
    })) || [];
    
    setFormData({
      name: '',
      code: '',
      portfolio_type: 'strategic',
      asset_allocation: initialAllocations,
      rebalance_frequency: 'quarterly',
      rebalance_threshold: 5,
      minimum_investment: 0,
      is_active: true,
      is_default: false,
    });
    setInvestmentSelections([]);
    setStep(1);
  };

  const handleAddInvestment = () => {
    if (!selectedInvestment || !selectedAssetClass || !allocationInput) return;
    
    const percentage = parseFloat(allocationInput);
    if (isNaN(percentage) || percentage <= 0) return;

    // Get the maximum allowed allocation for this asset class
    const assetClassAllocation = formData.asset_allocation.find(
      a => a.asset_class_id === selectedAssetClass
    )?.allocation || 0;

    // Get current total for this asset class
    const currentTotal = getAssetClassTotalAllocation(selectedAssetClass);
    
    // Check if adding this would exceed the limit
    if (currentTotal + percentage > assetClassAllocation) {
      return; // Validation message is shown in UI
    }
    
    const newSelection: InvestmentSelection = {
      approved_investment_id: selectedInvestment.id,
      asset_class_id: selectedAssetClass,
      allocation_percentage: percentage, // Store as portfolio percentage
      approved_investment: selectedInvestment,
    };
    
    setInvestmentSelections(prev => [...prev, newSelection]);
    setSelectedInvestment(null);
    setAllocationInput('');
    setShowInvestmentModal(false);
    setSearchTerm('');
  };

  const handleRemoveInvestment = (index: number) => {
    setInvestmentSelections(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateInvestmentAllocation = (index: number, percentage: number) => {
    const selection = investmentSelections[index];
    if (!selection) return;

    // Get the maximum allowed allocation for this asset class
    const assetClassAllocation = formData.asset_allocation.find(
      a => a.asset_class_id === selection.asset_class_id
    )?.allocation || 0;

    // Get current total for this asset class (excluding this selection)
    const currentTotal = investmentSelections
      .filter((sel, i) => sel.asset_class_id === selection.asset_class_id && i !== index)
      .reduce((sum, sel) => sum + sel.allocation_percentage, 0);
    
    // Check if the new value would exceed the limit
    if (currentTotal + percentage > assetClassAllocation) {
      return; // Don't update if it would exceed
    }

    setInvestmentSelections(prev => prev.map((selection, i) => 
      i === index ? { ...selection, allocation_percentage: percentage } : selection
    ));
  };

  const getAssetClassSelections = (assetClassId: number) => {
    return investmentSelections.filter(sel => sel.asset_class_id === assetClassId);
  };

  const getAssetClassTotalAllocation = (assetClassId: number) => {
    return getAssetClassSelections(assetClassId).reduce((sum, sel) => sum + sel.allocation_percentage, 0);
  };

  const getTotalPortfolioAllocation = () => {
    return investmentSelections.reduce((sum, sel) => sum + sel.allocation_percentage, 0);
  };

  const handleDistributeEqually = (assetClassId: number) => {
    const assetClassAllocation = formData.asset_allocation.find(
      a => a.asset_class_id === assetClassId
    )?.allocation || 0;
    
    const assetClassSelections = getAssetClassSelections(assetClassId);
    if (assetClassSelections.length < 2) return;
    
    // Calculate equal portfolio percentage for each investment
    const equalPortfolioPercentage = assetClassAllocation / assetClassSelections.length;
    
    // Update all selections with equal percentages
    setInvestmentSelections(prev => prev.map(selection => {
      if (selection.asset_class_id === assetClassId) {
        return { ...selection, allocation_percentage: equalPortfolioPercentage };
      }
      return selection;
    }));
  };

  const handleSubmit = () => {
    if (!formData.risk_profile_id) {
      return;
    }

    // Filter out zero allocations
    const filteredData = {
      ...formData,
      asset_allocation: formData.asset_allocation.filter(item => item.allocation > 0),
    };

    createMutation.mutate({
      portfolio: filteredData,
      selections: investmentSelections,
    });
  };

  const filteredInvestments = approvedInvestments?.filter(inv => 
    inv.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.provider.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.product_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const portfolioTypes = [
    { value: 'strategic', label: 'Strategic' },
    { value: 'tactical', label: 'Tactical' },
    { value: 'retirement', label: 'Retirement' },
    { value: 'conservative', label: 'Conservative' },
    { value: 'aggressive', label: 'Aggressive' },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-2xl font-bold text-white">Create New Portfolio</h3>
              <p className="text-blue-100 mt-1">
                Step {step} of 2: {step === 1 ? 'Basic Information' : 'Investment Selection'}
              </p>
            </div>
            <button
              onClick={() => {
                onClose();
                resetForm();
              }}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-4 bg-gray-50 border-b">
          <div className="flex items-center justify-between">
            {[1, 2].map((stepNum) => (
              <div key={stepNum} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  stepNum <= step ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-500'
                }`}>
                  {stepNum}
                </div>
                <span className={`ml-2 text-sm ${
                  stepNum <= step ? 'text-blue-600 font-medium' : 'text-gray-500'
                }`}>
                  {stepNum === 1 ? 'Basic Info' : 'Investments'}
                </span>
                {stepNum < 2 && (
                  <div className={`w-12 h-0.5 mx-4 ${
                    stepNum < step ? 'bg-blue-600' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6">
          {/* Step 1: Basic Information */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                    placeholder="Conservative Growth Portfolio"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Code
                  </label>
                  <input
                    type="text"
                    value={formData.code || ''}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    maxLength={20}
                    placeholder="CGP001"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Portfolio Type
                  </label>
                  <select
                    value={formData.portfolio_type || ''}
                    onChange={(e) => setFormData({ ...formData, portfolio_type: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {portfolioTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Risk Profile <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.risk_profile_id || ''}
                  onChange={(e) => setFormData({ ...formData, risk_profile_id: e.target.value ? parseInt(e.target.value) : undefined })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select risk profile</option>
                  {riskProfiles?.filter(rp => rp.is_active).map((rp) => (
                    <option key={rp.id} value={rp.id}>
                      {rp.name}
                    </option>
                  ))}
                </select>
                {formData.risk_profile_id && (
                  <p className="mt-1 text-sm text-gray-600">
                    Asset allocations will be set based on the selected risk profile
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="A conservative growth portfolio suitable for investors with moderate risk tolerance..."
                />
              </div>
            </div>
          )}

          {/* Step 2: Investment Selection */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-800">
                  Select Investments for Each Asset Class
                </h4>
                <div className="text-lg font-bold text-gray-900">
                  Total Portfolio: {getTotalPortfolioAllocation().toFixed(1)}%
                </div>
              </div>
              
              {!formData.risk_profile_id ? (
                <div className="text-center py-8 text-gray-500">
                  <AlertTriangle size={48} className="mx-auto mb-3 text-yellow-500" />
                  <p className="text-lg">Please select a risk profile first</p>
                  <button
                    onClick={() => setStep(1)}
                    className="mt-4 px-4 py-2 text-blue-600 hover:text-blue-800"
                  >
                    ← Go back to select risk profile
                  </button>
                </div>
              ) : (
                <>
                  {formData.asset_allocation.filter(item => item.allocation > 0).map((allocation) => {
                    const assetClass = assetClasses?.find(ac => ac.id === allocation.asset_class_id);
                    if (!assetClass) return null;
                    
                    const selections = getAssetClassSelections(allocation.asset_class_id);
                    const totalAllocated = getAssetClassTotalAllocation(allocation.asset_class_id);
                    const remaining = allocation.allocation - totalAllocated;
                    const isComplete = Math.abs(remaining) < 0.01;
                    
                    return (
                      <div key={allocation.asset_class_id} className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-2">
                            {assetClass.color_code && (
                              <div 
                                className="w-4 h-4 rounded-full"
                                style={{ backgroundColor: assetClass.color_code }}
                              />
                            )}
                            <h5 className="font-medium text-gray-900">{assetClass.name}</h5>
                            <span className="text-sm text-gray-500">
                              Maximum: {allocation.allocation.toFixed(1)}%
                            </span>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className={`text-sm font-medium ${
                              isComplete ? 'text-green-600' : 
                              totalAllocated > allocation.allocation ? 'text-red-600' : 'text-orange-600'
                            }`}>
                              {totalAllocated.toFixed(1)}% / {allocation.allocation.toFixed(1)}%
                            </span>
                            <button
                              onClick={() => {
                                setSelectedAssetClass(allocation.asset_class_id);
                                setShowInvestmentModal(true);
                              }}
                              disabled={isComplete || totalAllocated >= allocation.allocation}
                              className={`px-3 py-1 rounded-md transition-colors text-sm ${
                                isComplete || totalAllocated >= allocation.allocation
                                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                              }`}
                            >
                              <Plus size={14} className="inline mr-1" />
                              Add Investment
                            </button>
                            {selections.length >= 2 && (
                              <button
                                onClick={() => handleDistributeEqually(allocation.asset_class_id)}
                                className="px-3 py-1 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors text-sm ml-2"
                                title="Distribute equally among all investments"
                              >
                                <Shuffle size={14} className="inline mr-1" />
                                Distribute Equally
                              </button>
                            )}
                          </div>
                        </div>
                        
                        {selections.length > 0 ? (
                          <div className="space-y-2">
                            {selections.map((selection, index) => (
                              <div key={index} className="bg-white rounded p-3 flex items-center justify-between">
                                <div className="flex-1">
                                  <div className="font-medium text-sm">{selection.approved_investment?.product_name}</div>
                                  <div className="text-xs text-gray-500">
                                    {selection.approved_investment?.provider}
                                  </div>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <input
                                    type="number"
                                    value={selection.allocation_percentage}
                                    onChange={(e) => handleUpdateInvestmentAllocation(
                                      investmentSelections.findIndex(s => s === selection),
                                      parseFloat(e.target.value) || 0
                                    )}
                                    className="w-20 px-2 py-1 text-sm border border-gray-300 rounded text-right"
                                    min="0"
                                    max={allocation.allocation}
                                    step="0.1"
                                  />
                                  <span className="text-sm text-gray-500">%</span>
                                  <button
                                    onClick={() => handleRemoveInvestment(
                                      investmentSelections.findIndex(s => s === selection)
                                    )}
                                    className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-4 text-gray-500 text-sm">
                            No investments selected for this asset class
                          </div>
                        )}
                        
                        {/* Progress indicator */}
                        <div className="mt-3">
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className={`h-2 rounded-full transition-all duration-300 ${
                                isComplete ? 'bg-green-500' : 
                                totalAllocated > allocation.allocation ? 'bg-red-500' : 'bg-orange-500'
                              }`}
                              style={{ width: `${Math.min((totalAllocated / allocation.allocation) * 100, 100)}%` }}
                            />
                          </div>
                          {remaining > 0.01 && (
                            <p className="text-xs text-gray-600 mt-1">
                              {remaining.toFixed(1)}% remaining to allocate
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  
                  {/* Summary */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-blue-800">Portfolio Summary</h3>
                        <div className="mt-2 text-sm text-blue-700">
                          <p>• Total allocated: {getTotalPortfolioAllocation().toFixed(1)}% of 100%</p>
                          <p>• Each asset class is limited to its risk profile allocation</p>
                          <p>• Investments show percentage of total portfolio</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between pt-6 border-t border-gray-200 mt-6">
            <button
              onClick={() => {
                if (step > 1) {
                  setStep(step - 1);
                } else {
                  onClose();
                  resetForm();
                }
              }}
              className="flex items-center px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft size={16} className="mr-2" />
              {step > 1 ? 'Previous' : 'Cancel'}
            </button>
            
            <button
              onClick={() => {
                if (step < 2) {
                  // Validate current step
                  if (step === 1) {
                    if (!formData.name) {
                      return;
                    }
                    if (!formData.risk_profile_id) {
                      return;
                    }
                  }
                  setStep(step + 1);
                } else {
                  handleSubmit();
                }
              }}
              disabled={createMutation.isPending || (step === 1 && (!formData.name || !formData.risk_profile_id))}
              className={`flex items-center px-6 py-2 rounded-lg transition-all duration-200 ${
                createMutation.isPending || (step === 1 && (!formData.name || !formData.risk_profile_id))
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:from-blue-700 hover:to-purple-700'
              }`}
            >
              {step < 2 ? (
                <>
                  Next
                  <ArrowRight size={16} className="ml-2" />
                </>
              ) : (
                <>
                  <Save size={16} className="mr-2" />
                  {createMutation.isPending ? 'Creating...' : 'Create Portfolio'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Investment Selection Modal */}
      {showInvestmentModal && selectedAssetClass && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-white">Add Investment</h3>
                <button
                  onClick={() => {
                    setShowInvestmentModal(false);
                    setSearchTerm('');
                    setSelectedInvestment(null);
                    setAllocationInput('');
                  }}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6">
              {!selectedInvestment ? (
                <>
                  {/* Search */}
                  <div className="mb-6">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search investments..."
                        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Investment List */}
                  <div className="max-h-96 overflow-y-auto space-y-2">
                    {filteredInvestments?.map((investment) => {
                      const isAlreadySelected = investmentSelections.some(
                        sel => sel.approved_investment_id === investment.id
                      );

                      return (
                        <div
                          key={investment.id}
                          className={`border rounded-lg p-4 ${
                            isAlreadySelected ? 'bg-gray-100 opacity-60' : 'hover:bg-gray-50 cursor-pointer'
                          }`}
                          onClick={() => !isAlreadySelected && setSelectedInvestment(investment)}
                        >
                          <div className="flex justify-between items-center">
                            <div className="flex-1">
                              <h4 className="font-medium text-gray-900">{investment.product_name}</h4>
                              <p className="text-sm text-gray-600 mt-1">
                                {investment.provider}
                                {investment.product_code && ` • ${investment.product_code}`}
                                {investment.management_fee && ` • Fee: ${investment.management_fee}%`}
                              </p>
                            </div>
                            {isAlreadySelected && (
                              <span className="text-sm text-gray-500">Already selected</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Allocation Input */
                <div className="space-y-6">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 mb-2">{selectedInvestment.product_name}</h4>
                    <p className="text-sm text-gray-600">
                      {selectedInvestment.provider}
                      {selectedInvestment.product_code && ` • ${selectedInvestment.product_code}`}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Portfolio Allocation (%)
                    </label>
                    <div className="flex items-center space-x-4">
                      <input
                        type="number"
                        value={allocationInput}
                        onChange={(e) => setAllocationInput(e.target.value)}
                        placeholder="0.0"
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        min="0"
                        step="0.1"
                        autoFocus
                      />
                      <span className="text-gray-500">%</span>
                    </div>
                    
                    {(() => {
                      const assetClassAllocation = formData.asset_allocation.find(
                        a => a.asset_class_id === selectedAssetClass
                      )?.allocation || 0;
                      const currentTotal = getAssetClassTotalAllocation(selectedAssetClass);
                      const remaining = assetClassAllocation - currentTotal;
                      const inputValue = parseFloat(allocationInput) || 0;
                      
                      return (
                        <>
                          <p className="text-sm text-gray-600 mt-2">
                            Maximum available: {remaining.toFixed(1)}% of portfolio
                          </p>
                          {inputValue > remaining && (
                            <p className="text-sm text-red-600 mt-1">
                              Allocation exceeds available amount
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => {
                        setSelectedInvestment(null);
                        setAllocationInput('');
                      }}
                      className="px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleAddInvestment}
                      disabled={!allocationInput || parseFloat(allocationInput) <= 0 || (() => {
                        const assetClassAllocation = formData.asset_allocation.find(
                          a => a.asset_class_id === selectedAssetClass
                        )?.allocation || 0;
                        const currentTotal = getAssetClassTotalAllocation(selectedAssetClass);
                        const remaining = assetClassAllocation - currentTotal;
                        return parseFloat(allocationInput) > remaining;
                      })()}
                      className={`px-6 py-2 rounded-lg transition-colors ${
                        !allocationInput || parseFloat(allocationInput) <= 0 || (() => {
                          const assetClassAllocation = formData.asset_allocation.find(
                            a => a.asset_class_id === selectedAssetClass
                          )?.allocation || 0;
                          const currentTotal = getAssetClassTotalAllocation(selectedAssetClass);
                          const remaining = assetClassAllocation - currentTotal;
                          return parseFloat(allocationInput) > remaining;
                        })()
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      Add Investment
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SimplePortfolioWizard;