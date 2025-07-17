import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, PieChart, Info, Settings, Search, AlertTriangle, CheckCircle, Shuffle } from 'lucide-react';
import { investmentApi } from '../api/investments';
import type { 
  ModelPortfolio, 
  ModelPortfolioCreate, 
  AssetClass,
  AssetAllocationItem,
  PortfolioAllocationDetailsResponse,
  ApprovedInvestment,
  PortfolioInvestmentSelectionCreate,
  ModelPortfolioWithSelections,
  PortfolioInvestmentSelection
} from '../api/investments';
import { apiClient } from '../api/client';
import SimplePortfolioWizard from '../components/SimplePortfolioWizard';
import { useToast } from '../contexts/ToastContext';

interface RiskProfile {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
  asset_allocation?: Record<string, number>;
}

const ModelPortfolios: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<ModelPortfolio | null>(null);
  const [selectedPortfolio, setSelectedPortfolio] = useState<ModelPortfolio | null>(null);
  const [showAllocationDetails, setShowAllocationDetails] = useState(false);
  const [allocationDetails, setAllocationDetails] = useState<PortfolioAllocationDetailsResponse | null>(null);
  const [selectedAssetClass, setSelectedAssetClass] = useState<number | null>(null);
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [portfolioWithSelections, setPortfolioWithSelections] = useState<ModelPortfolioWithSelections | null>(null);
  const [selectedInvestment, setSelectedInvestment] = useState<ApprovedInvestment | null>(null);
  const [allocationInput, setAllocationInput] = useState('');
  const [editingAllocations, setEditingAllocations] = useState<Record<number, string>>({});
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

  // Fetch model portfolios
  const { data: portfolios, isLoading } = useQuery({
    queryKey: ['modelPortfolios'],
    queryFn: async () => {
      const response = await investmentApi.getModelPortfolios();
      return response.data;
    },
  });

  // Fetch asset classes for allocation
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

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: ModelPortfolioCreate) => investmentApi.createModelPortfolio(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      resetForm();
      
      // Navigate to investment builder
      navigate(`/model-portfolios/${response.data.id}/builder`);
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to create portfolio', 'error');
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ModelPortfolioCreate> }) => 
      investmentApi.updateModelPortfolio(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      showToast('Portfolio updated successfully', 'success');
      resetForm();
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to update portfolio', 'error');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => investmentApi.deleteModelPortfolio(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      showToast('Portfolio deleted successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to delete portfolio', 'error');
    },
  });

  // Add investment selection mutation
  const addSelectionMutation = useMutation({
    mutationFn: (data: { portfolioId: number; selection: PortfolioInvestmentSelectionCreate }) => 
      investmentApi.addPortfolioInvestmentSelection(data.portfolioId, data.selection),
    onSuccess: async () => {
      if (editingPortfolio) {
        await handleEdit(editingPortfolio);
      }
      setShowInvestmentModal(false);
      setSearchTerm('');
      setSelectedInvestment(null);
      setAllocationInput('');
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to add investment', 'error');
    },
  });

  // Update investment selection mutation
  const updateSelectionMutation = useMutation({
    mutationFn: ({ portfolioId, selectionId, data }: { portfolioId: number; selectionId: number; data: Partial<PortfolioInvestmentSelectionCreate> }) => 
      investmentApi.updatePortfolioInvestmentSelection(portfolioId, selectionId, data),
    onSuccess: async () => {
      if (editingPortfolio) {
        await handleEdit(editingPortfolio);
      }
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to update selection', 'error');
    },
  });

  // Delete investment selection mutation
  const deleteSelectionMutation = useMutation({
    mutationFn: ({ portfolioId, selectionId }: { portfolioId: number; selectionId: number }) => 
      investmentApi.deletePortfolioInvestmentSelection(portfolioId, selectionId),
    onSuccess: async () => {
      if (editingPortfolio) {
        await handleEdit(editingPortfolio);
      }
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to delete selection', 'error');
    },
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

  // No need for automatic allocation in edit modal - wizard handles new portfolios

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
    setEditingPortfolio(null);
    setIsModalOpen(false);
    setPortfolioWithSelections(null);
    setSelectedAssetClass(null);
    setShowInvestmentModal(false);
    setSearchTerm('');
    setSelectedInvestment(null);
    setAllocationInput('');
    setEditingAllocations({});
  };

  const handleEdit = async (portfolio: ModelPortfolio) => {
    setEditingPortfolio(portfolio);
    setFormData({
      name: portfolio.name,
      code: portfolio.code,
      risk_profile_id: portfolio.risk_profile_id,
      portfolio_type: portfolio.portfolio_type,
      asset_allocation: portfolio.asset_allocation,
      rebalance_frequency: portfolio.rebalance_frequency,
      rebalance_threshold: portfolio.rebalance_threshold,
      expected_return: portfolio.expected_return,
      expected_volatility: portfolio.expected_volatility,
      minimum_investment: portfolio.minimum_investment,
      is_active: portfolio.is_active,
      is_default: portfolio.is_default,
      description: portfolio.description,
      investment_philosophy: portfolio.investment_philosophy,
    });
    
    // Fetch portfolio with selections
    try {
      const response = await investmentApi.getPortfolioWithSelections(portfolio.id);
      setPortfolioWithSelections(response.data);
      
      // Initialize editing allocations with portfolio percentages
      const allocations: Record<number, string> = {};
      response.data.investment_selections?.forEach(sel => {
        const assetClassAllocation = portfolio.asset_allocation.find(
          a => a.asset_class_id === sel.asset_class_id
        )?.allocation || 0;
        const portfolioPercentage = (sel.allocation_percentage / 100) * assetClassAllocation;
        allocations[sel.id!] = portfolioPercentage.toFixed(2);
      });
      setEditingAllocations(allocations);
    } catch (error) {
      console.error('Failed to fetch portfolio selections:', error);
    }
    
    setIsModalOpen(true);
  };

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

  // Helper functions for investment selections
  const getAssetClassSelections = (assetClassId: number) => {
    return portfolioWithSelections?.investment_selections?.filter(
      sel => sel.asset_class_id === assetClassId
    ) || [];
  };

  const getAssetClassTotalSelection = (assetClassId: number) => {
    const selections = getAssetClassSelections(assetClassId);
    const assetClassAllocation = formData.asset_allocation.find(
      a => a.asset_class_id === assetClassId
    )?.allocation || 0;
    
    // Convert asset class percentages to portfolio percentages
    return selections.reduce((sum, sel) => {
      const portfolioPercentage = (sel.allocation_percentage / 100) * assetClassAllocation;
      return sum + portfolioPercentage;
    }, 0);
  };

  const handleAddInvestment = () => {
    if (!selectedInvestment || !selectedAssetClass || !allocationInput || !editingPortfolio) return;
    
    const percentage = parseFloat(allocationInput);
    if (isNaN(percentage) || percentage <= 0) return;

    // Get the asset class allocation to convert portfolio % to asset class %
    const assetClassAllocation = formData.asset_allocation.find(
      a => a.asset_class_id === selectedAssetClass
    )?.allocation || 0;

    // Convert portfolio percentage to asset class percentage
    // e.g., if asset class is 40% and investment is 10% of portfolio, 
    // then it's 25% of the asset class (10/40 * 100)
    const assetClassPercentage = assetClassAllocation > 0 
      ? (percentage / assetClassAllocation) * 100
      : 0;

    addSelectionMutation.mutate({
      portfolioId: editingPortfolio.id,
      selection: {
        approved_investment_id: selectedInvestment.id,
        asset_class_id: selectedAssetClass,
        allocation_percentage: assetClassPercentage,
      }
    });
  };

  const handleUpdateSelection = (selectionId: number, portfolioPercentage: number, assetClassId: number) => {
    if (!editingPortfolio) return;
    
    // Get the asset class allocation to convert portfolio % to asset class %
    const assetClassAllocation = formData.asset_allocation.find(
      a => a.asset_class_id === assetClassId
    )?.allocation || 0;

    // Convert portfolio percentage to asset class percentage
    const assetClassPercentage = assetClassAllocation > 0 
      ? (portfolioPercentage / assetClassAllocation) * 100
      : 0;
    
    updateSelectionMutation.mutate({
      portfolioId: editingPortfolio.id,
      selectionId,
      data: { allocation_percentage: assetClassPercentage },
    });
  };

  const handleDeleteSelection = (selectionId: number) => {
    if (!editingPortfolio) return;
    if (window.confirm('Are you sure you want to remove this investment?')) {
      deleteSelectionMutation.mutate({
        portfolioId: editingPortfolio.id,
        selectionId,
      });
    }
  };

  const handleDistributeEqually = async (assetClassId: number) => {
    if (!editingPortfolio) return;
    
    const selections = getAssetClassSelections(assetClassId);
    if (selections.length < 2) return;
    
    const assetClassAllocation = formData.asset_allocation.find(
      a => a.asset_class_id === assetClassId
    )?.allocation || 0;
    
    // Calculate equal portfolio percentage for each investment
    const equalPortfolioPercentage = assetClassAllocation / selections.length;
    
    // Update all selections with equal percentages
    for (const selection of selections) {
      // Update local state immediately for UI feedback
      setEditingAllocations(prev => ({
        ...prev,
        [selection.id!]: equalPortfolioPercentage.toFixed(2)
      }));
      
      // Convert to asset class percentage for API
      const assetClassPercentage = (equalPortfolioPercentage / assetClassAllocation) * 100;
      
      // Update via API
      await updateSelectionMutation.mutateAsync({
        portfolioId: editingPortfolio.id,
        selectionId: selection.id!,
        data: { allocation_percentage: assetClassPercentage },
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!editingPortfolio) return;

    // For editing, only update metadata, not allocations
    const updateData = {
      name: formData.name,
      code: formData.code,
      risk_profile_id: formData.risk_profile_id,
      portfolio_type: formData.portfolio_type,
      rebalance_frequency: formData.rebalance_frequency,
      rebalance_threshold: formData.rebalance_threshold,
      expected_return: formData.expected_return,
      expected_volatility: formData.expected_volatility,
      minimum_investment: formData.minimum_investment,
      is_active: formData.is_active,
      is_default: formData.is_default,
      description: formData.description,
      investment_philosophy: formData.investment_philosophy,
    };

    updateMutation.mutate({ id: editingPortfolio.id, data: updateData });
  };

  const handleDelete = (id: number) => {
    if (window.confirm('Are you sure you want to delete this portfolio?')) {
      deleteMutation.mutate(id);
    }
  };

  const viewAllocationDetails = async (portfolio: ModelPortfolio) => {
    try {
      const response = await investmentApi.getPortfolioAllocationDetails(portfolio.id);
      setAllocationDetails(response.data);
      setSelectedPortfolio(portfolio);
      setShowAllocationDetails(true);
    } catch (error) {
      alert('Failed to load allocation details');
    }
  };

  const portfolioTypes = [
    { value: 'strategic', label: 'Strategic' },
    { value: 'tactical', label: 'Tactical' },
    { value: 'retirement', label: 'Retirement' },
    { value: 'conservative', label: 'Conservative' },
    { value: 'aggressive', label: 'Aggressive' },
  ];

  const rebalanceFrequencies = [
    { value: 'monthly', label: 'Monthly' },
    { value: 'quarterly', label: 'Quarterly' },
    { value: 'semi-annually', label: 'Semi-Annually' },
    { value: 'annually', label: 'Annually' },
    { value: 'threshold', label: 'Threshold-Based' },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Header */}
          <div className="text-center">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-4">
              Model Portfolios
            </h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Create and manage investment portfolios with target asset allocations
            </p>
          </div>

          {/* Action Button */}
          <div className="text-center">
            <button
              onClick={() => setIsWizardOpen(true)}
              className="inline-flex items-center px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 transform hover:scale-105"
            >
              <Plus className="mr-3" size={20} />
              Create Portfolio
            </button>
          </div>

          {/* Portfolios Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {portfolios?.map((portfolio) => (
              <div key={portfolio.id} className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:scale-105 border border-white/20 overflow-hidden">
                {/* Card Header */}
                <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="text-xl font-bold text-white mb-2">{portfolio.name}</h3>
                      {portfolio.code && (
                        <p className="text-blue-100 text-sm">{portfolio.code}</p>
                      )}
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => navigate(`/model-portfolios/${portfolio.id}/builder`)}
                        className="p-2 text-white hover:bg-white/20 rounded-lg transition-colors"
                        title="Build Portfolio"
                      >
                        <Settings size={18} />
                      </button>
                      <button
                        onClick={() => viewAllocationDetails(portfolio)}
                        className="p-2 text-white hover:bg-white/20 rounded-lg transition-colors"
                        title="View Details"
                      >
                        <PieChart size={18} />
                      </button>
                      <button
                        onClick={() => handleEdit(portfolio)}
                        className="p-2 text-white hover:bg-white/20 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        onClick={() => handleDelete(portfolio.id)}
                        className="p-2 text-white hover:bg-white/20 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-6">
                  <div className="space-y-4">
                    {/* Risk Profile */}
                    {portfolio.risk_profile_id && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-700">Risk Profile</span>
                        <span className="text-sm font-semibold text-blue-600">
                          {riskProfiles?.find(rp => rp.id === portfolio.risk_profile_id)?.name || 'N/A'}
                        </span>
                      </div>
                    )}
                    
                    {/* Portfolio Type */}
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-700">Type</span>
                      <span className="text-sm font-semibold text-purple-600">
                        {portfolioTypes.find(t => t.value === portfolio.portfolio_type)?.label || portfolio.portfolio_type}
                      </span>
                    </div>

                    {/* Asset Allocation */}
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-700">Asset Classes</span>
                      <span className="text-sm font-semibold text-gray-900">
                        {portfolio.asset_allocation.length} classes
                      </span>
                    </div>

                    {/* Expected Return */}
                    {portfolio.expected_return && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-700">Expected Return</span>
                        <span className="text-lg font-bold text-green-600">
                          {portfolio.expected_return.toFixed(2)}%
                        </span>
                      </div>
                    )}

                    {/* Rebalancing */}
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-700">Rebalancing</span>
                      <span className="text-sm font-semibold text-orange-600">
                        {rebalanceFrequencies.find(f => f.value === portfolio.rebalance_frequency)?.label || 'N/A'}
                      </span>
                    </div>

                    {/* Minimum Investment */}
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-700">Min Investment</span>
                      <span className="text-sm font-semibold text-gray-900">
                        ${portfolio.minimum_investment?.toLocaleString() || '0'}
                      </span>
                    </div>

                    {/* Status Badges */}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <span
                        className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full ${
                          portfolio.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {portfolio.is_active ? 'Active' : 'Inactive'}
                      </span>
                      {portfolio.is_default && (
                        <span className="inline-flex px-3 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                          Default
                        </span>
                      )}
                    </div>

                    {/* Description */}
                    {portfolio.description && (
                      <div className="pt-4 border-t border-gray-200">
                        <p className="text-xs text-gray-600 line-clamp-2">{portfolio.description}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

        {/* Modal - Only for editing existing portfolios */}
        {isModalOpen && editingPortfolio && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
                <h3 className="text-2xl font-bold text-white">
                  Edit Portfolio
                </h3>
                <p className="text-blue-100 mt-1">
                  Create strategic asset allocation models for client portfolios
                </p>
              </div>
              <div className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Information */}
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
                    maxLength={20}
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

                  {/* Investment Management */}
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                      <PieChart className="mr-3 text-blue-600" size={20} />
                      Investment Selections
                    </h4>
                
                    <div className="space-y-4">
                      {formData.asset_allocation.filter(item => item.allocation > 0).map((allocation) => {
                        const assetClass = assetClasses?.find(ac => ac.id === allocation.asset_class_id);
                        if (!assetClass) return null;
                        
                        const selections = getAssetClassSelections(allocation.asset_class_id);
                        const totalSelected = getAssetClassTotalSelection(allocation.asset_class_id);
                        const isComplete = Math.abs(totalSelected - allocation.allocation) < 0.01;
                        const isOverAllocated = totalSelected > allocation.allocation;
                        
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
                                  Target: {allocation.allocation.toFixed(1)}%
                                </span>
                              </div>
                              <div className="flex items-center space-x-3">
                                <span className={`text-sm font-medium ${
                                  isComplete ? 'text-green-600' : 
                                  isOverAllocated ? 'text-red-600' : 'text-orange-600'
                                }`}>
                                  {totalSelected.toFixed(1)}% / {allocation.allocation.toFixed(1)}%
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAssetClass(allocation.asset_class_id);
                                    setShowInvestmentModal(true);
                                  }}
                                  disabled={isComplete || isOverAllocated}
                                  className={`px-3 py-1 rounded-md transition-colors text-sm ${
                                    isComplete || isOverAllocated
                                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                      : 'bg-blue-600 text-white hover:bg-blue-700'
                                  }`}
                                >
                                  <Plus size={14} className="inline mr-1" />
                                  Add Investment
                                </button>
                                {selections.length >= 2 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDistributeEqually(allocation.asset_class_id)}
                                    className="px-3 py-1 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors text-sm"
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
                                {selections.map((selection) => (
                                  <div key={selection.id} className="bg-white rounded p-3 flex items-center justify-between">
                                    <div className="flex-1">
                                      <div className="font-medium text-sm">{selection.approved_investment?.product_name}</div>
                                      <div className="text-xs text-gray-500">
                                        {selection.approved_investment?.provider}
                                        {selection.approved_investment?.product_code && 
                                          ` • ${selection.approved_investment.product_code}`}
                                      </div>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                      <input
                                        type="number"
                                        value={editingAllocations[selection.id!] || '0'}
                                        onChange={(e) => {
                                          setEditingAllocations(prev => ({
                                            ...prev,
                                            [selection.id!]: e.target.value
                                          }));
                                        }}
                                        onBlur={(e) => {
                                          const value = parseFloat(e.target.value) || 0;
                                          handleUpdateSelection(selection.id!, value, allocation.asset_class_id);
                                        }}
                                        className="w-20 px-2 py-1 text-sm border border-gray-300 rounded text-right"
                                        min="0"
                                        max={allocation.allocation}
                                        step="0.1"
                                      />
                                      <span className="text-sm text-gray-500">%</span>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSelection(selection.id!)}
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
                            
                            {/* Status Message */}
                            {selections.length > 0 && (
                              <div className={`mt-3 p-2 rounded-lg flex items-start text-xs ${
                                isComplete ? 'bg-green-50 text-green-800' : 
                                isOverAllocated ? 'bg-red-50 text-red-800' : 
                                'bg-yellow-50 text-yellow-800'
                              }`}>
                                {isComplete ? (
                                  <>
                                    <CheckCircle size={14} className="mr-1 mt-0.5 flex-shrink-0" />
                                    <span>Asset class allocation is complete ({allocation.allocation.toFixed(1)}% of portfolio)</span>
                                  </>
                                ) : isOverAllocated ? (
                                  <>
                                    <AlertTriangle size={14} className="mr-1 mt-0.5 flex-shrink-0" />
                                    <span>
                                      Over-allocated by {(totalSelected - allocation.allocation).toFixed(1)}% of portfolio. 
                                      Please reduce allocations to total {allocation.allocation.toFixed(1)}%.
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle size={14} className="mr-1 mt-0.5 flex-shrink-0" />
                                    <span>
                                      {(allocation.allocation - totalSelected).toFixed(1)}% of portfolio remaining to allocate
                                    </span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      
                      {formData.asset_allocation.filter(item => item.allocation > 0).length === 0 && (
                        <div className="text-center py-8 text-gray-500">
                          <Info size={48} className="mx-auto mb-3 opacity-50" />
                          <p>This portfolio has no asset allocations defined.</p>
                          <p className="text-sm mt-1">Navigate to the portfolio builder to manage allocations.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rebalancing */}
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                      ⚖️ Rebalancing Settings
                    </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Rebalance Frequency
                    </label>
                    <select
                      value={formData.rebalance_frequency || ''}
                      onChange={(e) => setFormData({ ...formData, rebalance_frequency: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {rebalanceFrequencies.map((freq) => (
                        <option key={freq.value} value={freq.value}>
                          {freq.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Rebalance Threshold %
                    </label>
                    <input
                      type="number"
                      value={formData.rebalance_threshold}
                      onChange={(e) => setFormData({ ...formData, rebalance_threshold: parseFloat(e.target.value) || 5 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      min="0"
                      max="100"
                      step="0.5"
                    />
                  </div>
                </div>
              </div>

              {/* Expected Metrics */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Expected Return %
                  </label>
                  <input
                    type="number"
                    value={formData.expected_return || ''}
                    onChange={(e) => setFormData({ ...formData, expected_return: e.target.value ? parseFloat(e.target.value) : undefined })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Expected Volatility %
                  </label>
                  <input
                    type="number"
                    value={formData.expected_volatility || ''}
                    onChange={(e) => setFormData({ ...formData, expected_volatility: e.target.value ? parseFloat(e.target.value) : undefined })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Minimum Investment
                  </label>
                  <input
                    type="number"
                    value={formData.minimum_investment}
                    onChange={(e) => setFormData({ ...formData, minimum_investment: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>

              {/* Status */}
              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">Active</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.is_default || false}
                    onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">Default Portfolio</span>
                </label>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={2}
                />
              </div>

              {/* Investment Philosophy */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Investment Philosophy
                </label>
                <textarea
                  value={formData.investment_philosophy || ''}
                  onChange={(e) => setFormData({ ...formData, investment_philosophy: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                />
              </div>

                  {/* Form Actions */}
                  <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={createMutation.isPending || updateMutation.isPending}
                      className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 transition-all duration-200 font-medium shadow-lg"
                    >
                      {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Allocation Details Modal */}
        {showAllocationDetails && allocationDetails && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-2xl font-bold text-white">
                      {allocationDetails.portfolio.name}
                    </h3>
                    <p className="text-blue-100 mt-1">Allocation Details & Breakdown</p>
                  </div>
                  <button
                    onClick={() => {
                      setShowAllocationDetails(false);
                      setAllocationDetails(null);
                    }}
                    className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div className="p-6">

                {/* Summary */}
                <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-6 rounded-xl mb-6 border border-blue-200">
                  <div className="grid grid-cols-3 gap-6 text-center">
                    <div className="bg-white p-4 rounded-lg shadow-sm">
                      <p className="text-sm font-medium text-gray-600 mb-2">Total Defensive</p>
                      <p className="text-2xl font-bold text-blue-600">
                        {allocationDetails.summary.total_defensive.toFixed(2)}%
                      </p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow-sm">
                      <p className="text-sm font-medium text-gray-600 mb-2">Total Growth</p>
                      <p className="text-2xl font-bold text-green-600">
                        {allocationDetails.summary.total_growth.toFixed(2)}%
                      </p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow-sm">
                      <p className="text-sm font-medium text-gray-600 mb-2">Total Allocation</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {allocationDetails.summary.total_allocation.toFixed(2)}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Detailed Allocations */}
                <div className="space-y-4">
                  <h4 className="text-lg font-semibold text-gray-800 mb-4">Asset Class Breakdown</h4>
                  {allocationDetails.allocations.map((item, index) => (
                    <div key={index} className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-center mb-3">
                        <div className="flex items-center">
                          {item.asset_class.color_code && (
                            <div 
                              className="w-4 h-4 rounded-full mr-3 border-2 border-white shadow-sm"
                              style={{ backgroundColor: item.asset_class.color_code }}
                            />
                          )}
                          <div>
                            <span className="font-semibold text-gray-900">{item.asset_class.name}</span>
                            <span className="text-sm text-gray-500 ml-2">({item.asset_class.code})</span>
                          </div>
                        </div>
                        <span className="text-xl font-bold text-gray-900">{item.allocation.toFixed(2)}%</span>
                      </div>
                      
                      {/* Allocation Bar */}
                      <div className="mb-3">
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full transition-all duration-300"
                            style={{ 
                              width: `${item.allocation}%`,
                              background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${(item.defensive_allocation / item.allocation) * 100}%, #10b981 ${(item.defensive_allocation / item.allocation) * 100}%, #10b981 100%)`
                            }}
                          />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div className="text-center">
                          <span className="text-gray-600 block">Defensive</span>
                          <span className="text-blue-600 font-semibold">{item.defensive_allocation.toFixed(2)}%</span>
                        </div>
                        <div className="text-center">
                          <span className="text-gray-600 block">Growth</span>
                          <span className="text-green-600 font-semibold">{item.growth_allocation.toFixed(2)}%</span>
                        </div>
                        <div className="text-center">
                          <span className="text-gray-600 block">Expected Return</span>
                          <span className="text-purple-600 font-semibold">{item.asset_class.expected_return.toFixed(2)}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Investment Selection Modal */}
        {showInvestmentModal && selectedAssetClass && editingPortfolio && (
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
                          placeholder="Search investments by name, provider, or code..."
                          className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    {/* Investment List */}
                    <div className="max-h-96 overflow-y-auto space-y-2">
                      {approvedInvestments?.filter(inv => 
                        inv.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        inv.provider.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        inv.product_code?.toLowerCase().includes(searchTerm.toLowerCase())
                      ).map((investment) => {
                        const isAlreadySelected = portfolioWithSelections?.investment_selections?.some(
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
                          max="100"
                          step="0.1"
                          autoFocus
                        />
                        <span className="text-gray-500">%</span>
                      </div>
                      
                      {(() => {
                        const currentTotal = getAssetClassTotalSelection(selectedAssetClass);
                        const assetClassAllocation = formData.asset_allocation.find(
                          a => a.asset_class_id === selectedAssetClass
                        )?.allocation || 0;
                        const remaining = assetClassAllocation - currentTotal;
                        const inputValue = parseFloat(allocationInput) || 0;
                        
                        return (
                          <>
                            <p className="text-sm text-gray-600 mt-2">
                              Maximum available: {remaining.toFixed(1)}% of portfolio
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              (Asset class target: {assetClassAllocation.toFixed(1)}%)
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
                          const currentTotal = getAssetClassTotalSelection(selectedAssetClass);
                          const assetClassAllocation = formData.asset_allocation.find(
                            a => a.asset_class_id === selectedAssetClass
                          )?.allocation || 0;
                          const remaining = assetClassAllocation - currentTotal;
                          return parseFloat(allocationInput) > remaining;
                        })()}
                        className={`px-6 py-2 rounded-lg transition-colors ${
                          !allocationInput || parseFloat(allocationInput) <= 0 || (() => {
                            const currentTotal = getAssetClassTotalSelection(selectedAssetClass);
                            const assetClassAllocation = formData.asset_allocation.find(
                              a => a.asset_class_id === selectedAssetClass
                            )?.allocation || 0;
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
        
        {/* New Portfolio Wizard */}
        <SimplePortfolioWizard 
          isOpen={isWizardOpen} 
          onClose={() => setIsWizardOpen(false)} 
        />
        </div>
      </div>
    </div>
  );
};

export default ModelPortfolios;