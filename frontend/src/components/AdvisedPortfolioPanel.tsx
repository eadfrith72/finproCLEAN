import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PieChart, Plus, Search, Calculator, ArrowRight, DollarSign, RotateCcw, Sparkles } from 'lucide-react';
import { clientPortfoliosApi } from '../api/clientPortfolios';
import type { ClientPortfolio, ClientInvestmentHolding } from '../api/clientPortfolios';
import { investmentApi } from '../api/investments';
import type { ApprovedInvestment, ModelPortfolio, AssetClass } from '../api/investments';
import { useToast } from '../contexts/ToastContext';

interface AdvisedPortfolioPanelProps {
  portfolio: ClientPortfolio;
  currentPortfolio: ClientPortfolio | null;
  clientId: number;
  onUpdate: () => void;
}

const AdvisedPortfolioPanel: React.FC<AdvisedPortfolioPanelProps> = ({ 
  portfolio, 
  currentPortfolio, 
  clientId, 
  onUpdate 
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [showModelModal, setShowModelModal] = useState(false);
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [selectedModelPortfolio, setSelectedModelPortfolio] = useState<ModelPortfolio | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAssetClass, setSelectedAssetClass] = useState<AssetClass | null>(null);
  const [selectedInvestment, setSelectedInvestment] = useState<ApprovedInvestment | null>(null);
  const [allocationAmount, setAllocationAmount] = useState('');

  // Fetch available cash from current portfolio
  const { data: currentPortfolioCalcs } = useQuery({
    queryKey: ['portfolioCalculations', clientId, currentPortfolio?.id],
    queryFn: () => currentPortfolio ? clientPortfoliosApi.getPortfolioCalculations(clientId, currentPortfolio.id).then(res => res.data) : null,
    enabled: !!currentPortfolio,
  });

  // Fetch model portfolios
  const { data: modelPortfolios } = useQuery({
    queryKey: ['modelPortfolios'],
    queryFn: () => investmentApi.getModelPortfolios({ is_active: true }).then(res => res.data),
  });

  // Fetch asset classes
  const { data: assetClasses } = useQuery({
    queryKey: ['assetClasses'],
    queryFn: () => investmentApi.getAssetClasses({ is_active: true }).then(res => res.data),
  });

  // Fetch approved investments
  const { data: approvedInvestments } = useQuery({
    queryKey: ['approvedInvestments'],
    queryFn: () => investmentApi.getApprovedInvestments({ is_active: true }).then(res => res.data),
  });

  // Fetch portfolio calculations
  const { data: portfolioCalcs } = useQuery({
    queryKey: ['portfolioCalculations', clientId, portfolio.id],
    queryFn: () => clientPortfoliosApi.getPortfolioCalculations(clientId, portfolio.id).then(res => res.data),
  });

  // Preview model portfolio allocation
  const previewAllocationMutation = useMutation({
    mutationFn: (modelPortfolioId: number) =>
      clientPortfoliosApi.previewModelAllocation(clientId, portfolio.id, modelPortfolioId),
    onSuccess: (data) => {
      setPreviewData(data.data);
      setShowPreviewModal(true);
      setShowModelModal(false);
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to preview allocation', 'error');
    },
  });

  // Import model portfolio mutation
  const importModelMutation = useMutation({
    mutationFn: (modelPortfolioId: number) =>
      clientPortfoliosApi.importModelPortfolio(clientId, portfolio.id, modelPortfolioId, true),
    onSuccess: () => {
      onUpdate();
      queryClient.invalidateQueries({ queryKey: ['portfolioCalculations', clientId, portfolio.id] });
      setShowModelModal(false);
      setShowPreviewModal(false);
      setPreviewData(null);
      setSelectedModelPortfolio(null);
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to import model portfolio', 'error');
    },
  });

  // Add investment holding mutation
  const addHoldingMutation = useMutation({
    mutationFn: (data: Partial<ClientInvestmentHolding>) =>
      clientPortfoliosApi.addPortfolioHolding(clientId, portfolio.id, data),
    onSuccess: () => {
      onUpdate();
      queryClient.invalidateQueries({ queryKey: ['portfolioCalculations', clientId, portfolio.id] });
      setShowInvestmentModal(false);
      setSelectedAssetClass(null);
      setSelectedInvestment(null);
      setAllocationAmount('');
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to add investment', 'error');
    },
  });

  // Update holding mutation  
  const updateHoldingMutation = useMutation({
    mutationFn: ({ holdingId, data }: { holdingId: number; data: Partial<ClientInvestmentHolding> }) =>
      clientPortfoliosApi.updatePortfolioHolding(clientId, portfolio.id, holdingId, data),
    onSuccess: () => {
      onUpdate();
      queryClient.invalidateQueries({ queryKey: ['portfolioCalculations', clientId, portfolio.id] });
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to update holding', 'error');
    },
  });

  // Update portfolio available cash
  const updatePortfolioMutation = useMutation({
    mutationFn: (data: Partial<ClientPortfolio>) =>
      clientPortfoliosApi.updateClientPortfolio(clientId, portfolio.id, data),
    onSuccess: () => {
      onUpdate();
      queryClient.invalidateQueries({ queryKey: ['portfolioCalculations', clientId, portfolio.id] });
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to update portfolio', 'error');
    },
  });

  const handlePreviewModel = (model: ModelPortfolio) => {
    setSelectedModelPortfolio(model);
    previewAllocationMutation.mutate(model.id);
  };

  const handleConfirmImport = () => {
    if (selectedModelPortfolio) {
      importModelMutation.mutate(selectedModelPortfolio.id);
    }
  };

  const handleSetAvailableCash = () => {
    const availableCash = currentPortfolioCalcs?.cash_available || 0;
    if (availableCash > 0) {
      updatePortfolioMutation.mutate({ available_cash: availableCash });
    } else {
      showToast('No cash available from current portfolio', 'warning');
    }
  };

  const handleAddInvestment = () => {
    if (!selectedInvestment || !allocationAmount) return;
    
    const amount = parseFloat(allocationAmount);
    if (isNaN(amount) || amount <= 0) return;

    addHoldingMutation.mutate({
      approved_investment_id: selectedInvestment.id,
      current_value: amount,
      target_value: amount,
      hold_outside_advised: false,
    });
  };

  const handleUpdateHoldingValue = (holding: ClientInvestmentHolding, newValue: number) => {
    updateHoldingMutation.mutate({
      holdingId: holding.id!,
      data: { current_value: newValue, target_value: newValue }
    });
  };

  const handleDistributeEqually = (assetClassId: number) => {
    const assetClassHoldings = portfolio.investment_holdings?.filter(
      h => h.approved_investment?.asset_class_id === assetClassId
    ) || [];
    
    if (assetClassHoldings.length < 2) return;

    const totalAssetClassValue = assetClassHoldings.reduce((sum, h) => sum + h.current_value, 0);
    const equalValue = totalAssetClassValue / assetClassHoldings.length;

    assetClassHoldings.forEach(holding => {
      updateHoldingMutation.mutate({
        holdingId: holding.id!,
        data: { current_value: equalValue, target_value: equalValue }
      });
    });
  };

  const handleAutoAllocate = () => {
    if (!portfolio.model_portfolio?.asset_allocation || !portfolio.investment_holdings) {
      showToast('No model portfolio selected', 'warning');
      return;
    }

    const totalToAllocate = availableCash;
    
    // Group holdings by asset class
    const holdingsByAssetClass: { [key: number]: ClientInvestmentHolding[] } = {};
    portfolio.investment_holdings.forEach(holding => {
      const assetClassId = holding.approved_investment?.asset_class_id;
      if (assetClassId) {
        if (!holdingsByAssetClass[assetClassId]) {
          holdingsByAssetClass[assetClassId] = [];
        }
        holdingsByAssetClass[assetClassId].push(holding);
      }
    });

    // Allocate to each asset class based on model portfolio percentages
    Object.entries(holdingsByAssetClass).forEach(([assetClassIdStr, holdings]) => {
      const assetClassId = parseInt(assetClassIdStr);
      const targetPercentage = getModelPortfolioTarget(assetClassId);
      
      if (targetPercentage && holdings.length > 0) {
        const assetClassTotal = (targetPercentage / 100) * totalToAllocate;
        const perHoldingValue = assetClassTotal / holdings.length;

        holdings.forEach(holding => {
          updateHoldingMutation.mutate({
            holdingId: holding.id!,
            data: { current_value: perHoldingValue, target_value: perHoldingValue }
          });
        });
      }
    });

    showToast('Funds allocated according to model portfolio targets', 'success');
  };

  const handleAllocateToTarget = (assetClassId: number) => {
    const targetPercentage = getModelPortfolioTarget(assetClassId);
    if (!targetPercentage) return;

    const targetAmount = (targetPercentage / 100) * availableCash;
    const holdings = getAssetClassHoldings(assetClassId);
    
    if (holdings.length === 0) return;

    const perHoldingValue = targetAmount / holdings.length;

    holdings.forEach(holding => {
      updateHoldingMutation.mutate({
        holdingId: holding.id!,
        data: { current_value: perHoldingValue, target_value: perHoldingValue }
      });
    });

    showToast(`Allocated ${targetPercentage}% to ${assetClasses?.find(ac => ac.id === assetClassId)?.name}`, 'success');
  };

  const filteredInvestments = approvedInvestments?.filter((inv: ApprovedInvestment) => 
    (!selectedAssetClass || inv.asset_class_id === selectedAssetClass.id) &&
    (inv.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
     inv.provider.toLowerCase().includes(searchTerm.toLowerCase()) ||
     inv.product_code?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getAssetClassHoldings = (assetClassId: number) => {
    return portfolio.investment_holdings?.filter(
      h => h.approved_investment?.asset_class_id === assetClassId
    ) || [];
  };

  const getAssetClassTotal = (assetClassId: number) => {
    const holdings = getAssetClassHoldings(assetClassId);
    return holdings.reduce((sum, h) => sum + h.current_value, 0);
  };

  const totalAllocated = portfolio.investment_holdings?.reduce((sum, h) => sum + h.current_value, 0) || 0;
  const availableCash = portfolio.available_cash || 0;
  const remaining = availableCash - totalAllocated;

  // Get model portfolio target allocations
  const getModelPortfolioTarget = (assetClassId: number): number | null => {
    if (!portfolio.model_portfolio?.asset_allocation) return null;
    
    const allocation = portfolio.model_portfolio.asset_allocation.find(
      (a: any) => a.asset_class_id === assetClassId
    );
    return allocation ? allocation.allocation : null;
  };

  // Calculate actual allocation percentage for an asset class
  const getActualAllocationPercentage = (assetClassId: number): number => {
    if (availableCash === 0) return 0;
    const assetClassTotal = getAssetClassTotal(assetClassId);
    return (assetClassTotal / availableCash) * 100;
  };

  // Get allocation status color
  const getAllocationStatus = (actual: number, target: number | null): string => {
    if (target === null) return 'gray';
    const difference = Math.abs(actual - target);
    if (difference <= 2) return 'green'; // Within 2% is good
    if (difference <= 5) return 'yellow'; // Within 5% is warning
    return 'red'; // More than 5% off is bad
  };

  return (
    <>
      <div className="space-y-6">
        {/* Model Portfolio Info */}
        {portfolio.model_portfolio && (
          <div className="bg-blue-50 rounded-lg p-3 border border-blue-200 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <PieChart size={16} className="text-blue-600" />
                <span className="text-sm font-medium text-blue-900">
                  Following Model: {portfolio.model_portfolio.name}
                </span>
              </div>
              <button
                onClick={() => setShowModelModal(true)}
                className="text-sm text-blue-600 hover:text-blue-800 underline"
              >
                Change
              </button>
            </div>
          </div>
        )}

        {/* Available Cash Section */}
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
          <div className="flex justify-between items-center mb-3">
            <span className="font-medium text-gray-700">Available for investment</span>
            <div className="flex items-center space-x-2">
              <span className="text-2xl font-bold text-green-600">
                ${availableCash.toLocaleString()}
              </span>
              {currentPortfolioCalcs?.cash_available && currentPortfolioCalcs.cash_available !== availableCash && (
                <button
                  onClick={handleSetAvailableCash}
                  className="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700 transition-colors flex items-center"
                  title="Update from current portfolio"
                >
                  <ArrowRight size={14} className="mr-1" />
                  Use ${currentPortfolioCalcs.cash_available.toLocaleString()}
                </button>
              )}
            </div>
          </div>
          
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-600">Allocated: ${totalAllocated.toLocaleString()}</span>
            <span className={`font-medium ${remaining >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              Remaining: ${remaining.toLocaleString()}
            </span>
          </div>
          
          <div className="mt-2 bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-300 ${
                totalAllocated <= availableCash ? 'bg-green-500' : 'bg-red-500'
              }`}
              style={{ width: `${Math.min((totalAllocated / availableCash) * 100, 100)}%` }}
            />
          </div>
        </div>

        {/* Portfolio Actions */}
        <div className="flex justify-between items-center">
          <div className="flex space-x-2">
            <button
              onClick={() => setShowModelModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center"
            >
              <PieChart className="mr-2" size={16} />
              Use Model Portfolio
            </button>
            {portfolio.model_portfolio && portfolio.investment_holdings && portfolio.investment_holdings.length > 0 && (
              <button
                onClick={handleAutoAllocate}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center"
                title="Allocate funds according to model portfolio targets"
              >
                <Sparkles className="mr-2" size={16} />
                Auto-Allocate
              </button>
            )}
          </div>
          <button
            onClick={() => setShowInvestmentModal(true)}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center"
          >
            <Plus className="mr-2" size={16} />
            Add Investment
          </button>
        </div>

        {/* Asset Class Allocations */}
        <div className="space-y-4">
          {assetClasses?.map((assetClass: AssetClass) => {
            const holdings = getAssetClassHoldings(assetClass.id);
            const total = getAssetClassTotal(assetClass.id);
            
            if (holdings.length === 0) return null;

            const actualPercentage = getActualAllocationPercentage(assetClass.id);
            const targetPercentage = getModelPortfolioTarget(assetClass.id);
            const status = getAllocationStatus(actualPercentage, targetPercentage);

            return (
              <div key={assetClass.id} className="bg-gray-50 rounded-lg p-4">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-medium text-gray-900">{assetClass.name}</h4>
                  <div className="flex items-center space-x-2">
                    <span className="text-lg font-bold">${total.toLocaleString()}</span>
                    {targetPercentage !== null && (
                      <button
                        onClick={() => handleAllocateToTarget(assetClass.id)}
                        className="p-1 text-purple-600 hover:text-purple-800 hover:bg-purple-50 rounded"
                        title={`Allocate ${targetPercentage}% to this asset class`}
                      >
                        <Calculator size={16} />
                      </button>
                    )}
                    {holdings.length > 1 && (
                      <button
                        onClick={() => handleDistributeEqually(assetClass.id)}
                        className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                        title="Distribute equally among investments"
                      >
                        <RotateCcw size={16} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Target vs Actual Allocation */}
                {targetPercentage !== null && (
                  <div className="mb-3">
                    <div className="flex justify-between items-center text-sm mb-1">
                      <span className="text-gray-600">
                        Actual: <span className="font-medium">{actualPercentage.toFixed(1)}%</span>
                      </span>
                      <span className="text-gray-600">
                        Target: <span className="font-medium">{targetPercentage}%</span>
                      </span>
                    </div>
                    <div className="relative h-6 bg-gray-200 rounded-full overflow-hidden">
                      {/* Target indicator */}
                      <div 
                        className="absolute top-0 bottom-0 w-0.5 bg-gray-800 z-10"
                        style={{ left: `${targetPercentage}%` }}
                        title={`Target: ${targetPercentage}%`}
                      />
                      {/* Actual allocation bar */}
                      <div 
                        className={`h-full transition-all duration-300 ${
                          status === 'green' ? 'bg-green-500' : 
                          status === 'yellow' ? 'bg-yellow-500' : 
                          'bg-red-500'
                        }`}
                        style={{ width: `${Math.min(actualPercentage, 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between items-center text-xs mt-1">
                      <span className={`font-medium ${
                        status === 'green' ? 'text-green-600' : 
                        status === 'yellow' ? 'text-yellow-600' : 
                        'text-red-600'
                      }`}>
                        {status === 'green' ? '✓ On target' : 
                         status === 'yellow' ? '⚠ Close to target' : 
                         '✗ Off target'} 
                        ({actualPercentage > targetPercentage ? '+' : ''}{(actualPercentage - targetPercentage).toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                )}
                
                <div className="space-y-2">
                  {holdings.map((holding) => (
                    <div key={holding.id} className="flex justify-between items-center bg-white rounded p-3">
                      <div>
                        <div className="font-medium text-gray-900">
                          {holding.approved_investment?.product_name}
                        </div>
                        <div className="text-sm text-gray-500">
                          {holding.approved_investment?.provider}
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-sm text-gray-600">
                          {availableCash > 0 ? ((holding.current_value / availableCash) * 100).toFixed(1) : '0.0'}%
                        </span>
                        <div className="flex items-center space-x-1">
                          <DollarSign size={16} className="text-gray-400" />
                          <input
                            type="number"
                            value={holding.current_value}
                            onChange={(e) => handleUpdateHoldingValue(holding, parseFloat(e.target.value) || 0)}
                            className="w-32 px-2 py-1 text-sm border border-gray-300 rounded text-right"
                            min="0"
                            step="0.01"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {portfolio.investment_holdings?.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <Calculator size={48} className="mx-auto mb-4 opacity-50" />
            <p className="text-lg mb-2">No investments allocated</p>
            <p className="text-sm">Use a model portfolio or add investments manually</p>
          </div>
        )}
      </div>

      {/* Model Portfolio Selection Modal */}
      {showModelModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-white">Select Model Portfolio</h3>
                <button
                  onClick={() => setShowModelModal(false)}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 max-h-96 overflow-y-auto">
              <div className="grid gap-4">
                {modelPortfolios?.map((model: ModelPortfolio) => (
                  <div
                    key={model.id}
                    className="border rounded-lg p-4 hover:bg-gray-50"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900">{model.name}</h4>
                        <p className="text-sm text-gray-600 mt-1">{model.description}</p>
                        <div className="flex space-x-4 mt-2">
                          {model.expected_return && (
                            <span className="text-sm text-gray-500">Target Return: {model.expected_return}%</span>
                          )}
                          {model.expected_volatility && (
                            <span className="text-sm text-gray-500">Volatility: {model.expected_volatility}%</span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => handlePreviewModel(model)}
                        disabled={previewAllocationMutation.isPending}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center"
                      >
                        <Calculator className="mr-2" size={16} />
                        {previewAllocationMutation.isPending ? 'Loading...' : 'Preview Auto-Allocation'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Investment Modal */}
      {showInvestmentModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="bg-gradient-to-r from-green-600 to-green-700 p-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-white">Add Investment</h3>
                <button
                  onClick={() => {
                    setShowInvestmentModal(false);
                    setSelectedAssetClass(null);
                    setSelectedInvestment(null);
                    setAllocationAmount('');
                    setSearchTerm('');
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
                  {/* Asset Class Filter */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Asset Class (optional)
                    </label>
                    <select
                      value={selectedAssetClass?.id || ''}
                      onChange={(e) => {
                        const assetClass = assetClasses?.find(ac => ac.id === Number(e.target.value));
                        setSelectedAssetClass(assetClass || null);
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="">All Asset Classes</option>
                      {assetClasses?.map((ac: AssetClass) => (
                        <option key={ac.id} value={ac.id}>{ac.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Search */}
                  <div className="mb-6">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search for approved investment..."
                        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                  </div>

                  {/* Investment List */}
                  <div className="max-h-96 overflow-y-auto space-y-2">
                    {filteredInvestments?.map((investment) => (
                      <div
                        key={investment.id}
                        className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer"
                        onClick={() => setSelectedInvestment(investment)}
                      >
                        <div className="flex justify-between items-center">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{investment.product_name}</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {investment.provider}
                              {investment.product_code && ` • ${investment.product_code}`}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                /* Allocation Amount Input */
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
                      Allocation Amount ($)
                    </label>
                    <input
                      type="number"
                      value={allocationAmount}
                      onChange={(e) => setAllocationAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      min="0"
                      step="0.01"
                      autoFocus
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Remaining cash: ${remaining.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => {
                        setSelectedInvestment(null);
                        setAllocationAmount('');
                      }}
                      className="px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleAddInvestment}
                      disabled={!allocationAmount || parseFloat(allocationAmount) <= 0}
                      className={`px-6 py-2 rounded-lg transition-colors ${
                        !allocationAmount || parseFloat(allocationAmount) <= 0
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : 'bg-green-600 text-white hover:bg-green-700'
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

      {/* Preview Auto-Allocation Modal */}
      {showPreviewModal && previewData && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="bg-gradient-to-r from-purple-600 to-purple-700 p-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-white">Auto-Allocation Preview</h3>
                <button
                  onClick={() => {
                    setShowPreviewModal(false);
                    setPreviewData(null);
                    setSelectedModelPortfolio(null);
                  }}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6">
              <div className="mb-6">
                <h4 className="text-lg font-semibold text-gray-900 mb-2">
                  {previewData.model_portfolio_name}
                </h4>
                <div className="grid grid-cols-3 gap-4 bg-gray-50 rounded-lg p-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      ${previewData.cash_available?.toLocaleString()}
                    </div>
                    <div className="text-sm text-gray-600">Cash Available</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      ${previewData.total_to_allocate?.toLocaleString()}
                    </div>
                    <div className="text-sm text-gray-600">To Allocate</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-600">
                      ${previewData.remaining_cash?.toLocaleString()}
                    </div>
                    <div className="text-sm text-gray-600">Remaining</div>
                  </div>
                </div>
              </div>

              <div className="mb-6">
                <h5 className="font-medium text-gray-900 mb-3">Proposed Allocations</h5>
                <div className="max-h-80 overflow-y-auto space-y-3">
                  {previewData.proposed_allocations?.map((allocation: any, index: number) => (
                    <div key={index} className="bg-gray-50 rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">
                            {allocation.investment_name}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            {allocation.asset_class_name}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {allocation.within_asset_class_percentage}% of {allocation.asset_class_allocation}% asset class = {allocation.portfolio_percentage}% of portfolio
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-bold text-green-600">
                            ${allocation.dollar_value?.toLocaleString()}
                          </div>
                          <div className="text-sm text-gray-600">
                            {allocation.portfolio_percentage}%
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowPreviewModal(false);
                    setPreviewData(null);
                    setSelectedModelPortfolio(null);
                  }}
                  className="px-6 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmImport}
                  disabled={importModelMutation.isPending}
                  className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors flex items-center"
                >
                  {importModelMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Importing...
                    </>
                  ) : (
                    <>
                      <PieChart className="mr-2" size={16} />
                      Confirm & Import
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdvisedPortfolioPanel;