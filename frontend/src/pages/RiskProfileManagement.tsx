import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Info, PieChart, TrendingUp, AlertTriangle } from 'lucide-react';
import { apiClient } from '../api/client';
import { investmentApi } from '../api/investments';
import type { AssetClass } from '../api/investments';

interface RiskProfile {
  id: number;
  name: string;
  description: string;
  risk_profile_enum: string;
  low_returns: number;
  target_returns: number;
  high_returns: number;
  min_score: number | null;
  max_score: number | null;
  is_default: boolean;
  is_active: boolean;
  volatility_rating: number;
  max_drawdown: number;
  color_code: string;
  portfolio_type?: string;
  recommended_min_years?: number;
  expected_loss_1_year_in?: number;
  variation_over_long_term?: number;
  asset_allocation?: Record<string, number>;
}

interface RiskProfileFormData {
  name: string;
  description: string;
  low_returns: number;
  target_returns: number;
  high_returns: number;
  volatility_rating: number;
  max_drawdown: number;
  min_score: number | null;
  max_score: number | null;
  color_code: string;
  portfolio_type: string;
  recommended_min_years: number;
  expected_loss_1_year_in: number;
  variation_over_long_term: number;
  asset_allocation: Record<string, number>;
}

const RiskProfileManagement: React.FC = () => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<RiskProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'basic' | 'risk' | 'allocation'>('basic');
  
  const defaultFormData: RiskProfileFormData = {
    name: '',
    description: '',
    low_returns: 0,
    target_returns: 0,
    high_returns: 0,
    volatility_rating: 5,
    max_drawdown: 10,
    min_score: null,
    max_score: null,
    color_code: '#3b82f6',
    portfolio_type: 'Low Risk',
    recommended_min_years: 3,
    expected_loss_1_year_in: 10,
    variation_over_long_term: 0.1,
    asset_allocation: {}
  };
  
  const [formData, setFormData] = useState<RiskProfileFormData>(defaultFormData);

  // Fetch risk profiles
  const { data: riskProfiles, isLoading } = useQuery({
    queryKey: ['riskProfiles'],
    queryFn: async () => {
      const response = await apiClient.get('/risk/profiles');
      return response.data;
    },
  });

  // Fetch asset classes for allocation
  const { data: assetClasses } = useQuery({
    queryKey: ['assetClasses'],
    queryFn: async () => {
      const response = await investmentApi.getAssetClasses({ is_active: true });
      return response.data;
    },
  });

  // Initialize asset allocation when asset classes load
  useEffect(() => {
    if (assetClasses && Object.keys(formData.asset_allocation).length === 0) {
      const initialAllocation: Record<string, number> = {};
      assetClasses.forEach(ac => {
        initialAllocation[ac.id.toString()] = 0;
      });
      setFormData(prev => ({ ...prev, asset_allocation: initialAllocation }));
    }
  }, [assetClasses]);

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: RiskProfileFormData) => {
      const response = await apiClient.post('/risk/profiles', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riskProfiles'] });
      alert('Risk profile created successfully');
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to create risk profile');
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<RiskProfileFormData> }) => {
      const response = await apiClient.put(`/risk/profiles/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riskProfiles'] });
      alert('Risk profile updated successfully');
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to update risk profile');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/risk/profiles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riskProfiles'] });
      alert('Risk profile deleted successfully');
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to delete risk profile');
    },
  });

  const resetForm = () => {
    setFormData(defaultFormData);
    setEditingProfile(null);
    setIsModalOpen(false);
    setActiveTab('basic');
  };

  const handleEdit = (profile: RiskProfile) => {
    setEditingProfile(profile);
    
    // Build asset allocation from existing data
    const allocation: Record<string, number> = {};
    if (assetClasses) {
      assetClasses.forEach(ac => {
        allocation[ac.id.toString()] = profile.asset_allocation?.[ac.id.toString()] || 0;
      });
    }
    
    setFormData({
      name: profile.name,
      description: profile.description || '',
      low_returns: profile.low_returns,
      target_returns: profile.target_returns,
      high_returns: profile.high_returns || profile.target_returns * 1.5,
      volatility_rating: profile.volatility_rating || 5,
      max_drawdown: profile.max_drawdown || 10,
      min_score: profile.min_score,
      max_score: profile.max_score,
      color_code: profile.color_code || '#3b82f6',
      portfolio_type: profile.portfolio_type || 'Balanced',
      recommended_min_years: profile.recommended_min_years || 5,
      expected_loss_1_year_in: profile.expected_loss_1_year_in || 10,
      variation_over_long_term: profile.variation_over_long_term || 0.1,
      asset_allocation: allocation
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate total allocation
    const totalAllocation = Object.values(formData.asset_allocation).reduce((sum, val) => sum + val, 0);
    if (Math.abs(totalAllocation - 100) > 0.01) {
      alert(`Asset allocation must sum to 100% (currently ${totalAllocation.toFixed(1)}%)`);
      return;
    }
    
    if (editingProfile) {
      updateMutation.mutate({ id: editingProfile.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: number) => {
    if (window.confirm('Are you sure you want to delete this risk profile?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleAllocationChange = (assetClassId: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    setFormData(prev => ({
      ...prev,
      asset_allocation: {
        ...prev.asset_allocation,
        [assetClassId]: numValue
      }
    }));
  };

  const getTotalAllocation = () => {
    return Object.values(formData.asset_allocation).reduce((sum, val) => sum + val, 0);
  };

  const getDefensiveAllocation = () => {
    if (!assetClasses) return 0;
    let defensive = 0;
    Object.entries(formData.asset_allocation).forEach(([id, allocation]) => {
      const assetClass = assetClasses.find(ac => ac.id.toString() === id);
      if (assetClass && allocation > 0) {
        defensive += (allocation * assetClass.defensive_percentage) / 100;
      }
    });
    return defensive;
  };

  const getGrowthAllocation = () => {
    return 100 - getDefensiveAllocation();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Risk Profiles...</p>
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
              Risk Profiles
            </h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Define risk profiles with asset allocations and return expectations
            </p>
          </div>

          {/* Action Button */}
          <div className="text-center">
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 transform hover:scale-105"
            >
              <Plus className="mr-3" size={20} />
              Add Risk Profile
            </button>
          </div>

          {/* Risk Profiles Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {riskProfiles?.map((profile: RiskProfile) => (
              <div key={profile.id} className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 border border-white/20">
                <div className="p-6">
                  {/* Header */}
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{profile.name}</h3>
                      <p className="text-sm text-gray-600 mt-1">{profile.portfolio_type || 'Not specified'}</p>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEdit(profile)}
                        className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(profile.id)}
                        className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Returns */}
                  <div className="space-y-3 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-700">Target Return</span>
                      <span className="text-lg font-bold text-purple-600">{profile.target_returns}%</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Range: {profile.low_returns}% - {profile.high_returns || profile.target_returns * 1.5}%
                    </div>
                  </div>

                  {/* Risk Metrics */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="bg-gray-50 rounded-lg p-2">
                      <div className="text-xs text-gray-600">Volatility</div>
                      <div className="font-semibold text-gray-900">{profile.volatility_rating || 5}/10</div>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-2">
                      <div className="text-xs text-gray-600">Max Drawdown</div>
                      <div className="font-semibold text-gray-900">{profile.max_drawdown || 10}%</div>
                    </div>
                  </div>

                  {/* Allocation Summary */}
                  {profile.asset_allocation && Object.keys(profile.asset_allocation).length > 0 && (
                    <div className="border-t pt-3">
                      <div className="flex items-center text-xs text-gray-600 mb-2">
                        <PieChart size={14} className="mr-1" />
                        Asset Allocation Set
                      </div>
                    </div>
                  )}

                  {/* Status */}
                  <div className="flex items-center justify-between mt-4">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      profile.is_active 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {profile.is_active ? 'Active' : 'Inactive'}
                    </span>
                    {profile.is_default && (
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                        Default
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Empty State */}
          {riskProfiles?.length === 0 && (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">📊</div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No Risk Profiles Found</h3>
              <p className="text-gray-600 mb-6">Get started by creating your first risk profile</p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200"
              >
                <Plus className="mr-2" size={20} />
                Create Risk Profile
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">
                {editingProfile ? 'Edit Risk Profile' : 'Add Risk Profile'}
              </h3>
              <p className="text-blue-100 mt-1">
                Configure risk profile characteristics and asset allocation
              </p>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-200">
              <button
                onClick={() => setActiveTab('basic')}
                className={`px-6 py-3 font-medium ${
                  activeTab === 'basic'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Basic Information
              </button>
              <button
                onClick={() => setActiveTab('risk')}
                className={`px-6 py-3 font-medium ${
                  activeTab === 'risk'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Risk Characteristics
              </button>
              <button
                onClick={() => setActiveTab('allocation')}
                className={`px-6 py-3 font-medium ${
                  activeTab === 'allocation'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Asset Allocation
              </button>
            </div>

            <div className="p-6">
              <form onSubmit={handleSubmit}>
                {/* Basic Information Tab */}
                {activeTab === 'basic' && (
                  <div className="space-y-6">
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
                          Portfolio Type
                        </label>
                        <select
                          value={formData.portfolio_type}
                          onChange={(e) => setFormData({ ...formData, portfolio_type: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="Low Risk">Low Risk</option>
                          <option value="Conservative">Conservative</option>
                          <option value="Balanced">Balanced</option>
                          <option value="Growth">Growth</option>
                          <option value="High Growth">High Growth</option>
                          <option value="Aggressive">Aggressive</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Description
                      </label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows={3}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Low Return % <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          value={formData.low_returns}
                          onChange={(e) => setFormData({ ...formData, low_returns: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          required
                          step="0.1"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Target Return % <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          value={formData.target_returns}
                          onChange={(e) => setFormData({ ...formData, target_returns: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          required
                          step="0.1"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          High Return %
                        </label>
                        <input
                          type="number"
                          value={formData.high_returns}
                          onChange={(e) => setFormData({ ...formData, high_returns: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          step="0.1"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Risk Characteristics Tab */}
                {activeTab === 'risk' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Volatility Rating (1-10)
                        </label>
                        <input
                          type="number"
                          value={formData.volatility_rating}
                          onChange={(e) => setFormData({ ...formData, volatility_rating: parseInt(e.target.value) || 5 })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          min="1"
                          max="10"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Max Drawdown %
                        </label>
                        <input
                          type="number"
                          value={formData.max_drawdown}
                          onChange={(e) => setFormData({ ...formData, max_drawdown: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          step="0.1"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Recommended Min Years
                        </label>
                        <input
                          type="number"
                          value={formData.recommended_min_years}
                          onChange={(e) => setFormData({ ...formData, recommended_min_years: parseInt(e.target.value) || 3 })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          min="1"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Expected Loss 1 Year In
                        </label>
                        <input
                          type="number"
                          value={formData.expected_loss_1_year_in}
                          onChange={(e) => setFormData({ ...formData, expected_loss_1_year_in: parseInt(e.target.value) || 10 })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          min="1"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Variation Over Long Term %
                      </label>
                      <input
                        type="number"
                        value={formData.variation_over_long_term}
                        onChange={(e) => setFormData({ ...formData, variation_over_long_term: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                      />
                    </div>
                  </div>
                )}

                {/* Asset Allocation Tab */}
                {activeTab === 'allocation' && (
                  <div className="space-y-6">
                    {/* Allocation Summary */}
                    <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-6 rounded-xl border border-blue-200">
                      <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                        <PieChart className="mr-3 text-blue-600" size={20} />
                        Allocation Summary
                      </h4>
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <div className="text-sm text-gray-600">Total Allocation</div>
                          <div className={`text-2xl font-bold ${
                            Math.abs(getTotalAllocation() - 100) < 0.01 ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {getTotalAllocation().toFixed(1)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Defensive</div>
                          <div className="text-2xl font-bold text-blue-600">
                            {getDefensiveAllocation().toFixed(1)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Growth</div>
                          <div className="text-2xl font-bold text-green-600">
                            {getGrowthAllocation().toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Asset Class Allocations */}
                    <div className="space-y-3">
                      <h4 className="font-semibold text-gray-800">Asset Class Allocations</h4>
                      {assetClasses?.map((assetClass) => (
                        <div key={assetClass.id} className="flex items-center space-x-4">
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-sm font-medium text-gray-700">
                                {assetClass.name}
                              </label>
                              <span className="text-xs text-gray-500">
                                {assetClass.defensive_percentage}% Defensive / {assetClass.growth_percentage}% Growth
                              </span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <input
                                type="range"
                                min="0"
                                max="100"
                                step="0.5"
                                value={formData.asset_allocation[assetClass.id.toString()] || 0}
                                onChange={(e) => handleAllocationChange(assetClass.id.toString(), e.target.value)}
                                className="flex-1"
                              />
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                value={formData.asset_allocation[assetClass.id.toString()] || 0}
                                onChange={(e) => handleAllocationChange(assetClass.id.toString(), e.target.value)}
                                className="w-20 px-2 py-1 border border-gray-300 rounded-md text-sm"
                              />
                              <span className="text-sm text-gray-500">%</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Warning if allocation doesn't sum to 100% */}
                    {Math.abs(getTotalAllocation() - 100) > 0.01 && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start">
                        <AlertTriangle className="text-yellow-600 mr-3 mt-0.5" size={20} />
                        <div>
                          <p className="text-sm font-medium text-yellow-800">
                            Allocation must sum to 100%
                          </p>
                          <p className="text-sm text-yellow-700 mt-1">
                            Current total: {getTotalAllocation().toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Form Actions */}
                <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200 mt-6">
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
                    {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Risk Profile'}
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

export default RiskProfileManagement;