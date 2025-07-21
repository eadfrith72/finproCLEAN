import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Home, Calculator, Edit2, Trash2, TrendingDown, DollarSign } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { apiClient } from '../api/client';

interface Mortgage {
  id: number;
  property_description: string;
  
  // Current State
  current_value: number;
  current_balance: number;
  current_interest_rate: number;
  current_payment: number;
  current_payment_frequency: string;
  current_loan_term_years: number;
  current_years_remaining?: number;
  current_mortgage_type: string;
  current_offset_balance: number;
  
  // Advised State
  advised_value?: number;
  advised_balance?: number;
  advised_interest_rate?: number;
  advised_payment?: number;
  advised_payment_frequency?: string;
  advised_loan_term_years?: number;
  advised_years_remaining?: number;
  advised_mortgage_type?: string;
  advised_offset_balance?: number;
  advised_extra_payments?: number;
  
  // Additional fields
  lender_name?: string;
  is_investment_property: boolean;
  rental_income?: number;
  rental_frequency?: string;
  notes?: string;
  
  // Calculated fields
  current_equity?: number;
  advised_equity?: number;
  current_ltv?: number;
  advised_ltv?: number;
  years_saved?: number;
  interest_saved?: number;
  calculation_metadata?: any;
}

interface MortgageCalculation {
  regular_payment: number;
  total_payment_with_extra: number;
  total_interest: number;
  total_paid: number;
  years_to_payoff: number;
  months_saved: number;
  effective_principal: number;
  offset_benefit: number;
}

export default function MortgagePlanner({ clientId }: { clientId: number }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMortgage, setEditingMortgage] = useState<Mortgage | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [calculationResults, setCalculationResults] = useState<Record<number, {current: MortgageCalculation, advised?: MortgageCalculation}>>({});

  // Fetch mortgages
  const { data: mortgages = [], isLoading } = useQuery({
    queryKey: ['mortgages', clientId],
    queryFn: async () => {
      const response = await apiClient.get(`/retirement/${clientId}/mortgages`);
      return response.data;
    }
  });

  // Create mortgage
  const createMutation = useMutation({
    mutationFn: async (data: Partial<Mortgage>) => {
      const response = await apiClient.post(`/retirement/${clientId}/mortgages`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mortgages', clientId] });
      setShowAddModal(false);
      showToast('Mortgage added successfully', 'success');
    },
    onError: () => {
      showToast('Failed to add mortgage', 'error');
    }
  });

  // Update mortgage
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Mortgage> }) => {
      const response = await apiClient.put(`/retirement/${clientId}/mortgages/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mortgages', clientId] });
      setEditingMortgage(null);
      setShowEditModal(false);
      showToast('Mortgage updated successfully', 'success');
    },
    onError: () => {
      showToast('Failed to update mortgage', 'error');
    }
  });

  // Delete mortgage
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/retirement/${clientId}/mortgages/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mortgages', clientId] });
      showToast('Mortgage deleted successfully', 'success');
    },
    onError: () => {
      showToast('Failed to delete mortgage', 'error');
    }
  });

  // Calculate mortgage
  const calculateMortgage = async (mortgageId: number) => {
    try {
      const response = await apiClient.post(`/retirement/${clientId}/mortgages/${mortgageId}/calculate`);
      setCalculationResults(prev => ({
        ...prev,
        [mortgageId]: response.data
      }));
      showToast('Calculations updated', 'success');
    } catch (error) {
      showToast('Failed to calculate mortgage', 'error');
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', {
      style: 'currency',
      currency: 'NZD',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatPercent = (value: number) => {
    return `${value.toFixed(2)}%`;
  };

  const MortgageModal = ({ mortgage, onClose }: { mortgage?: Mortgage | null; onClose: () => void }) => {
    const [formData, setFormData] = useState<Partial<Mortgage>>(mortgage || {
      property_description: '',
      current_value: 0,
      current_balance: 0,
      current_interest_rate: 5.5,
      current_payment: 0,
      current_payment_frequency: 'monthly',
      current_loan_term_years: 30,
      current_mortgage_type: 'principal_and_interest',
      current_offset_balance: 0,
      is_investment_property: false
    });

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (mortgage) {
        updateMutation.mutate({ id: mortgage.id, data: formData });
      } else {
        createMutation.mutate(formData);
      }
    };

    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-bold text-white">
                {mortgage ? 'Edit Mortgage' : 'Add New Mortgage'}
              </h3>
              <button
                onClick={onClose}
                className="text-white/80 hover:text-white transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-88px)]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Property Description
                </label>
                <input
                  type="text"
                  value={formData.property_description || ''}
                  onChange={(e) => setFormData({ ...formData, property_description: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  placeholder="e.g., Family Home, Investment Property"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Property Value
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="number"
                    value={formData.current_value || ''}
                    onChange={(e) => setFormData({ ...formData, current_value: parseFloat(e.target.value) })}
                    className="w-full pl-8 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Loan Balance
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="number"
                    value={formData.current_balance || ''}
                    onChange={(e) => setFormData({ ...formData, current_balance: parseFloat(e.target.value) })}
                    className="w-full pl-8 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Interest Rate (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.current_interest_rate || ''}
                  onChange={(e) => setFormData({ ...formData, current_interest_rate: parseFloat(e.target.value) })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Payment Frequency
                </label>
                <select
                  value={formData.current_payment_frequency || 'monthly'}
                  onChange={(e) => setFormData({ ...formData, current_payment_frequency: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                >
                  <option value="weekly">Weekly</option>
                  <option value="fortnightly">Fortnightly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Loan Term (years)
                </label>
                <input
                  type="number"
                  value={formData.current_loan_term_years || ''}
                  onChange={(e) => setFormData({ ...formData, current_loan_term_years: parseInt(e.target.value) })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Lender
                </label>
                <input
                  type="text"
                  value={formData.lender_name || ''}
                  onChange={(e) => setFormData({ ...formData, lender_name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  placeholder="e.g., ANZ, ASB, Westpac"
                />
              </div>

              <div className="md:col-span-2">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_investment_property || false}
                    onChange={(e) => setFormData({ ...formData, is_investment_property: e.target.checked })}
                    className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded transition-all"
                  />
                  <span className="text-sm font-medium text-gray-700">Investment Property</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-8">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-3 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg"
              >
                {mortgage ? 'Update' : 'Add'} Mortgage
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  const MortgageCard = ({ mortgage }: { mortgage: Mortgage }) => {
    const calculation = calculationResults[mortgage.id];
    const currentEquity = mortgage.current_value - mortgage.current_balance;
    const currentLTV = (mortgage.current_balance / mortgage.current_value) * 100;
    
    return (
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20 overflow-hidden hover:shadow-xl transition-all">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center">
                <Home className="mr-2" size={24} />
                {mortgage.property_description}
              </h3>
              {mortgage.lender_name && (
                <p className="text-white/80 text-sm mt-1">{mortgage.lender_name}</p>
              )}
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => calculateMortgage(mortgage.id)}
                className="p-2 bg-white/20 text-white hover:bg-white/30 rounded-lg transition-all"
                title="Calculate"
              >
                <Calculator size={20} />
              </button>
              <button
                onClick={() => {
                  setEditingMortgage(mortgage);
                  setShowEditModal(true);
                }}
                className="p-2 bg-white/20 text-white hover:bg-white/30 rounded-lg transition-all"
              >
                <Edit2 size={20} />
              </button>
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to delete this mortgage?')) {
                    deleteMutation.mutate(mortgage.id);
                  }
                }}
                className="p-2 bg-white/20 text-white hover:bg-white/30 rounded-lg transition-all"
              >
                <Trash2 size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Current State */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
                <span className="w-2 h-2 bg-blue-600 rounded-full mr-2"></span>
                Current State
              </h4>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">Property Value</span>
                  <span className="font-semibold text-gray-900">{formatCurrency(mortgage.current_value)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">Loan Balance</span>
                  <span className="font-semibold text-gray-900">{formatCurrency(mortgage.current_balance)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">Equity</span>
                  <span className="font-semibold text-green-600">{formatCurrency(currentEquity)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">LTV Ratio</span>
                  <span className="font-semibold text-gray-900">{formatPercent(currentLTV)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">Interest Rate</span>
                  <span className="font-semibold text-gray-900">{formatPercent(mortgage.current_interest_rate)}</span>
                </div>
                
                {calculation?.current && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-xl">
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">
                          Payment ({mortgage.current_payment_frequency})
                        </span>
                        <span className="font-semibold text-gray-900">
                          {formatCurrency(calculation.current.regular_payment)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Total Interest</span>
                        <span className="font-semibold text-gray-900">
                          {formatCurrency(calculation.current.total_interest)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Years to Payoff</span>
                        <span className="font-semibold text-gray-900">
                          {calculation.current.years_to_payoff.toFixed(1)} years
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Advised State */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
                <span className="w-2 h-2 bg-purple-600 rounded-full mr-2"></span>
                Advised State
              </h4>
              
              {mortgage.advised_interest_rate !== undefined ? (
                <div className="space-y-3">
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Interest Rate</span>
                    <span className="font-semibold text-gray-900">{formatPercent(mortgage.advised_interest_rate)}</span>
                  </div>
                  {mortgage.advised_extra_payments && (
                    <div className="flex justify-between items-center py-2 border-b border-gray-100">
                      <span className="text-sm text-gray-600">Extra Payments</span>
                      <span className="font-semibold text-gray-900">{formatCurrency(mortgage.advised_extra_payments)}</span>
                    </div>
                  )}
                  {mortgage.advised_offset_balance && (
                    <div className="flex justify-between items-center py-2 border-b border-gray-100">
                      <span className="text-sm text-gray-600">Offset Balance</span>
                      <span className="font-semibold text-gray-900">{formatCurrency(mortgage.advised_offset_balance)}</span>
                    </div>
                  )}
                  
                  {calculation?.advised && (
                    <>
                      <div className="mt-4 p-4 bg-gray-50 rounded-xl">
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">New Payment</span>
                            <span className="font-semibold text-gray-900">
                              {formatCurrency(calculation.advised.total_payment_with_extra)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Total Interest</span>
                            <span className="font-semibold text-gray-900">
                              {formatCurrency(calculation.advised.total_interest)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Years to Payoff</span>
                            <span className="font-semibold text-gray-900">
                              {calculation.advised.years_to_payoff.toFixed(1)} years
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Savings Summary */}
                      <div className="mt-4 p-4 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border border-green-200">
                        <div className="flex items-center mb-3">
                          <TrendingDown className="text-green-600 mr-2" size={20} />
                          <span className="font-semibold text-green-800">Potential Savings</span>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-green-700">Interest Saved</span>
                            <span className="font-bold text-green-800">
                              {formatCurrency(calculation.current.total_interest - calculation.advised.total_interest)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-green-700">Time Saved</span>
                            <span className="font-bold text-green-800">
                              {((calculation.current.years_to_payoff - calculation.advised.years_to_payoff) * 12).toFixed(0)} months
                            </span>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center h-40">
                  <div className="text-center">
                    <DollarSign className="mx-auto text-gray-300 mb-2" size={40} />
                    <p className="text-sm text-gray-500">No advised scenario set</p>
                    <button
                      onClick={() => {
                        setEditingMortgage(mortgage);
                        setShowEditModal(true);
                      }}
                      className="mt-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      Add Advised Scenario
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading mortgages...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6 border border-white/20">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center">
              <Home className="mr-3 text-blue-600" size={28} />
              Mortgage Planning
            </h2>
            <p className="mt-1 text-gray-600">
              Compare current mortgage structure with advised scenarios to optimize payments
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center px-5 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add Mortgage
          </button>
        </div>
      </div>

      {/* Mortgage List */}
      {mortgages.length === 0 ? (
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-12 border border-white/20 text-center">
          <Home className="mx-auto text-gray-300 mb-4" size={48} />
          <p className="text-gray-500 mb-4">No mortgages added yet</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center px-5 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add First Mortgage
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {mortgages.map((mortgage: Mortgage) => (
            <MortgageCard key={mortgage.id} mortgage={mortgage} />
          ))}
        </div>
      )}

      {/* Modals */}
      {showAddModal && (
        <MortgageModal onClose={() => setShowAddModal(false)} />
      )}
      
      {showEditModal && editingMortgage && (
        <MortgageModal 
          mortgage={editingMortgage} 
          onClose={() => {
            setShowEditModal(false);
            setEditingMortgage(null);
          }} 
        />
      )}
    </div>
  );
}