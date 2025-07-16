import React from 'react';
import CategorizedExpenseView from './CategorizedExpenseView';

interface ExpenseManagementProps {
  clientId: number;
  onDataChange?: () => void;
}

const ExpenseManagement: React.FC<ExpenseManagementProps> = ({ clientId, onDataChange }) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-4 border border-white/20">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Expense Management</h2>
            <p className="text-gray-600 text-sm mt-1">
              Manage client expenses by category - add items from templates or create custom expenses
            </p>
          </div>
        </div>
      </div>

      {/* Always show categorized view */}
      <CategorizedExpenseView clientId={clientId} onDataChange={onDataChange} />
    </div>
  );
};

export default ExpenseManagement;