import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Search, DollarSign, TrendingDown, Calculator } from 'lucide-react';
import { clientPortfoliosApi } from '../api/clientPortfolios';
import type { ClientPortfolio, ClientInvestmentHolding } from '../api/clientPortfolios';
import { investmentApi } from '../api/investments';
import type { ApprovedInvestment } from '../api/investments';
import { useToast } from '../contexts/ToastContext';
import ConfirmModal from './ConfirmModal';

interface CurrentPortfolioPanelProps {
  portfolio: ClientPortfolio;
  clientId: number;
  onUpdate: () => void;
}

const CurrentPortfolioPanel: React.FC<CurrentPortfolioPanelProps> = ({ 
  portfolio, 
  clientId, 
  onUpdate 
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInvestment, setSelectedInvestment] = useState<ApprovedInvestment | null>(null);
  const [valueInput, setValueInput] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [holdingToDelete, setHoldingToDelete] = useState<number | null>(null);

  // Fetch portfolio calculations
  const { data: calculations } = useQuery({
    queryKey: ['portfolioCalculations', clientId, portfolio.id],
    queryFn: () => clientPortfoliosApi.getPortfolioCalculations(clientId, portfolio.id).then(res => res.data),
  });

  // Fetch approved investments for modal
  const { data: approvedInvestments } = useQuery({
    queryKey: ['approvedInvestments'],
    queryFn: () => investmentApi.getApprovedInvestments({ is_active: true }).then(res => res.data),
  });

  // Add investment holding mutation
  const addHoldingMutation = useMutation({
    mutationFn: (data: Partial<ClientInvestmentHolding>) =>
      clientPortfoliosApi.addPortfolioHolding(clientId, portfolio.id, data),
    onSuccess: () => {
      onUpdate();
      queryClient.invalidateQueries({ queryKey: ['portfolioCalculations', clientId, portfolio.id] });
      setShowInvestmentModal(false);
      setSelectedInvestment(null);
      setValueInput('');
      setSearchTerm('');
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

  // Delete holding mutation
  const deleteHoldingMutation = useMutation({
    mutationFn: (holdingId: number) =>
      clientPortfoliosApi.deletePortfolioHolding(clientId, portfolio.id, holdingId),
    onSuccess: () => {
      onUpdate();
      queryClient.invalidateQueries({ queryKey: ['portfolioCalculations', clientId, portfolio.id] });
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to delete holding', 'error');
    },
  });

  // Update portfolio cash flow mutation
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

  const handleAddInvestment = () => {
    if (!selectedInvestment || !valueInput) return;
    
    const value = parseFloat(valueInput);
    if (isNaN(value) || value <= 0) return;

    addHoldingMutation.mutate({
      approved_investment_id: selectedInvestment.id,
      current_value: value,
      hold_outside_advised: false,
    });
  };

  const handleToggleHoldOutside = (holding: ClientInvestmentHolding) => {
    updateHoldingMutation.mutate({
      holdingId: holding.id!,
      data: { hold_outside_advised: !holding.hold_outside_advised }
    });
  };

  const handleUpdateValue = (holding: ClientInvestmentHolding, newValue: number) => {
    updateHoldingMutation.mutate({
      holdingId: holding.id!,
      data: { current_value: newValue }
    });
  };

  const handleDeleteHolding = (holdingId: number) => {
    setHoldingToDelete(holdingId);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (holdingToDelete) {
      deleteHoldingMutation.mutate(holdingToDelete);
      setHoldingToDelete(null);
    }
  };

  const filteredInvestments = approvedInvestments?.filter((inv: ApprovedInvestment) => 
    inv.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.provider.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.product_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <>
      <div className="space-y-6">
        {/* Add Investment Button */}
        <div className="flex justify-between items-center">
          <button
            onClick={() => setShowInvestmentModal(true)}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center"
          >
            <Plus className="mr-2" size={16} />
            Add Investment
          </button>
          {/* Set Total Value button hidden for now
          <button
            onClick={() => {
              const total = prompt('Enter total portfolio value:');
              if (total) {
                updatePortfolioMutation.mutate({ total_value: parseFloat(total) });
              }
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Set Total Value
          </button>
          */}
        </div>

        {/* Investment Holdings Table */}
        <div className="bg-gray-50 rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Investment</th>
                <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">Value</th>
                <th className="px-4 py-3 text-center text-sm font-medium text-gray-700">Hold Outside</th>
                <th className="px-4 py-3 text-center text-sm font-medium text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {portfolio.investment_holdings?.length > 0 ? (
                portfolio.investment_holdings.map((holding) => (
                  <tr key={holding.id} className={holding.hold_outside_advised ? 'bg-yellow-50' : 'bg-white'}>
                    <td className="px-4 py-3">
                      <div>
                        <div className="font-medium text-gray-900">
                          {holding.approved_investment?.product_name || 'Unknown Investment'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {holding.approved_investment?.provider}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        value={holding.current_value}
                        onChange={(e) => handleUpdateValue(holding, parseFloat(e.target.value) || 0)}
                        className="w-24 px-2 py-1 text-sm border border-gray-300 rounded text-right"
                        min="0"
                        step="0.01"
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <label className="inline-flex items-center">
                        <input
                          type="checkbox"
                          checked={holding.hold_outside_advised}
                          onChange={() => handleToggleHoldOutside(holding)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="ml-2 text-sm text-gray-600">
                          {holding.hold_outside_advised ? 'Yes' : 'No'}
                        </span>
                      </label>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleDeleteHolding(holding.id!)}
                        className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-gray-500">
                    You have not yet added any investments.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Cash Flow Section */}
        <div className="bg-gray-50 rounded-lg p-4 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-medium text-gray-700">Existing portfolio total</span>
            <span className="text-lg font-bold">${calculations?.total_portfolio_value?.toLocaleString() || '0'}</span>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cash in</label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="number"
                  value={portfolio.cash_in}
                  onChange={(e) => updatePortfolioMutation.mutate({ cash_in: parseFloat(e.target.value) || 0 })}
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  min="0"
                  step="0.01"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cash out</label>
              <div className="relative">
                <TrendingDown className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="number"
                  value={portfolio.cash_out}
                  onChange={(e) => updatePortfolioMutation.mutate({ cash_out: parseFloat(e.target.value) || 0 })}
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  min="0"
                  step="0.01"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Less any fees</label>
            <div className="relative">
              <Calculator className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="number"
                value={portfolio.fees}
                onChange={(e) => updatePortfolioMutation.mutate({ fees: parseFloat(e.target.value) || 0 })}
                className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
                step="0.01"
              />
            </div>
          </div>

          <div className="border-t pt-3">
            <div className="flex justify-between items-center">
              <span className="font-medium text-gray-700">Total to hold outside</span>
              <span className="text-lg font-bold text-yellow-600">
                ${calculations?.total_held_outside?.toLocaleString() || '0'}
              </span>
            </div>
          </div>

          <div className="border-t pt-3">
            <div className="flex justify-between items-center">
              <span className="font-bold text-gray-900">Total for use in advised portfolio</span>
              <span className="text-xl font-bold text-green-600">
                ${calculations?.cash_available?.toLocaleString() || '0'}
              </span>
            </div>
          </div>
        </div>
      </div>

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
                    setSearchTerm('');
                    setSelectedInvestment(null);
                    setValueInput('');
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
                /* Value Input */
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
                      Current Value ($)
                    </label>
                    <input
                      type="number"
                      value={valueInput}
                      onChange={(e) => setValueInput(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      min="0"
                      step="0.01"
                      autoFocus
                    />
                  </div>

                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => {
                        setSelectedInvestment(null);
                        setValueInput('');
                      }}
                      className="px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleAddInvestment}
                      disabled={!valueInput || parseFloat(valueInput) <= 0}
                      className={`px-6 py-2 rounded-lg transition-colors ${
                        !valueInput || parseFloat(valueInput) <= 0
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

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => {
          setShowDeleteConfirm(false);
          setHoldingToDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Remove Investment"
        message="Are you sure you want to remove this investment from the portfolio?"
        confirmText="Remove"
        variant="danger"
      />
    </>
  );
};

export default CurrentPortfolioPanel;