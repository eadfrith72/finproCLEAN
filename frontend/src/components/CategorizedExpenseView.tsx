import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ChevronDown, ChevronRight, DollarSign, TrendingUp, TrendingDown, Edit2, Trash2, Eye } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import ExpenseDetailModal from './ExpenseDetailModal';

interface ExpenseGroup {
  id: number;
  name: string;
  description: string;
  icon: string;
  display_order: number;
}

interface ExpenseCategory {
  id: number;
  description: string;
  expense_type: string;
  frequency: string;
  current_amount: number;
  future_amount: number | null;
  retired_amount: number | null;
  inflation_adjusted: string;
  expense_group_id: number;
  template_id: number | null;
  
  // New detailed fields
  start_date?: string;
  end_date?: string;
  review_date?: string;
  owner_type?: string;
  family_member_id?: number | null;
  is_shared?: boolean;
  client_percentage?: number;
  spouse_percentage?: number;
  is_tax_deductible?: boolean;
  tax_deductible_percentage?: number;
  is_essential?: boolean;
  continues_in_retirement?: boolean;
  retirement_percentage?: number;
  growth_rate?: number | null;
  provider?: string;
  account_number?: string;
  payment_method?: string;
  category?: string;
  sub_category?: string;
  notes?: string;
}

interface GroupedExpense {
  group: ExpenseGroup;
  expenses: ExpenseCategory[];
  total_annual: number;
}

interface SurplusDeficit {
  original: {
    income: number;
    expenses: number;
    surplus_deficit: number;
    is_surplus: boolean;
  };
  advised: {
    income: number;
    expenses: number;
    surplus_deficit: number;
    is_surplus: boolean;
  };
  improvement: number;
}

interface CategorizedExpenseViewProps {
  clientId: number;
  onDataChange?: () => void;
}

const CategorizedExpenseView: React.FC<CategorizedExpenseViewProps> = ({ clientId, onDataChange }) => {
  const { showToast } = useToast();
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set());
  const [customAmount, setCustomAmount] = useState<string>('');
  const [customFrequency, setCustomFrequency] = useState<string>('');
  const [customDescription, setCustomDescription] = useState<string>('');
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [editingExpense, setEditingExpense] = useState<ExpenseCategory | null>(null);
  const [editingInlineId, setEditingInlineId] = useState<number | null>(null);
  const [inlineAmount, setInlineAmount] = useState<string>('');
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailExpense, setDetailExpense] = useState<ExpenseCategory | null>(null);

  // Fetch grouped expenses
  const { data: groupedExpenses, isLoading, error: groupedError } = useQuery({
    queryKey: ['expenses-grouped', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/expenses-grouped`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data as Record<string, GroupedExpense>;
    },
    enabled: !!token && !!clientId
  });

  // Fetch surplus/deficit summary
  const { data: surplusDeficit, error: surplusError } = useQuery({
    queryKey: ['surplus-deficit', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/surplus-deficit`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data as SurplusDeficit;
    },
    enabled: !!token && !!clientId
  });

  // Close modal
  const handleCloseModal = () => {
    setShowCustomModal(false);
    setEditingExpense(null);
    setSelectedGroupId(null);
    setCustomAmount('');
    setCustomFrequency('monthly');
    setCustomDescription('');
  };

  // Handle detail modal
  const handleViewDetails = (expense: ExpenseCategory) => {
    setDetailExpense(expense);
    setShowDetailModal(true);
  };

  const handleCloseDetailModal = () => {
    setShowDetailModal(false);
    setDetailExpense(null);
  };

  const handleSaveDetailedExpense = (data: any) => {
    if (detailExpense) {
      // Update existing expense with all fields
      updateExpenseWithDetailsMutation.mutate({ id: detailExpense.id, data });
    } else {
      // Create new expense with all fields
      createExpenseWithDetailsMutation.mutate({ ...data, expense_group_id: selectedGroupId });
    }
  };

  // Open custom expense modal
  const handleAddCustomExpense = (groupId: number) => {
    setSelectedGroupId(groupId);
    setShowCustomModal(true);
    setCustomAmount('');
    setCustomFrequency('monthly');
    setCustomDescription('');
  };

  // Edit expense
  const handleEditExpense = (expense: ExpenseCategory) => {
    setEditingExpense(expense);
    setSelectedGroupId(expense.expense_group_id);
    setCustomDescription(expense.description);
    setCustomAmount(expense.current_amount.toString());
    setCustomFrequency(expense.frequency.replace('FrequencyEnum.', '').toLowerCase());
    setShowCustomModal(true);
  };

  // Start inline editing
  const handleStartInlineEdit = (expense: ExpenseCategory) => {
    console.log('Starting inline edit for expense:', expense.id, expense.description);
    setEditingInlineId(expense.id);
    setInlineAmount(expense.current_amount.toString());
  };

  // Cancel inline editing
  const handleCancelInlineEdit = () => {
    setEditingInlineId(null);
    setInlineAmount('');
  };

  // Save inline edit
  const handleSaveInlineEdit = async (expense: ExpenseCategory) => {
    if (!inlineAmount || parseFloat(inlineAmount) < 0) {
      showToast('Please enter a valid amount', 'error');
      return;
    }

    try {
      const response = await axios.put(
        `http://localhost:8002/api/retirement/${clientId}/expenses/${expense.id}`,
        {
          current_amount: parseFloat(inlineAmount)
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      queryClient.invalidateQueries({ queryKey: ['expenses-grouped', clientId] });
      queryClient.invalidateQueries({ queryKey: ['surplus-deficit', clientId] });
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      
      showToast('Expense updated successfully', 'success');
      setEditingInlineId(null);
      setInlineAmount('');
      onDataChange?.();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      showToast(err.response?.data?.detail || err.message || 'Failed to update expense', 'error');
    }
  };

  // Create expense with custom values
  const createExpenseMutation = useMutation({
    mutationFn: async () => {
      if (!selectedGroupId) return;
      
      const expenseData = {
        description: customDescription,
        expense_type: 'other', // Will be set by backend based on group
        frequency: customFrequency,
        current_amount: parseFloat(customAmount) || 0,
        future_amount: null,
        retired_amount: null,
        inflation_adjusted: 'yes',
        expense_group_id: selectedGroupId
      };
      
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/expenses`,
        expenseData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-grouped', clientId] });
      queryClient.invalidateQueries({ queryKey: ['surplus-deficit', clientId] });
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      showToast('Expense added successfully', 'success');
      handleCloseModal();
      onDataChange?.();
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      showToast(err.response?.data?.detail || err.message || 'Failed to add expense', 'error');
    }
  });

  // Update expense
  const updateExpenseMutation = useMutation({
    mutationFn: async () => {
      if (!editingExpense) return;
      
      const expenseData = {
        description: customDescription,
        frequency: customFrequency,
        current_amount: parseFloat(customAmount) || 0,
        expense_group_id: selectedGroupId
      };
      
      const response = await axios.put(
        `http://localhost:8002/api/retirement/${clientId}/expenses/${editingExpense.id}`,
        expenseData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-grouped', clientId] });
      queryClient.invalidateQueries({ queryKey: ['surplus-deficit', clientId] });
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      showToast('Expense updated successfully', 'success');
      handleCloseModal();
      onDataChange?.();
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      showToast(err.response?.data?.detail || err.message || 'Failed to update expense', 'error');
    }
  });

  // Delete expense
  const deleteExpenseMutation = useMutation({
    mutationFn: async (expenseId: number) => {
      const response = await axios.delete(
        `http://localhost:8002/api/retirement/${clientId}/expenses/${expenseId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-grouped', clientId] });
      queryClient.invalidateQueries({ queryKey: ['surplus-deficit', clientId] });
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      showToast('Expense deleted successfully', 'success');
      onDataChange?.();
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      showToast(err.response?.data?.detail || err.message || 'Failed to delete expense', 'error');
    }
  });

  // Create expense with full details
  const createExpenseWithDetailsMutation = useMutation({
    mutationFn: async (expenseData: any) => {
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/expenses`,
        expenseData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-grouped', clientId] });
      queryClient.invalidateQueries({ queryKey: ['surplus-deficit', clientId] });
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      showToast('Expense added successfully', 'success');
      onDataChange?.();
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: any }; message?: string };
      let errorMessage = 'Failed to add expense';
      
      if (err.response?.data) {
        if (typeof err.response.data === 'string') {
          errorMessage = err.response.data;
        } else if (err.response.data.detail) {
          if (typeof err.response.data.detail === 'string') {
            errorMessage = err.response.data.detail;
          } else if (Array.isArray(err.response.data.detail)) {
            errorMessage = err.response.data.detail.map((e: any) => e.msg || e.message || String(e)).join(', ');
          } else {
            errorMessage = JSON.stringify(err.response.data.detail);
          }
        } else {
          errorMessage = JSON.stringify(err.response.data);
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      showToast(errorMessage, 'error');
    }
  });

  // Update expense with full details
  const updateExpenseWithDetailsMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await axios.put(
        `http://localhost:8002/api/retirement/${clientId}/expenses/${id}`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-grouped', clientId] });
      queryClient.invalidateQueries({ queryKey: ['surplus-deficit', clientId] });
      queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
      showToast('Expense updated successfully', 'success');
      onDataChange?.();
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: any }; message?: string };
      let errorMessage = 'Failed to update expense';
      
      if (err.response?.data) {
        if (typeof err.response.data === 'string') {
          errorMessage = err.response.data;
        } else if (err.response.data.detail) {
          if (typeof err.response.data.detail === 'string') {
            errorMessage = err.response.data.detail;
          } else if (Array.isArray(err.response.data.detail)) {
            errorMessage = err.response.data.detail.map((e: any) => e.msg || e.message || String(e)).join(', ');
          } else {
            errorMessage = JSON.stringify(err.response.data.detail);
          }
        } else {
          errorMessage = JSON.stringify(err.response.data);
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      showToast(errorMessage, 'error');
    }
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', {
      style: 'currency',
      currency: 'NZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatFrequency = (frequency: string) => {
    // Handle both uppercase enum values and lowercase strings
    const cleanFreq = frequency.replace('FrequencyEnum.', '').toLowerCase();
    return cleanFreq.charAt(0).toUpperCase() + cleanFreq.slice(1);
  };

  const toggleGroupExpanded = (groupId: number) => {
    const newExpanded = new Set(expandedGroups);
    if (newExpanded.has(groupId)) {
      newExpanded.delete(groupId);
    } else {
      newExpanded.add(groupId);
    }
    setExpandedGroups(newExpanded);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading expense categories...</p>
        </div>
      </div>
    );
  }

  if (groupedError || surplusError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <h3 className="text-red-800 font-medium">Error loading expense data</h3>
        <p className="text-red-600 text-sm mt-1">
          {(groupedError as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 
           (surplusError as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 
           'Please try refreshing the page'}
        </p>
      </div>
    );
  }

  const sortedGroups = Object.values(groupedExpenses || {}).sort(
    (a, b) => a.group.display_order - b.group.display_order
  );

  const totalExpenses = sortedGroups.reduce((sum, group) => sum + group.total_annual, 0);

  // Show empty state if no groups are loaded yet
  if (!isLoading && (!groupedExpenses || Object.keys(groupedExpenses).length === 0)) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-8 text-center">
        <h3 className="text-blue-800 font-medium mb-2">Setting up expense categories...</h3>
        <p className="text-blue-600 text-sm">
          This may take a moment while we prepare your expense templates.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Custom Expense Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">
              {editingExpense ? 'Edit Expense' : 'Add Custom Expense'}
            </h3>
            
            <div className="space-y-4">
              {/* Description Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter expense description"
                />
              </div>

              {/* Amount Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Amount
                </label>
                <input
                  type="number"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                />
              </div>

              {/* Frequency Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Frequency
                </label>
                <select
                  value={customFrequency}
                  onChange={(e) => setCustomFrequency(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="weekly">Weekly</option>
                  <option value="fortnightly">Fortnightly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="annually">Annually</option>
                </select>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={handleCloseModal}
                className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => editingExpense ? updateExpenseMutation.mutate() : createExpenseMutation.mutate()}
                disabled={!customAmount || parseFloat(customAmount) <= 0 || !customDescription.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {editingExpense ? 
                  (updateExpenseMutation.isPending ? 'Updating...' : 'Update Expense') : 
                  (createExpenseMutation.isPending ? 'Adding...' : 'Add Expense')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Surplus/Deficit Summary */}
      {surplusDeficit && (
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6 border border-white/20">
          <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
            <DollarSign className="mr-3 text-green-600" size={24} />
            Financial Summary
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Original Scenario */}
            <div className="bg-blue-50 rounded-xl p-4">
              <h4 className="font-semibold text-blue-900 mb-3">Original</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-blue-700">Income:</span>
                  <span className="font-medium">{formatCurrency(surplusDeficit.original.income)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-700">Expenses:</span>
                  <span className="font-medium">{formatCurrency(surplusDeficit.original.expenses)}</span>
                </div>
                <hr className="border-blue-200" />
                <div className="flex justify-between items-center">
                  <span className="text-blue-700">Net:</span>
                  <div className="flex items-center">
                    {surplusDeficit.original.is_surplus ? (
                      <TrendingUp className="w-4 h-4 text-green-600 mr-1" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-red-600 mr-1" />
                    )}
                    <span className={`font-bold ${
                      surplusDeficit.original.is_surplus ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatCurrency(Math.abs(surplusDeficit.original.surplus_deficit))}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Advised Scenario */}
            <div className="bg-purple-50 rounded-xl p-4">
              <h4 className="font-semibold text-purple-900 mb-3">Advised</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-purple-700">Income:</span>
                  <span className="font-medium">{formatCurrency(surplusDeficit.advised.income)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-700">Expenses:</span>
                  <span className="font-medium">{formatCurrency(surplusDeficit.advised.expenses)}</span>
                </div>
                <hr className="border-purple-200" />
                <div className="flex justify-between items-center">
                  <span className="text-purple-700">Net:</span>
                  <div className="flex items-center">
                    {surplusDeficit.advised.is_surplus ? (
                      <TrendingUp className="w-4 h-4 text-green-600 mr-1" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-red-600 mr-1" />
                    )}
                    <span className={`font-bold ${
                      surplusDeficit.advised.is_surplus ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatCurrency(Math.abs(surplusDeficit.advised.surplus_deficit))}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Improvement */}
            <div className="bg-green-50 rounded-xl p-4">
              <h4 className="font-semibold text-green-900 mb-3">Improvement</h4>
              <div className="text-center">
                <div className="flex items-center justify-center mb-2">
                  {surplusDeficit.improvement >= 0 ? (
                    <TrendingUp className="w-6 h-6 text-green-600 mr-2" />
                  ) : (
                    <TrendingDown className="w-6 h-6 text-red-600 mr-2" />
                  )}
                  <span className={`text-2xl font-bold ${
                    surplusDeficit.improvement >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatCurrency(Math.abs(surplusDeficit.improvement))}
                  </span>
                </div>
                <p className="text-sm text-green-700">
                  {surplusDeficit.improvement >= 0 ? 'Better position' : 'Position worsened'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Expense Categories */}
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold text-gray-900">Expense Categories</h3>
              <p className="text-gray-600 mt-1">
                Total Annual Expenses: {formatCurrency(totalExpenses)}
              </p>
            </div>
            <div className="text-sm text-gray-600">
              <p>💡 <strong>Tip:</strong> Click on categories to expand and see expenses</p>
              <p>✨ <strong>NEW:</strong> Click on any amount to edit inline, or use "Add Expense" to add new items</p>
              <p className="text-xs text-purple-600">🔧 Debug: Inline editing is {editingInlineId ? 'active' : 'inactive'}</p>
              <div className="mt-2 p-2 bg-yellow-100 rounded text-xs">
                ⚡ INLINE EDITING ENABLED - v2.0
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {sortedGroups.map((groupData) => {
            const isExpanded = expandedGroups.has(groupData.group.id);
            const percentage = totalExpenses > 0 ? (groupData.total_annual / totalExpenses) * 100 : 0;

            return (
              <div key={groupData.group.id} className="border border-gray-200 rounded-xl overflow-hidden">
                {/* Group Header */}
                <div 
                  className="bg-gray-50 p-4 cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => toggleGroupExpanded(groupData.group.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      {isExpanded ? (
                        <ChevronDown className="w-5 h-5 text-gray-500" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-gray-500" />
                      )}
                      <span className="text-2xl">{groupData.group.icon}</span>
                      <div>
                        <h4 className="font-semibold text-gray-900">{groupData.group.name}</h4>
                        <p className="text-sm text-gray-600">{groupData.group.description}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-gray-900">
                        {formatCurrency(groupData.total_annual)}
                      </div>
                      <div className="text-sm text-gray-500">
                        {percentage.toFixed(1)}% of total
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded Content */}
                {isExpanded && (
                  <div className="border-t border-gray-200">
                    {/* Expenses List */}
                    <div className="p-4 bg-white">
                      <div className="flex items-center justify-between mb-3">
                        <h5 className="font-medium text-gray-900">Expenses</h5>
                        <button
                          onClick={() => {
                            setSelectedGroupId(groupData.group.id);
                            setDetailExpense(null);
                            setShowDetailModal(true);
                          }}
                          className="text-sm bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700 transition-colors flex items-center"
                        >
                          <Plus className="w-4 h-4 mr-1" />
                          Add Expense
                        </button>
                      </div>
                      
                      {groupData.expenses.length > 0 ? (
                        <div className="space-y-2">
                          {groupData.expenses.map((expense) => (
                            <div key={expense.id} className="py-3 px-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors group">
                              {/* Header row with title and actions */}
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex-1">
                                  <span className="font-medium text-gray-900">{expense.description}</span>
                                  <span className="text-sm text-gray-500 ml-2">
                                    ({formatFrequency(expense.frequency)})
                                  </span>
                                </div>
                                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => handleViewDetails(expense)}
                                    className="p-1 text-green-600 hover:bg-green-100 rounded transition-colors"
                                    title="View full details"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleEditExpense(expense)}
                                    className="p-1 text-blue-600 hover:bg-blue-100 rounded transition-colors"
                                    title="Quick edit"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (confirm('Are you sure you want to delete this expense?')) {
                                        deleteExpenseMutation.mutate(expense.id);
                                      }
                                    }}
                                    className="p-1 text-red-600 hover:bg-red-100 rounded transition-colors"
                                    title="Delete expense"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                              
                              {/* Three-period expense display */}
                              <div className="grid grid-cols-3 gap-4 text-sm">
                                <div className="text-center">
                                  <div className="text-xs font-medium text-gray-600 mb-1">Current</div>
                                  {editingInlineId === expense.id ? (
                                    <div className="flex items-center justify-center space-x-1">
                                      <input
                                        type="number"
                                        value={inlineAmount}
                                        onChange={(e) => setInlineAmount(e.target.value)}
                                        className="w-20 px-2 py-1 text-xs border border-gray-300 rounded text-center focus:ring-2 focus:ring-blue-500"
                                        step="0.01"
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            handleSaveInlineEdit(expense);
                                          } else if (e.key === 'Escape') {
                                            handleCancelInlineEdit();
                                          }
                                        }}
                                        autoFocus
                                      />
                                      <button
                                        onClick={() => handleSaveInlineEdit(expense)}
                                        className="p-1 text-green-600 hover:bg-green-100 rounded transition-colors"
                                        title="Save"
                                      >
                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                      </button>
                                      <button
                                        onClick={handleCancelInlineEdit}
                                        className="p-1 text-gray-600 hover:bg-gray-100 rounded transition-colors"
                                        title="Cancel"
                                      >
                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                      </button>
                                    </div>
                                  ) : (
                                    <div 
                                      className="font-semibold text-blue-600 cursor-pointer hover:text-blue-800 transition-colors"
                                      onClick={() => handleStartInlineEdit(expense)}
                                      title="Click to edit current amount"
                                    >
                                      {expense.current_amount === 0 ? 
                                        <span className="text-gray-400 text-xs">Not set</span> :
                                        formatCurrency(expense.current_amount)
                                      }
                                    </div>
                                  )}
                                </div>
                                
                                <div className="text-center">
                                  <div className="text-xs font-medium text-gray-600 mb-1">After Advice</div>
                                  <div className="font-semibold text-green-600">
                                    {expense.future_amount !== null && expense.future_amount !== undefined ? 
                                      formatCurrency(expense.future_amount) :
                                      <span className="text-gray-400 text-xs">Not set</span>
                                    }
                                  </div>
                                </div>
                                
                                <div className="text-center">
                                  <div className="text-xs font-medium text-gray-600 mb-1">Retired</div>
                                  <div className="font-semibold text-orange-600">
                                    {expense.retired_amount !== null && expense.retired_amount !== undefined ? 
                                      formatCurrency(expense.retired_amount) :
                                      <span className="text-gray-400 text-xs">Not set</span>
                                    }
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-sm text-center py-4">
                          No expenses in this category. Click "Add Expense" to add one.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Expense Detail Modal */}
      <ExpenseDetailModal
        isOpen={showDetailModal}
        onClose={handleCloseDetailModal}
        expense={detailExpense}
        clientId={clientId}
        onSave={handleSaveDetailedExpense}
      />
    </div>
  );
};

export default CategorizedExpenseView;