import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { clientApi } from '../api/client';

interface ExpenseDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  expense: any;
  clientId: number;
  onSave: (data: any) => void;
}

const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  isOpen,
  onClose,
  expense,
  clientId,
  onSave
}) => {
  const [formData, setFormData] = useState({
    // Basic fields
    description: '',
    current_amount: 0,
    frequency: 'monthly',
    
    // Amount variations
    future_amount: null as number | null,
    retired_amount: null as number | null,
    
    // Dates
    start_date: '',
    end_date: '',
    review_date: '',
    
    // Ownership
    owner_type: 'household',
    family_member_id: null as number | null,
    is_shared: false,
    client_percentage: 50,
    spouse_percentage: 50,
    
    // Tax
    is_tax_deductible: false,
    tax_deductible_percentage: 0,
    
    // Planning
    is_essential: true,
    continues_in_retirement: true,
    retirement_percentage: 100,
    inflation_adjusted: 'yes',
    growth_rate: null as number | null,
    
    // Provider details
    provider: '',
    account_number: '',
    payment_method: '',
    
    // Categories
    category: '',
    sub_category: '',
    
    // Notes
    notes: ''
  });

  // Fetch family members
  const { data: familyMembers = [] } = useQuery({
    queryKey: ['family-members', clientId],
    queryFn: () => clientApi.getFamilyMembers(clientId).then(res => res.data),
    enabled: !!clientId
  });

  useEffect(() => {
    if (expense) {
      setFormData({
        description: expense.description || '',
        current_amount: expense.current_amount || 0,
        frequency: expense.frequency || 'monthly',
        future_amount: expense.future_amount,
        retired_amount: expense.retired_amount,
        start_date: expense.start_date || '',
        end_date: expense.end_date || '',
        review_date: expense.review_date || '',
        owner_type: expense.owner_type || 'household',
        family_member_id: expense.family_member_id,
        is_shared: expense.is_shared || false,
        client_percentage: expense.client_percentage || 50,
        spouse_percentage: expense.spouse_percentage || 50,
        is_tax_deductible: expense.is_tax_deductible || false,
        tax_deductible_percentage: expense.tax_deductible_percentage || 0,
        is_essential: expense.is_essential !== false,
        continues_in_retirement: expense.continues_in_retirement !== false,
        retirement_percentage: expense.retirement_percentage || 100,
        inflation_adjusted: expense.inflation_adjusted || 'yes',
        growth_rate: expense.growth_rate,
        provider: expense.provider || '',
        account_number: expense.account_number || '',
        payment_method: expense.payment_method || '',
        category: expense.category || '',
        sub_category: expense.sub_category || '',
        notes: expense.notes || ''
      });
    }
  }, [expense]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const spouse = familyMembers.find((fm: any) => fm.relationship_type === 'spouse' || fm.relationship_type === 'partner');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 flex justify-between items-center">
          <h2 className="text-2xl font-bold">
            {expense ? 'Edit Expense Details' : 'Add New Expense'}
          </h2>
          <button
            onClick={onClose}
            className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          <div className="space-y-6">
            {/* Basic Information Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Current Amount <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData.current_amount}
                    onChange={(e) => setFormData({...formData, current_amount: parseFloat(e.target.value) || 0})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    step="0.01"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Frequency <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.frequency}
                    onChange={(e) => setFormData({...formData, frequency: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="fortnightly">Fortnightly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="annually">Annually</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Future Amount (Optional)
                  </label>
                  <input
                    type="number"
                    value={formData.future_amount || ''}
                    onChange={(e) => setFormData({...formData, future_amount: e.target.value ? parseFloat(e.target.value) : null})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    step="0.01"
                    placeholder="Amount in future years"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Retirement Amount (Optional)
                  </label>
                  <input
                    type="number"
                    value={formData.retired_amount || ''}
                    onChange={(e) => setFormData({...formData, retired_amount: e.target.value ? parseFloat(e.target.value) : null})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    step="0.01"
                    placeholder="Amount in retirement"
                  />
                </div>
              </div>
            </div>

            {/* Ownership Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Ownership & Allocation</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Expense Owner
                  </label>
                  <select
                    value={formData.owner_type}
                    onChange={(e) => {
                      setFormData({
                        ...formData, 
                        owner_type: e.target.value,
                        family_member_id: e.target.value === 'family_member' ? formData.family_member_id : null
                      });
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="household">Household</option>
                    <option value="client">Client Only</option>
                    {spouse && <option value="spouse">Spouse Only</option>}
                    <option value="family_member">Specific Family Member</option>
                  </select>
                </div>

                {formData.owner_type === 'family_member' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Family Member
                    </label>
                    <select
                      value={formData.family_member_id || ''}
                      onChange={(e) => setFormData({...formData, family_member_id: e.target.value ? parseInt(e.target.value) : null})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select a family member</option>
                      {familyMembers.map((fm: any) => (
                        <option key={fm.id} value={fm.id}>
                          {fm.first_name} {fm.last_name} ({fm.relationship_type})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_shared"
                    checked={formData.is_shared}
                    onChange={(e) => setFormData({...formData, is_shared: e.target.checked})}
                    className="mr-2"
                  />
                  <label htmlFor="is_shared" className="text-sm font-medium text-gray-700">
                    Shared expense between partners
                  </label>
                </div>

                {formData.is_shared && spouse && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Client's Share (%)
                      </label>
                      <input
                        type="number"
                        value={formData.client_percentage}
                        onChange={(e) => {
                          const clientPct = parseFloat(e.target.value) || 0;
                          setFormData({
                            ...formData, 
                            client_percentage: clientPct,
                            spouse_percentage: 100 - clientPct
                          });
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        min="0"
                        max="100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {spouse.first_name}'s Share (%)
                      </label>
                      <input
                        type="number"
                        value={formData.spouse_percentage}
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Tax & Planning Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Tax & Planning</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_tax_deductible"
                    checked={formData.is_tax_deductible}
                    onChange={(e) => setFormData({...formData, is_tax_deductible: e.target.checked})}
                    className="mr-2"
                  />
                  <label htmlFor="is_tax_deductible" className="text-sm font-medium text-gray-700">
                    Tax deductible expense
                  </label>
                </div>

                {formData.is_tax_deductible && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tax Deductible %
                    </label>
                    <input
                      type="number"
                      value={formData.tax_deductible_percentage}
                      onChange={(e) => setFormData({...formData, tax_deductible_percentage: parseFloat(e.target.value) || 0})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      min="0"
                      max="100"
                    />
                  </div>
                )}

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_essential"
                    checked={formData.is_essential}
                    onChange={(e) => setFormData({...formData, is_essential: e.target.checked})}
                    className="mr-2"
                  />
                  <label htmlFor="is_essential" className="text-sm font-medium text-gray-700">
                    Essential expense
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="continues_in_retirement"
                    checked={formData.continues_in_retirement}
                    onChange={(e) => setFormData({...formData, continues_in_retirement: e.target.checked})}
                    className="mr-2"
                  />
                  <label htmlFor="continues_in_retirement" className="text-sm font-medium text-gray-700">
                    Continues in retirement
                  </label>
                </div>

                {formData.continues_in_retirement && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Retirement %
                    </label>
                    <input
                      type="number"
                      value={formData.retirement_percentage}
                      onChange={(e) => setFormData({...formData, retirement_percentage: parseFloat(e.target.value) || 100})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      min="0"
                      max="100"
                      placeholder="% of expense in retirement"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Inflation Adjustment
                  </label>
                  <select
                    value={formData.inflation_adjusted}
                    onChange={(e) => setFormData({...formData, inflation_adjusted: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="yes">Yes - Adjust with inflation</option>
                    <option value="no">No - Fixed amount</option>
                    <option value="custom">Custom growth rate</option>
                  </select>
                </div>

                {formData.inflation_adjusted === 'custom' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Annual Growth Rate (%)
                    </label>
                    <input
                      type="number"
                      value={formData.growth_rate || ''}
                      onChange={(e) => setFormData({...formData, growth_rate: e.target.value ? parseFloat(e.target.value) : null})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      step="0.1"
                      placeholder="e.g., 5.0"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Dates Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Important Dates</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData({...formData, start_date: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({...formData, end_date: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Review Date
                  </label>
                  <input
                    type="date"
                    value={formData.review_date}
                    onChange={(e) => setFormData({...formData, review_date: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Provider Details Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Provider Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Provider/Vendor
                  </label>
                  <input
                    type="text"
                    value={formData.provider}
                    onChange={(e) => setFormData({...formData, provider: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Spark, ANZ Bank"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={formData.account_number}
                    onChange={(e) => setFormData({...formData, account_number: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Reference or account number"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={formData.payment_method}
                    onChange={(e) => setFormData({...formData, payment_method: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select payment method</option>
                    <option value="cash">Cash</option>
                    <option value="credit_card">Credit Card</option>
                    <option value="debit_card">Debit Card</option>
                    <option value="direct_debit">Direct Debit</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Utilities, Insurance"
                  />
                </div>
              </div>
            </div>

            {/* Notes Section */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Additional Notes</h3>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                rows={4}
                placeholder="Any additional notes or comments about this expense..."
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3 mt-6 pt-6 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {expense ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ExpenseDetailModal;