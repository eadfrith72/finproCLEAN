import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Save, Search, Plus, Trash2, PieChart, AlertTriangle, CheckCircle } from 'lucide-react';
import { investmentApi } from '../api/investments';
import { apiClient } from '../api/client';
import type { 
  ModelPortfolioCreate, 
  AssetAllocationItem, 
  ApprovedInvestment, 
  AssetClass,
  PortfolioInvestmentSelectionCreate 
} from '../api/investments';

interface RiskProfile {
  id: number;
  name: string;
  description: string;
  asset_allocation?: Record<string, number>;
}

interface InvestmentSelection {
  approved_investment_id: number;
  asset_class_id: number;
  allocation_percentage: number;
  approved_investment?: ApprovedInvestment;
}

interface ModelPortfolioWizardProps {
  isOpen: boolean;
  onClose: () => void;
  editingPortfolio?: any;
}

const ModelPortfolioWizard: React.FC<ModelPortfolioWizardProps> = ({ 
  isOpen, 
  onClose, 
  editingPortfolio 
}) => {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAssetClass, setSelectedAssetClass] = useState<number | null>(null);
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [investmentSelections, setInvestmentSelections] = useState<InvestmentSelection[]>([]);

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

  // Fetch approved investments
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
    if (assetClasses && formData.asset_allocation.length === 0 && !editingPortfolio) {
      const initialAllocations: AssetAllocationItem[] = assetClasses.map(ac => ({
        asset_class_id: ac.id,
        allocation: 0,
      }));
      setFormData(prev => ({ ...prev, asset_allocation: initialAllocations }));
    }
  }, [assetClasses, formData.asset_allocation.length, editingPortfolio]);

  // Create portfolio mutation
  const createMutation = useMutation({
    mutationFn: async (data: { portfolio: ModelPortfolioCreate; selections: InvestmentSelection[] }) => {
      // First create the portfolio
      const portfolioResponse = await investmentApi.createModelPortfolio(data.portfolio);
      
      // Then add investment selections
      const portfolioId = portfolioResponse.data.id;
      for (const selection of data.selections) {
        await investmentApi.addPortfolioInvestmentSelection(portfolioId, {
          approved_investment_id: selection.approved_investment_id,
          asset_class_id: selection.asset_class_id,
          allocation_percentage: selection.allocation_percentage,
        });
      }
      
      return portfolioResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      alert('Portfolio created successfully with investments!');
      onClose();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to create portfolio');
    },
  });

  const handleAllocationChange = (assetClassId: number, value: number) => {
    setFormData(prev => ({
      ...prev,
      asset_allocation: prev.asset_allocation.map(item =>
        item.asset_class_id === assetClassId
          ? { ...item, allocation: value }
          : item
      ),
    }));
  };

  const getTotalAllocation = () => {
    return formData.asset_allocation.reduce((sum, item) => sum + item.allocation, 0);
  };

  const handleAddInvestment = (investment: ApprovedInvestment, percentage: number) => {
    if (!selectedAssetClass) return;
    
    const newSelection: InvestmentSelection = {
      approved_investment_id: investment.id,
      asset_class_id: selectedAssetClass,
      allocation_percentage: percentage,
      approved_investment: investment,
    };
    
    setInvestmentSelections(prev => [...prev, newSelection]);
    setShowInvestmentModal(false);
    setSearchTerm('');
  };

  const handleRemoveInvestment = (index: number) => {
    setInvestmentSelections(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateInvestmentAllocation = (index: number, percentage: number) => {
    setInvestmentSelections(prev => prev.map((selection, i) => 
      i === index ? { ...selection, allocation_percentage: percentage } : selection
    ));
  };

  const getAssetClassSelections = (assetClassId: number) => {
    return investmentSelections.filter(sel => sel.asset_class_id === assetClassId);
  };

  const getAssetClassTotalSelection = (assetClassId: number) => {
    return getAssetClassSelections(assetClassId).reduce((sum, sel) => sum + sel.allocation_percentage, 0);
  };

  const handleSubmit = () => {
    // Validate total allocation
    const total = getTotalAllocation();
    if (Math.abs(total - 100) > 0.01) {
      alert(`Asset allocations must sum to 100% (currently ${total.toFixed(2)}%)`);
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-2xl font-bold text-white">
                {editingPortfolio ? 'Edit Portfolio' : 'Create New Portfolio'}
              </h3>
              <p className="text-blue-100 mt-1">
                Step {currentStep} of 3: {
                  currentStep === 1 ? 'Basic Information' :
                  currentStep === 2 ? 'Asset Allocation' :
                  'Investment Selection'
                }
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-4 bg-gray-50 border-b">
          <div className="flex items-center justify-between">
            {[1, 2, 3].map((step) => (
              <div key={step} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  step <= currentStep ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-500'
                }`}>
                  {step}
                </div>
                <span className={`ml-2 text-sm ${
                  step <= currentStep ? 'text-blue-600 font-medium' : 'text-gray-500'
                }`}>
                  {step === 1 ? 'Basic Info' : step === 2 ? 'Allocation' : 'Investments'}
                </span>
                {step < 3 && (
                  <div className={`w-12 h-0.5 mx-4 ${
                    step < currentStep ? 'bg-blue-600' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6">
          {/* Step 1: Basic Information */}
          {currentStep === 1 && (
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
                    <option value="strategic">Strategic</option>
                    <option value="tactical">Tactical</option>
                    <option value="retirement">Retirement</option>
                    <option value="conservative">Conservative</option>
                    <option value="aggressive">Aggressive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Risk Profile
                </label>
                <select
                  value={formData.risk_profile_id || ''}
                  onChange={(e) => setFormData({ ...formData, risk_profile_id: e.target.value ? parseInt(e.target.value) : undefined })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select risk profile (optional)</option>
                  {riskProfiles?.filter(rp => rp.is_active).map((rp) => (
                    <option key={rp.id} value={rp.id}>
                      {rp.name}
                    </option>
                  ))}
                </select>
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
                />
              </div>
            </div>
          )}

          {/* Step 2: Asset Allocation */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-800 flex items-center">
                  <PieChart className="mr-3 text-blue-600" size={20} />
                  Asset Allocation
                </h4>
                <div className={`text-lg font-bold px-4 py-2 rounded-lg ${
                  Math.abs(getTotalAllocation() - 100) < 0.01 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  Total: {getTotalAllocation().toFixed(2)}%
                </div>
              </div>
              
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {assetClasses?.map((assetClass) => {
                  const allocation = formData.asset_allocation.find(
                    item => item.asset_class_id === assetClass.id
                  )?.allocation || 0;
                  
                  return (
                    <div key={assetClass.id} className="flex items-center space-x-3">
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <label className="text-sm text-gray-700">
                            {assetClass.name} ({assetClass.code})
                          </label>
                          <span className="text-sm text-gray-500">
                            {allocation.toFixed(1)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="0.5"
                          value={allocation}
                          onChange={(e) => handleAllocationChange(assetClass.id, parseFloat(e.target.value))}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={allocation}
                        onChange={(e) => handleAllocationChange(assetClass.id, parseFloat(e.target.value) || 0)}
                        className="w-20 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3: Investment Selection */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <h4 className="text-lg font-semibold text-gray-800 mb-4">
                Select Investments for Each Asset Class
              </h4>
              
              {formData.asset_allocation.filter(item => item.allocation > 0).map((allocation) => {
                const assetClass = assetClasses?.find(ac => ac.id === allocation.asset_class_id);
                if (!assetClass) return null;
                
                const selections = getAssetClassSelections(allocation.asset_class_id);
                const totalSelected = getAssetClassTotalSelection(allocation.asset_class_id);
                const isComplete = Math.abs(totalSelected - 100) < 0.01;
                
                return (
                  <div key={allocation.asset_class_id} className="bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        <h5 className="font-medium text-gray-900">{assetClass.name}</h5>
                        <span className="text-sm text-gray-500">
                          Target: {allocation.allocation.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className={`text-sm font-medium ${
                          isComplete ? 'text-green-600' : 'text-orange-600'
                        }`}>
                          {totalSelected.toFixed(1)}% allocated
                        </span>
                        <button
                          onClick={() => {
                            setSelectedAssetClass(allocation.asset_class_id);
                            setShowInvestmentModal(true);
                          }}
                          className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm"
                        >
                          <Plus size={14} className="inline mr-1" />
                          Add Investment
                        </button>
                      </div>
                    </div>
                    
                    {selections.length > 0 ? (
                      <div className="space-y-2">
                        {selections.map((selection, index) => (
                          <div key={index} className="bg-white rounded p-3 flex items-center justify-between">
                            <div>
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
                                className="w-16 px-2 py-1 text-sm border border-gray-300 rounded text-right"
                                min="0"
                                max="100"
                                step="0.5"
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
                  </div>
                );
              })}
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between pt-6 border-t border-gray-200 mt-6">
            <button
              onClick={() => {
                if (currentStep > 1) {
                  setCurrentStep(currentStep - 1);
                } else {
                  onClose();
                }
              }}
              className="flex items-center px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft size={16} className="mr-2" />
              {currentStep > 1 ? 'Previous' : 'Cancel'}
            </button>
            
            <button
              onClick={() => {
                if (currentStep < 3) {
                  // Validate current step
                  if (currentStep === 1 && !formData.name) {
                    alert('Please enter a portfolio name');
                    return;
                  }
                  if (currentStep === 2 && Math.abs(getTotalAllocation() - 100) > 0.01) {
                    alert('Asset allocations must sum to 100%');
                    return;
                  }
                  setCurrentStep(currentStep + 1);
                } else {
                  handleSubmit();
                }
              }}
              disabled={createMutation.isPending}
              className="flex items-center px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 transition-all duration-200"
            >
              {currentStep < 3 ? (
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
                  }}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6">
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
                {filteredInvestments?.map((investment) => (
                  <div
                    key={investment.id}
                    className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer"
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
                      <button
                        onClick={() => {
                          const percentage = prompt('Enter allocation percentage:');
                          if (percentage) {
                            handleAddInvestment(investment, parseFloat(percentage));
                          }
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                      >
                        Select
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModelPortfolioWizard;