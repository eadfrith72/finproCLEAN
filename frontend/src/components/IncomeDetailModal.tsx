import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { clientApi } from '../api/client';

interface IncomeDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  income: any;
  clientId: number;
  onSave: (data: any) => void;
}

const IncomeDetailModal: React.FC<IncomeDetailModalProps> = ({
  isOpen,
  onClose,
  income,
  clientId,
  onSave
}) => {
  const [formData, setFormData] = useState({
    // Basic fields
    description: '',
    income_type: 'employment',
    frequency: 'monthly',
    
    // Amount variations
    current_amount: 0,
    future_amount: null as number | null,
    retired_amount: null as number | null,
    
    // Dates
    start_date: '',
    end_date: '',
    review_date: '',
    
    // Family member
    family_member_id: null as number | null,
    
    // Employment details
    employer: '',
    tax_rate: null as number | null,
    is_primary_income: false,
    is_passive: false,
    continues_in_retirement: false,
    
    // Growth and planning
    growth_rate: null as number | null,
    escalation_rate: null as number | null,
    inflation_adjusted: 'yes',
    
    // Payment details
    payment_method: '',
    account_details: '',
    
    // Categories and classification
    category: '',
    sub_category: '',
    is_guaranteed: false,
    risk_level: '',
    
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
    if (income) {
      setFormData({
        description: income.description || '',
        income_type: income.income_type || 'employment',
        frequency: income.frequency || 'monthly',
        current_amount: income.current_amount || 0,
        future_amount: income.future_amount,
        retired_amount: income.retired_amount,
        start_date: income.start_date || '',
        end_date: income.end_date || '',
        review_date: income.review_date || '',
        family_member_id: income.family_member_id,
        employer: income.employer || '',
        tax_rate: income.tax_rate,
        is_primary_income: income.is_primary_income || false,
        is_passive: income.is_passive || false,
        continues_in_retirement: income.continues_in_retirement || false,
        growth_rate: income.growth_rate,
        escalation_rate: income.escalation_rate,
        inflation_adjusted: income.inflation_adjusted || 'yes',
        payment_method: income.payment_method || '',
        account_details: income.account_details || '',
        category: income.category || '',
        sub_category: income.sub_category || '',
        is_guaranteed: income.is_guaranteed || false,
        risk_level: income.risk_level || '',
        notes: income.notes || ''
      });
    }
  }, [income]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Clean the data before sending
    const cleanedData = {
      ...formData,
      // Convert empty strings to null for date fields
      start_date: formData.start_date || null,
      end_date: formData.end_date || null,
      review_date: formData.review_date || null,
      // Convert empty strings to null for optional string fields
      employer: formData.employer || null,
      payment_method: formData.payment_method || null,
      account_details: formData.account_details || null,
      category: formData.category || null,
      sub_category: formData.sub_category || null,
      risk_level: formData.risk_level || null,
      notes: formData.notes || null,
      // Ensure numeric fields are numbers or null
      tax_rate: formData.tax_rate !== null && formData.tax_rate !== '' ? Number(formData.tax_rate) : null,
      growth_rate: formData.growth_rate !== null && formData.growth_rate !== '' ? Number(formData.growth_rate) : null,
      escalation_rate: formData.escalation_rate !== null && formData.escalation_rate !== '' ? Number(formData.escalation_rate) : null,
    };
    
    onSave(cleanedData);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-600 to-green-700 text-white p-6 flex justify-between items-center">
          <h2 className="text-2xl font-bold">
            {income ? 'Edit Income Details' : 'Add New Income'}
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Income Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.income_type}
                    onChange={(e) => setFormData({...formData, income_type: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="employment">Employment</option>
                    <option value="investment">Investment</option>
                    <option value="pension">Pension</option>
                    <option value="business">Business</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Frequency <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.frequency}
                    onChange={(e) => setFormData({...formData, frequency: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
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
                    Current Amount <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData.current_amount}
                    onChange={(e) => setFormData({...formData, current_amount: parseFloat(e.target.value) || 0})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    step="0.01"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Future Amount (Optional)
                  </label>
                  <input
                    type="number"
                    value={formData.future_amount || ''}
                    onChange={(e) => setFormData({...formData, future_amount: e.target.value ? parseFloat(e.target.value) : null})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    step="0.01"
                    placeholder="Amount in retirement"
                  />
                </div>
              </div>
            </div>

            {/* Employment & Classification Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Employment & Classification</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Family Member
                  </label>
                  <select
                    value={formData.family_member_id || ''}
                    onChange={(e) => setFormData({...formData, family_member_id: e.target.value ? parseInt(e.target.value) : null})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">Select family member</option>
                    {familyMembers.map((fm: any) => (
                      <option key={fm.id} value={fm.id}>
                        {fm.first_name} {fm.last_name} ({fm.relationship_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Employer/Source
                  </label>
                  <input
                    type="text"
                    value={formData.employer}
                    onChange={(e) => setFormData({...formData, employer: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="e.g., Company name, Investment fund"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    value={formData.tax_rate || ''}
                    onChange={(e) => setFormData({...formData, tax_rate: e.target.value ? parseFloat(e.target.value) : null})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="Tax rate for this income"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Risk Level
                  </label>
                  <select
                    value={formData.risk_level}
                    onChange={(e) => setFormData({...formData, risk_level: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">Select risk level</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_primary_income"
                    checked={formData.is_primary_income}
                    onChange={(e) => setFormData({...formData, is_primary_income: e.target.checked})}
                    className="mr-2"
                  />
                  <label htmlFor="is_primary_income" className="text-sm font-medium text-gray-700">
                    Primary income source
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_passive"
                    checked={formData.is_passive}
                    onChange={(e) => setFormData({...formData, is_passive: e.target.checked})}
                    className="mr-2"
                  />
                  <label htmlFor="is_passive" className="text-sm font-medium text-gray-700">
                    Passive income
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_guaranteed"
                    checked={formData.is_guaranteed}
                    onChange={(e) => setFormData({...formData, is_guaranteed: e.target.checked})}
                    className="mr-2"
                  />
                  <label htmlFor="is_guaranteed" className="text-sm font-medium text-gray-700">
                    Guaranteed income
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
              </div>
            </div>

            {/* Growth & Planning Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Growth & Planning</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Inflation Adjustment
                  </label>
                  <select
                    value={formData.inflation_adjusted}
                    onChange={(e) => setFormData({...formData, inflation_adjusted: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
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
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      step="0.1"
                      placeholder="e.g., 5.0"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Annual Escalation Rate (%)
                  </label>
                  <input
                    type="number"
                    value={formData.escalation_rate || ''}
                    onChange={(e) => setFormData({...formData, escalation_rate: e.target.value ? parseFloat(e.target.value) : null})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    step="0.1"
                    placeholder="Annual increase rate"
                  />
                </div>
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>
            </div>

            {/* Payment Details Section */}
            <div className="border-b pb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={formData.payment_method}
                    onChange={(e) => setFormData({...formData, payment_method: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">Select payment method</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="direct_deposit">Direct Deposit</option>
                    <option value="check">Check</option>
                    <option value="cash">Cash</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Account Details
                  </label>
                  <input
                    type="text"
                    value={formData.account_details}
                    onChange={(e) => setFormData({...formData, account_details: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="Bank account or reference"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="e.g., Salary, Dividends"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sub-Category
                  </label>
                  <input
                    type="text"
                    value={formData.sub_category}
                    onChange={(e) => setFormData({...formData, sub_category: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="More specific classification"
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
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                rows={4}
                placeholder="Any additional notes or comments about this income..."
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
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              {income ? 'Save Changes' : 'Add Income'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default IncomeDetailModal;