import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Info, Database } from 'lucide-react';
import { investmentApi } from '../api/investments';
import { apiClient } from '../api/client';
import type { AssetClass, AssetClassCreate } from '../api/investments';

const AssetClassManagement: React.FC = () => {
  console.log('🎨 AssetClassManagement component rendering with NEW DESIGN!');
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAssetClass, setEditingAssetClass] = useState<AssetClass | null>(null);
  const [formData, setFormData] = useState<AssetClassCreate>({
    name: '',
    code: '',
    asset_type: 'equity_nz',
    defensive_percentage: 0,
    growth_percentage: 100,
    expected_return: 0,
    is_active: true,
    is_pie_eligible: true,
    minimum_allocation: 0,
    maximum_allocation: 100,
    display_order: 0,
  });

  // Fetch asset classes
  const { data: assetClasses, isLoading, error } = useQuery({
    queryKey: ['assetClasses'],
    queryFn: async () => {
      console.log('📡 Fetching asset classes...');
      const response = await investmentApi.getAssetClasses();
      console.log('📡 Asset classes response:', response.data);
      return response.data;
    },
  });

  console.log('📊 Asset classes state:', { isLoading, error, assetClasses });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: AssetClassCreate) => investmentApi.createAssetClass(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assetClasses'] });
      alert('Asset class created successfully');
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to create asset class');
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<AssetClassCreate> }) => 
      investmentApi.updateAssetClass(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assetClasses'] });
      alert('Asset class updated successfully');
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to update asset class');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => investmentApi.deleteAssetClass(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assetClasses'] });
      alert('Asset class deleted successfully');
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to delete asset class');
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      asset_type: 'equity_nz',
      defensive_percentage: 0,
      growth_percentage: 100,
      expected_return: 0,
      is_active: true,
      is_pie_eligible: true,
      minimum_allocation: 0,
      maximum_allocation: 100,
      display_order: 0,
    });
    setEditingAssetClass(null);
    setIsModalOpen(false);
  };

  const handleEdit = (assetClass: AssetClass) => {
    setEditingAssetClass(assetClass);
    setFormData({
      name: assetClass.name,
      code: assetClass.code,
      asset_type: assetClass.asset_type,
      defensive_percentage: assetClass.defensive_percentage,
      growth_percentage: assetClass.growth_percentage,
      expected_return: assetClass.expected_return,
      expected_return_low: assetClass.expected_return_low,
      expected_return_high: assetClass.expected_return_high,
      expected_volatility: assetClass.expected_volatility,
      maximum_drawdown: assetClass.maximum_drawdown,
      minimum_allocation: assetClass.minimum_allocation,
      maximum_allocation: assetClass.maximum_allocation,
      tax_rate: assetClass.tax_rate,
      is_pie_eligible: assetClass.is_pie_eligible,
      color_code: assetClass.color_code,
      display_order: assetClass.display_order,
      is_active: assetClass.is_active,
      is_default: assetClass.is_default,
      description: assetClass.description,
      benchmark_index: assetClass.benchmark_index,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate defensive + growth = 100
    const total = formData.defensive_percentage! + formData.growth_percentage!;
    if (Math.abs(total - 100) > 0.01) {
      alert(`Defensive and growth percentages must sum to 100% (currently ${total}%)`);
      return;
    }

    if (editingAssetClass) {
      updateMutation.mutate({ id: editingAssetClass.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: number) => {
    if (window.confirm('Are you sure you want to delete this asset class?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleSeedDefaults = async () => {
    if (window.confirm('This will create 16 default asset classes from the old FinPro system. Continue?')) {
      try {
        const response = await apiClient.post('/investments/asset-classes/seed-defaults');
        alert(response.data.message);
        queryClient.invalidateQueries({ queryKey: ['assetClasses'] });
      } catch (error: any) {
        alert(error.response?.data?.detail || 'Failed to seed asset classes');
      }
    }
  };

  const assetTypeLabels = {
    cash: 'Cash',
    fixed_interest: 'Fixed Interest',
    property: 'Property',
    equity_nz: 'NZ Equities',
    equity_aust: 'Australian Equities',
    equity_intl: 'International Equities',
    alternative: 'Alternative',
    commodity: 'Commodity',
    other: 'Other',
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Asset Classes...</p>
        </div>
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
              Asset Classes
            </h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Define asset classes with their defensive/growth characteristics and expected returns
            </p>
          </div>

          {/* Action Buttons */}
          <div className="text-center space-x-4">
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 transform hover:scale-105"
            >
              <Plus className="mr-3" size={20} />
              Add Asset Class
            </button>
            <button
              onClick={handleSeedDefaults}
              className="inline-flex items-center px-8 py-3 bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-xl shadow-lg hover:from-green-700 hover:to-teal-700 transition-all duration-200 transform hover:scale-105"
            >
              <Database className="mr-3" size={20} />
              Import Default Asset Classes
            </button>
          </div>

          {/* Asset Classes Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {assetClasses?.map((assetClass) => (
              <div key={assetClass.id} className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 border border-white/20">
                <div className="p-6">
                  {/* Header */}
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <div className="flex items-center mb-2">
                        {assetClass.color_code && (
                          <div 
                            className="w-4 h-4 rounded-full mr-3 border-2 border-white shadow-sm"
                            style={{ backgroundColor: assetClass.color_code }}
                          />
                        )}
                        <h3 className="text-lg font-semibold text-gray-900">{assetClass.name}</h3>
                      </div>
                      <p className="text-sm text-gray-600 font-medium">{assetClass.code}</p>
                      <p className="text-xs text-gray-500 mt-1">{assetTypeLabels[assetClass.asset_type]}</p>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEdit(assetClass)}
                        className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(assetClass.id)}
                        className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Defensive/Growth Split */}
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium text-gray-700">Asset Split</span>
                      <div className="flex items-center space-x-4">
                        <span className="text-xs font-medium text-blue-600">
                          {assetClass.defensive_percentage.toFixed(1)}% Defensive
                        </span>
                        <span className="text-xs font-medium text-green-600">
                          {assetClass.growth_percentage.toFixed(1)}% Growth
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full transition-all duration-300"
                        style={{ 
                          background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${assetClass.defensive_percentage}%, #10b981 ${assetClass.defensive_percentage}%, #10b981 100%)`
                        }}
                      />
                    </div>
                  </div>

                  {/* Expected Return */}
                  <div className="mb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-700">Expected Return</span>
                      <span className="text-lg font-bold text-purple-600">
                        {assetClass.expected_return.toFixed(2)}%
                      </span>
                    </div>
                  </div>

                  {/* Status and Features */}
                  <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          assetClass.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {assetClass.is_active ? 'Active' : 'Inactive'}
                      </span>
                      {assetClass.is_pie_eligible && (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                          PIE Eligible
                        </span>
                      )}
                      {assetClass.is_default && (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                          Default
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  {assetClass.description && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <p className="text-xs text-gray-600 line-clamp-2">{assetClass.description}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Empty State */}
          {assetClasses?.length === 0 && (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">💼</div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No Asset Classes Found</h3>
              <p className="text-gray-600 mb-6">Get started by creating your first asset class or importing defaults</p>
              <div className="space-x-4">
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200"
                >
                  <Plus className="mr-2" size={20} />
                  Create Asset Class
                </button>
                <button
                  onClick={handleSeedDefaults}
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-xl shadow-lg hover:from-green-700 hover:to-teal-700 transition-all duration-200"
                >
                  <Database className="mr-2" size={20} />
                  Import Default Asset Classes
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">
                {editingAssetClass ? 'Edit Asset Class' : 'Add Asset Class'}
              </h3>
              <p className="text-blue-100 mt-1">
                Configure the asset class characteristics and risk profile
              </p>
            </div>
            <div className="p-6">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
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
                      Code <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                      maxLength={20}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Asset Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.asset_type}
                    onChange={(e) => setFormData({ ...formData, asset_type: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    {Object.entries(assetTypeLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Defensive/Growth Split */}
                <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-6 rounded-xl border border-blue-200">
                  <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <Info className="mr-3 text-blue-600" size={20} />
                    Defensive/Growth Split
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Defensive % <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        value={formData.defensive_percentage}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setFormData({ 
                            ...formData, 
                            defensive_percentage: val,
                            growth_percentage: 100 - val
                          });
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                        min="0"
                        max="100"
                        step="0.1"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Growth % <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        value={formData.growth_percentage}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setFormData({ 
                            ...formData, 
                            growth_percentage: val,
                            defensive_percentage: 100 - val
                          });
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                        min="0"
                        max="100"
                        step="0.1"
                      />
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium text-gray-700">Total Allocation</span>
                      <span className={`text-lg font-bold ${
                        Math.abs((formData.defensive_percentage! + formData.growth_percentage!) - 100) < 0.01 
                          ? 'text-green-600' 
                          : 'text-red-600'
                      }`}>
                        {(formData.defensive_percentage! + formData.growth_percentage!).toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div 
                        className="bg-gradient-to-r from-blue-500 to-green-500 h-3 rounded-full transition-all duration-300"
                        style={{ 
                          background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${formData.defensive_percentage}%, #10b981 ${formData.defensive_percentage}%, #10b981 100%)`
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Expected Return % <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData.expected_return}
                    onChange={(e) => setFormData({ ...formData, expected_return: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                    step="0.01"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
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
                      checked={formData.is_pie_eligible}
                      onChange={(e) => setFormData({ ...formData, is_pie_eligible: e.target.checked })}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">PIE Eligible</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.is_default || false}
                      onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">Default</span>
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description || ''}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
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
                    {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Asset Class'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssetClassManagement;