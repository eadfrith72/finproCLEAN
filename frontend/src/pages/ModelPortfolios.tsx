import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, PieChart, Info, Settings } from 'lucide-react';
import { investmentApi } from '../api/investments';
import type { 
  ModelPortfolio, 
  ModelPortfolioCreate, 
  AssetClass,
  AssetAllocationItem,
  PortfolioAllocationDetailsResponse 
} from '../api/investments';
import { apiClient } from '../api/client';
import SimplePortfolioWizard from '../components/SimplePortfolioWizard';

interface RiskProfile {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
}

const ModelPortfolios: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<ModelPortfolio | null>(null);
  const [selectedPortfolio, setSelectedPortfolio] = useState<ModelPortfolio | null>(null);
  const [showAllocationDetails, setShowAllocationDetails] = useState(false);
  const [allocationDetails, setAllocationDetails] = useState<PortfolioAllocationDetailsResponse | null>(null);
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

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: ModelPortfolioCreate) => investmentApi.createModelPortfolio(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      resetForm();
      
      // Check if allocation has non-zero allocations
      const hasAllocations = response.data.asset_allocation?.some(item => item.allocation > 0);
      
      if (hasAllocations) {
        // Ask user if they want to add investments
        if (window.confirm('Portfolio created successfully! Would you like to add specific investments now?')) {
          navigate(`/model-portfolios/${response.data.id}/builder`);
        }
      } else {
        alert('Portfolio created successfully');
      }
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to create portfolio');
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ModelPortfolioCreate> }) => 
      investmentApi.updateModelPortfolio(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      alert('Portfolio updated successfully');
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to update portfolio');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => investmentApi.deleteModelPortfolio(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelPortfolios'] });
      alert('Portfolio deleted successfully');
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to delete portfolio');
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
  };

  const handleEdit = (portfolio: ModelPortfolio) => {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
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

    if (editingPortfolio) {
      updateMutation.mutate({ id: editingPortfolio.id, data: filteredData });
    } else {
      createMutation.mutate(filteredData);
    }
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

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
                <h3 className="text-2xl font-bold text-white">
                  {editingPortfolio ? 'Edit Portfolio' : 'Add Portfolio'}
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

                  {/* Asset Allocation */}
                  <div className="border-t pt-6">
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
                      {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Portfolio'}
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