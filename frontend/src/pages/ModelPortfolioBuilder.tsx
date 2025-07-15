import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Search, Plus, Trash2, Info, AlertTriangle, CheckCircle } from 'lucide-react';
import { investmentApi } from '../api/investments';
import { apiClient } from '../api/client';
import type { 
  ModelPortfolioWithSelections, 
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

const ModelPortfolioBuilder: React.FC = () => {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedAssetClass, setSelectedAssetClass] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);

  // Fetch portfolio with selections
  const { data: portfolio, isLoading: portfolioLoading } = useQuery({
    queryKey: ['portfolioWithSelections', portfolioId],
    queryFn: async () => {
      const response = await investmentApi.getPortfolioWithSelections(Number(portfolioId));
      return response.data;
    },
    enabled: !!portfolioId,
  });

  // Fetch risk profile if portfolio has one
  const { data: riskProfile } = useQuery({
    queryKey: ['riskProfile', portfolio?.risk_profile_id],
    queryFn: async () => {
      if (!portfolio?.risk_profile_id) return null;
      const response = await apiClient.get<RiskProfile>(`/risk/profiles/${portfolio.risk_profile_id}`);
      return response.data;
    },
    enabled: !!portfolio?.risk_profile_id,
  });

  // Fetch asset classes
  const { data: assetClasses } = useQuery({
    queryKey: ['assetClasses'],
    queryFn: async () => {
      const response = await investmentApi.getAssetClasses({ is_active: true });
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
  });

  // Add investment selection mutation
  const addSelectionMutation = useMutation({
    mutationFn: (data: PortfolioInvestmentSelectionCreate) => 
      investmentApi.addPortfolioInvestmentSelection(Number(portfolioId), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolioWithSelections', portfolioId] });
      setShowInvestmentModal(false);
      setSearchTerm('');
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to add investment');
    },
  });

  // Update investment selection mutation
  const updateSelectionMutation = useMutation({
    mutationFn: ({ selectionId, data }: { selectionId: number; data: Partial<PortfolioInvestmentSelectionCreate> }) => 
      investmentApi.updatePortfolioInvestmentSelection(Number(portfolioId), selectionId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolioWithSelections', portfolioId] });
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to update selection');
    },
  });

  // Delete investment selection mutation
  const deleteSelectionMutation = useMutation({
    mutationFn: (selectionId: number) => 
      investmentApi.deletePortfolioInvestmentSelection(Number(portfolioId), selectionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolioWithSelections', portfolioId] });
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to delete selection');
    },
  });

  // Get allocations by asset class
  const getAssetClassData = (assetClassId: number) => {
    const assetClass = assetClasses?.find(ac => ac.id === assetClassId);
    const portfolioAllocation = portfolio?.asset_allocation?.find(
      item => item.asset_class_id === assetClassId
    );
    const riskProfileAllocation = riskProfile?.asset_allocation?.[assetClassId.toString()];
    const selections = portfolio?.investment_selections?.filter(
      sel => sel.asset_class_id === assetClassId
    ) || [];
    
    const totalSelectionPercentage = selections.reduce((sum, sel) => sum + sel.allocation_percentage, 0);
    
    return {
      assetClass,
      targetAllocation: riskProfileAllocation || portfolioAllocation?.allocation || 0,
      currentAllocation: (totalSelectionPercentage * (portfolioAllocation?.allocation || 0)) / 100,
      selections,
      totalSelectionPercentage,
    };
  };

  const handleAddInvestment = (investment: ApprovedInvestment, percentage: number) => {
    if (!selectedAssetClass) return;
    
    addSelectionMutation.mutate({
      approved_investment_id: investment.id,
      asset_class_id: selectedAssetClass,
      allocation_percentage: percentage,
    });
  };

  const handleUpdateSelection = (selectionId: number, percentage: number) => {
    updateSelectionMutation.mutate({
      selectionId,
      data: { allocation_percentage: percentage },
    });
  };

  const handleDeleteSelection = (selectionId: number) => {
    if (window.confirm('Are you sure you want to remove this investment?')) {
      deleteSelectionMutation.mutate(selectionId);
    }
  };

  const filteredInvestments = approvedInvestments?.filter(inv => 
    inv.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.provider.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.product_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (portfolioLoading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Portfolio...</p>
        </div>
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 p-8">
        <div className="text-center">
          <p className="text-red-600">Portfolio not found</p>
          <button
            onClick={() => navigate('/model-portfolios')}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Back to Portfolios
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Header */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => navigate('/model-portfolios')}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">{portfolio.name}</h1>
                  <p className="text-gray-600 mt-1">
                    {portfolio.code && `Code: ${portfolio.code} • `}
                    {riskProfile ? `Risk Profile: ${riskProfile.name}` : 'No risk profile assigned'}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => navigate(`/model-portfolios`)}
                  className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-200 flex items-center"
                >
                  <Save className="mr-2" size={18} />
                  Save & Close
                </button>
              </div>
            </div>
          </div>

          {/* Asset Class Allocations */}
          <div className="space-y-6">
            {portfolio.asset_allocation.map((allocation) => {
              const data = getAssetClassData(allocation.asset_class_id);
              if (!data.assetClass) return null;

              const isComplete = Math.abs(data.totalSelectionPercentage - 100) < 0.01;
              const isOverAllocated = data.totalSelectionPercentage > 100;

              return (
                <div key={allocation.asset_class_id} className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6">
                  {/* Asset Class Header */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {data.assetClass.color_code && (
                          <div 
                            className="w-5 h-5 rounded-full"
                            style={{ backgroundColor: data.assetClass.color_code }}
                          />
                        )}
                        <h3 className="text-xl font-semibold text-gray-900">
                          {data.assetClass.name}
                        </h3>
                        <span className="text-sm text-gray-500">({data.assetClass.code})</span>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <div className="text-sm text-gray-600">Target Allocation</div>
                          <div className="text-lg font-bold text-purple-600">
                            {data.targetAllocation.toFixed(1)}%
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-gray-600">Current Selection</div>
                          <div className={`text-lg font-bold ${
                            isComplete ? 'text-green-600' : isOverAllocated ? 'text-red-600' : 'text-orange-600'
                          }`}>
                            {data.totalSelectionPercentage.toFixed(1)}%
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedAssetClass(allocation.asset_class_id);
                            setShowInvestmentModal(true);
                          }}
                          className="ml-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center"
                        >
                          <Plus className="mr-1" size={16} />
                          Add Investment
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-3">
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full transition-all duration-300 ${
                            isComplete ? 'bg-green-500' : isOverAllocated ? 'bg-red-500' : 'bg-orange-500'
                          }`}
                          style={{ width: `${Math.min(data.totalSelectionPercentage, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Investment Selections */}
                  {data.selections.length > 0 ? (
                    <div className="space-y-3">
                      {data.selections.map((selection) => (
                        <div key={selection.id} className="bg-gray-50 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="font-medium text-gray-900">
                                {selection.approved_investment?.product_name}
                              </div>
                              <div className="text-sm text-gray-600 mt-1">
                                {selection.approved_investment?.provider}
                                {selection.approved_investment?.product_code && 
                                  ` • ${selection.approved_investment.product_code}`}
                              </div>
                            </div>
                            <div className="flex items-center space-x-3">
                              <input
                                type="number"
                                value={selection.allocation_percentage}
                                onChange={(e) => handleUpdateSelection(selection.id!, parseFloat(e.target.value) || 0)}
                                className="w-20 px-2 py-1 border border-gray-300 rounded-md text-sm text-right"
                                min="0"
                                max="100"
                                step="0.5"
                              />
                              <span className="text-sm text-gray-500">%</span>
                              <button
                                onClick={() => handleDeleteSelection(selection.id!)}
                                className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <Info size={48} className="mx-auto mb-3 opacity-50" />
                      <p>No investments selected for this asset class</p>
                      <p className="text-sm mt-1">Click "Add Investment" to select investments</p>
                    </div>
                  )}

                  {/* Status Message */}
                  {data.selections.length > 0 && (
                    <div className={`mt-4 p-3 rounded-lg flex items-start ${
                      isComplete ? 'bg-green-50 text-green-800' : 
                      isOverAllocated ? 'bg-red-50 text-red-800' : 
                      'bg-yellow-50 text-yellow-800'
                    }`}>
                      {isComplete ? (
                        <>
                          <CheckCircle size={18} className="mr-2 mt-0.5" />
                          <span className="text-sm">Asset class allocation is complete (100%)</span>
                        </>
                      ) : isOverAllocated ? (
                        <>
                          <AlertTriangle size={18} className="mr-2 mt-0.5" />
                          <span className="text-sm">
                            Over-allocated by {(data.totalSelectionPercentage - 100).toFixed(1)}%. 
                            Please reduce allocations to total 100%.
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={18} className="mr-2 mt-0.5" />
                          <span className="text-sm">
                            {(100 - data.totalSelectionPercentage).toFixed(1)}% remaining to allocate
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Add Investment Modal */}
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
                    placeholder="Search investments by name, provider, or code..."
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Investment List */}
              <div className="max-h-96 overflow-y-auto space-y-2">
                {filteredInvestments?.map((investment) => {
                  const assetClassData = getAssetClassData(selectedAssetClass);
                  const remainingAllocation = 100 - assetClassData.totalSelectionPercentage;
                  const isAlreadySelected = portfolio?.investment_selections?.some(
                    sel => sel.approved_investment_id === investment.id
                  );

                  return (
                    <div
                      key={investment.id}
                      className={`border rounded-lg p-4 ${
                        isAlreadySelected ? 'bg-gray-100 opacity-60' : 'hover:bg-gray-50 cursor-pointer'
                      }`}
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
                        {isAlreadySelected ? (
                          <span className="text-sm text-gray-500">Already selected</span>
                        ) : (
                          <button
                            onClick={() => {
                              const percentage = prompt(
                                `Enter allocation percentage (max ${remainingAllocation.toFixed(1)}%):`,
                                Math.min(remainingAllocation, 100).toFixed(1)
                              );
                              if (percentage) {
                                handleAddInvestment(investment, parseFloat(percentage));
                              }
                            }}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                          >
                            Select
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModelPortfolioBuilder;