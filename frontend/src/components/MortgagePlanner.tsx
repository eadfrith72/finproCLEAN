import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PlusIcon, TrashIcon, CalculatorIcon } from '@heroicons/react/24/outline';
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
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingMortgage, setEditingMortgage] = useState<Mortgage | null>(null);
  const [calculationResults, setCalculationResults] = useState<Record<number, {current: MortgageCalculation, advised?: MortgageCalculation}>>({});

  // Fetch mortgages
  const { data: mortgages = [], isLoading } = useQuery({
    queryKey: ['mortgages', clientId],
    queryFn: async () => {
      const response = await apiClient.get(`/retirement/mortgages/client/${clientId}`);
      return response.data;
    }
  });

  // Create mortgage
  const createMutation = useMutation({
    mutationFn: async (data: Partial<Mortgage>) => {
      const response = await apiClient.post(`/retirement/mortgages/client/${clientId}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mortgages', clientId] });
      setShowAddForm(false);
      showToast('Mortgage added successfully', 'success');
    },
    onError: () => {
      showToast('Failed to add mortgage', 'error');
    }
  });

  // Update mortgage
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Mortgage> }) => {
      const response = await apiClient.put(`/retirement/mortgages/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mortgages', clientId] });
      setEditingMortgage(null);
      showToast('Mortgage updated successfully', 'success');
    },
    onError: () => {
      showToast('Failed to update mortgage', 'error');
    }
  });

  // Delete mortgage
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/retirement/mortgages/${id}`);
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
      const response = await apiClient.post(`/retirement/mortgages/${mortgageId}/calculate`);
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

  const MortgageForm = ({ mortgage, onSubmit, onCancel }: { 
    mortgage?: Mortgage | null; 
    onSubmit: (data: Partial<Mortgage>) => void;
    onCancel: () => void;
  }) => {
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
      onSubmit(formData);
    };

    return (
      <form onSubmit={handleSubmit} className="space-y-6 p-6 bg-gray-50 rounded-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Property Description
            </label>
            <input
              type="text"
              value={formData.property_description || ''}
              onChange={(e) => setFormData({ ...formData, property_description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Property Value
            </label>
            <input
              type="number"
              value={formData.current_value || ''}
              onChange={(e) => setFormData({ ...formData, current_value: parseFloat(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Loan Balance
            </label>
            <input
              type="number"
              value={formData.current_balance || ''}
              onChange={(e) => setFormData({ ...formData, current_balance: parseFloat(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Interest Rate (%)
            </label>
            <input
              type="number"
              step="0.01"
              value={formData.current_interest_rate || ''}
              onChange={(e) => setFormData({ ...formData, current_interest_rate: parseFloat(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Frequency
            </label>
            <select
              value={formData.current_payment_frequency || 'monthly'}
              onChange={(e) => setFormData({ ...formData, current_payment_frequency: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="weekly">Weekly</option>
              <option value="fortnightly">Fortnightly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Loan Term (years)
            </label>
            <input
              type="number"
              value={formData.current_loan_term_years || ''}
              onChange={(e) => setFormData({ ...formData, current_loan_term_years: parseInt(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Lender
            </label>
            <input
              type="text"
              value={formData.lender_name || ''}
              onChange={(e) => setFormData({ ...formData, lender_name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={formData.is_investment_property || false}
                onChange={(e) => setFormData({ ...formData, is_investment_property: e.target.checked })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="text-sm text-gray-700">Investment Property</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end space-x-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
          >
            {mortgage ? 'Update' : 'Add'} Mortgage
          </button>
        </div>
      </form>
    );
  };

  const MortgageCard = ({ mortgage }: { mortgage: Mortgage }) => {
    const calculation = calculationResults[mortgage.id];
    
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-lg font-semibold text-gray-900">{mortgage.property_description}</h3>
            <div className="flex space-x-2">
              <button
                onClick={() => calculateMortgage(mortgage.id)}
                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                title="Calculate"
              >
                <CalculatorIcon className="h-5 w-5" />
              </button>
              <button
                onClick={() => setEditingMortgage(mortgage)}
                className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </button>
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to delete this mortgage?')) {
                    deleteMutation.mutate(mortgage.id);
                  }
                }}
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <TrashIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Current State */}
            <div className="space-y-4">
              <h4 className="font-medium text-gray-700 pb-2 border-b">Current State</h4>
              
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Property Value</span>
                  <span className="font-medium">{formatCurrency(mortgage.current_value)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Loan Balance</span>
                  <span className="font-medium">{formatCurrency(mortgage.current_balance)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Equity</span>
                  <span className="font-medium text-green-600">
                    {formatCurrency(mortgage.current_equity || (mortgage.current_value - mortgage.current_balance))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">LTV Ratio</span>
                  <span className="font-medium">
                    {formatPercent(mortgage.current_ltv || (mortgage.current_balance / mortgage.current_value * 100))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Interest Rate</span>
                  <span className="font-medium">{formatPercent(mortgage.current_interest_rate)}</span>
                </div>
                
                {calculation?.current && (
                  <div className="mt-4 pt-4 border-t space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Payment ({mortgage.current_payment_frequency})</span>
                      <span className="font-medium">{formatCurrency(calculation.current.regular_payment)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Total Interest</span>
                      <span className="font-medium">{formatCurrency(calculation.current.total_interest)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Years to Payoff</span>
                      <span className="font-medium">{calculation.current.years_to_payoff.toFixed(1)} years</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Advised State */}
            <div className="space-y-4">
              <h4 className="font-medium text-gray-700 pb-2 border-b">Advised State</h4>
              
              {editingMortgage?.id === mortgage.id ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-600">Interest Rate (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingMortgage.advised_interest_rate || mortgage.current_interest_rate}
                      onChange={(e) => setEditingMortgage({
                        ...editingMortgage,
                        advised_interest_rate: parseFloat(e.target.value)
                      })}
                      className="w-full px-2 py-1 text-sm border rounded"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600">Extra Payments</label>
                    <input
                      type="number"
                      value={editingMortgage.advised_extra_payments || 0}
                      onChange={(e) => setEditingMortgage({
                        ...editingMortgage,
                        advised_extra_payments: parseFloat(e.target.value)
                      })}
                      className="w-full px-2 py-1 text-sm border rounded"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600">Offset Balance</label>
                    <input
                      type="number"
                      value={editingMortgage.advised_offset_balance || 0}
                      onChange={(e) => setEditingMortgage({
                        ...editingMortgage,
                        advised_offset_balance: parseFloat(e.target.value)
                      })}
                      className="w-full px-2 py-1 text-sm border rounded"
                    />
                  </div>
                  <div className="flex space-x-2 mt-4">
                    <button
                      onClick={() => {
                        updateMutation.mutate({
                          id: mortgage.id,
                          data: {
                            advised_interest_rate: editingMortgage.advised_interest_rate,
                            advised_extra_payments: editingMortgage.advised_extra_payments,
                            advised_offset_balance: editingMortgage.advised_offset_balance,
                            advised_payment_frequency: mortgage.current_payment_frequency,
                            advised_loan_term_years: mortgage.current_loan_term_years,
                            advised_balance: mortgage.current_balance,
                            advised_value: mortgage.current_value
                          }
                        });
                      }}
                      className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingMortgage(null)}
                      className="px-3 py-1 text-xs bg-gray-300 text-gray-700 rounded hover:bg-gray-400"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {mortgage.advised_interest_rate !== undefined && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Interest Rate</span>
                        <span className="font-medium">{formatPercent(mortgage.advised_interest_rate)}</span>
                      </div>
                      {mortgage.advised_extra_payments && (
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Extra Payments</span>
                          <span className="font-medium">{formatCurrency(mortgage.advised_extra_payments)}</span>
                        </div>
                      )}
                      {mortgage.advised_offset_balance && (
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Offset Balance</span>
                          <span className="font-medium">{formatCurrency(mortgage.advised_offset_balance)}</span>
                        </div>
                      )}
                      
                      {calculation?.advised && (
                        <div className="mt-4 pt-4 border-t space-y-3">
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600">New Payment</span>
                            <span className="font-medium">{formatCurrency(calculation.advised.total_payment_with_extra)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600">Total Interest</span>
                            <span className="font-medium">{formatCurrency(calculation.advised.total_interest)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600">Years to Payoff</span>
                            <span className="font-medium">{calculation.advised.years_to_payoff.toFixed(1)} years</span>
                          </div>
                          
                          {/* Savings Summary */}
                          <div className="mt-4 p-3 bg-green-50 rounded-lg">
                            <div className="text-sm font-medium text-green-800 mb-2">Potential Savings</div>
                            <div className="space-y-1">
                              <div className="flex justify-between text-sm">
                                <span className="text-green-700">Interest Saved</span>
                                <span className="font-medium text-green-800">
                                  {formatCurrency(calculation.current.total_interest - calculation.advised.total_interest)}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-green-700">Time Saved</span>
                                <span className="font-medium text-green-800">
                                  {((calculation.current.years_to_payoff - calculation.advised.years_to_payoff) * 12).toFixed(0)} months
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  
                  {!mortgage.advised_interest_rate && (
                    <div className="text-sm text-gray-500 italic">
                      Click edit to add advised scenario
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {mortgage.lender_name && (
            <div className="mt-4 pt-4 border-t">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Lender</span>
                <span>{mortgage.lender_name}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Mortgage Planning</h2>
          <p className="mt-1 text-sm text-gray-600">
            Compare current mortgage structure with advised scenarios
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          Add Mortgage
        </button>
      </div>

      {showAddForm && (
        <MortgageForm
          onSubmit={(data) => createMutation.mutate(data)}
          onCancel={() => setShowAddForm(false)}
        />
      )}

      <div className="space-y-6">
        {mortgages.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <p className="text-gray-500">No mortgages added yet. Click "Add Mortgage" to get started.</p>
          </div>
        ) : (
          mortgages.map((mortgage: Mortgage) => (
            <MortgageCard key={mortgage.id} mortgage={mortgage} />
          ))
        )}
      </div>
    </div>
  );
}