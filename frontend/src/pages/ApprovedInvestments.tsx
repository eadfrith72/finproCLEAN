import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, ExternalLink, Filter, Upload } from 'lucide-react';
import { investmentApi } from '../api/investments';
import type { ApprovedInvestment, ApprovedInvestmentCreate, AssetClass } from '../api/investments';

const ApprovedInvestments: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<ApprovedInvestment | null>(null);
  const [filters, setFilters] = useState({
    asset_class_id: '',
    provider: '',
    product_type: '',
    is_active: 'true',
  });
  const [formData, setFormData] = useState<ApprovedInvestmentCreate>({
    product_name: '',
    provider: '',
    product_type: 'managed_fund',
    is_active: true,
    is_approved: true,
    minimum_investment: 0,
    management_fee: 0,
    performance_fee: 0,
    buy_spread: 0,
    sell_spread: 0,
  });

  // Fetch approved investments
  const { data: investments, isLoading } = useQuery({
    queryKey: ['approvedInvestments', filters],
    queryFn: async () => {
      const params: any = {};
      if (filters.asset_class_id) params.asset_class_id = parseInt(filters.asset_class_id);
      if (filters.provider) params.provider = filters.provider;
      if (filters.product_type) params.product_type = filters.product_type;
      if (filters.is_active) params.is_active = filters.is_active === 'true';
      
      const response = await investmentApi.getApprovedInvestments(params);
      return response.data;
    },
  });

  // Fetch asset classes for dropdown
  const { data: assetClasses } = useQuery({
    queryKey: ['assetClasses'],
    queryFn: async () => {
      const response = await investmentApi.getAssetClasses({ is_active: true });
      return response.data;
    },
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: ApprovedInvestmentCreate) => investmentApi.createApprovedInvestment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvedInvestments'] });
      alert('Investment created successfully');
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to create investment');
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ApprovedInvestmentCreate> }) => 
      investmentApi.updateApprovedInvestment(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvedInvestments'] });
      alert('Investment updated successfully');
      resetForm();
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to update investment');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => investmentApi.deleteApprovedInvestment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvedInvestments'] });
      alert('Investment deleted successfully');
    },
    onError: (error: any) => {
      alert(error.response?.data?.detail || 'Failed to delete investment');
    },
  });

  const resetForm = () => {
    setFormData({
      product_name: '',
      provider: '',
      product_type: 'managed_fund',
      is_active: true,
      is_approved: true,
      minimum_investment: 0,
      management_fee: 0,
      performance_fee: 0,
      buy_spread: 0,
      sell_spread: 0,
    });
    setEditingInvestment(null);
    setIsModalOpen(false);
  };

  const handleEdit = (investment: ApprovedInvestment) => {
    setEditingInvestment(investment);
    setFormData({
      product_name: investment.product_name,
      product_code: investment.product_code,
      provider: investment.provider,
      product_type: investment.product_type,
      asset_class_id: investment.asset_class_id,
      minimum_investment: investment.minimum_investment,
      management_fee: investment.management_fee,
      performance_fee: investment.performance_fee,
      buy_spread: investment.buy_spread,
      sell_spread: investment.sell_spread,
      risk_rating: investment.risk_rating,
      expected_return: investment.expected_return,
      historical_return_1yr: investment.historical_return_1yr,
      historical_return_3yr: investment.historical_return_3yr,
      historical_return_5yr: investment.historical_return_5yr,
      available_platforms: investment.available_platforms,
      research_rating: investment.research_rating,
      research_notes: investment.research_notes,
      is_approved: investment.is_approved,
      is_preferred: investment.is_preferred,
      is_active: investment.is_active,
      fact_sheet_url: investment.fact_sheet_url,
      pds_url: investment.pds_url,
      notes: investment.notes,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingInvestment) {
      updateMutation.mutate({ id: editingInvestment.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: number) => {
    if (window.confirm('Are you sure you want to delete this investment?')) {
      deleteMutation.mutate(id);
    }
  };

  const productTypes = [
    { value: 'managed_fund', label: 'Managed Fund' },
    { value: 'etf', label: 'ETF' },
    { value: 'direct_equity', label: 'Direct Equity' },
    { value: 'term_deposit', label: 'Term Deposit' },
    { value: 'bond', label: 'Bond' },
    { value: 'property', label: 'Property' },
    { value: 'other', label: 'Other' },
  ];

  const researchRatings = ['Buy', 'Hold', 'Sell', 'Strong Buy', 'Strong Sell'];

  // Get unique providers for filter
  const uniqueProviders = Array.from(new Set(investments?.map(i => i.provider) || [])).sort();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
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
              Approved Investments
            </h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Manage the list of investment products approved for client portfolios
            </p>
          </div>

          {/* Action Buttons */}
          <div className="text-center space-x-4">
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 transform hover:scale-105"
            >
              <Plus className="mr-3" size={20} />
              Add Investment
            </button>
            <button
              onClick={() => navigate('/investment-import')}
              className="inline-flex items-center px-8 py-3 bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-xl shadow-lg hover:from-green-700 hover:to-teal-700 transition-all duration-200 transform hover:scale-105"
            >
              <Upload className="mr-3" size={20} />
              Import from CSV
            </button>
          </div>

          {/* Filters */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6 border border-white/20">
            <div className="flex items-center text-lg font-semibold text-gray-800 mb-4">
              <Filter className="mr-3 text-blue-600" size={20} />
              Filter Investments
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <select
                value={filters.asset_class_id}
                onChange={(e) => setFilters({ ...filters, asset_class_id: e.target.value })}
                className="px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white shadow-sm"
              >
                <option value="">All Asset Classes</option>
                {assetClasses?.map((ac) => (
                  <option key={ac.id} value={ac.id}>
                    {ac.name}
                  </option>
                ))}
              </select>
              <select
                value={filters.provider}
                onChange={(e) => setFilters({ ...filters, provider: e.target.value })}
                className="px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white shadow-sm"
              >
                <option value="">All Providers</option>
                {uniqueProviders.map((provider) => (
                  <option key={provider} value={provider}>
                    {provider}
                  </option>
                ))}
              </select>
              <select
                value={filters.product_type}
                onChange={(e) => setFilters({ ...filters, product_type: e.target.value })}
                className="px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white shadow-sm"
              >
                <option value="">All Product Types</option>
                {productTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <select
                value={filters.is_active}
                onChange={(e) => setFilters({ ...filters, is_active: e.target.value })}
                className="px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white shadow-sm"
              >
                <option value="">All Status</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>

          {/* Investments Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {investments?.map((investment) => (
              <div key={investment.id} className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 border border-white/20">
                <div className="p-6">
                  {/* Header */}
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">{investment.product_name}</h3>
                      <p className="text-sm text-gray-600 font-medium mb-1">{investment.provider}</p>
                      {investment.product_code && (
                        <p className="text-xs text-gray-500">{investment.product_code}</p>
                      )}
                    </div>
                    <div className="flex space-x-2">
                      {investment.fact_sheet_url && (
                        <a
                          href={investment.fact_sheet_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Fact Sheet"
                        >
                          <ExternalLink size={16} />
                        </a>
                      )}
                      <button
                        onClick={() => handleEdit(investment)}
                        className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(investment.id)}
                        className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Product Type & Asset Class */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-700">Product Type</span>
                      <span className="text-sm text-gray-900">
                        {productTypes.find(t => t.value === investment.product_type)?.label}
                      </span>
                    </div>
                    {investment.asset_class && (
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-sm font-medium text-gray-700">Asset Class</span>
                        <span className="text-sm text-blue-600">{investment.asset_class.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Fees Section */}
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium text-gray-700">Management Fee</span>
                      <span className="text-sm font-semibold text-purple-600">
                        {investment.management_fee?.toFixed(2) || '0.00'}%
                      </span>
                    </div>
                    {investment.performance_fee > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-700">Performance Fee</span>
                        <span className="text-sm font-semibold text-orange-600">
                          {investment.performance_fee.toFixed(2)}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Risk & Return */}
                  <div className="mb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-700">Risk Rating</span>
                      <span className="text-sm font-bold text-red-600">
                        {investment.risk_rating ? `${investment.risk_rating}/7` : 'N/A'}
                      </span>
                    </div>
                    {investment.expected_return && (
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-sm font-medium text-gray-700">Expected Return</span>
                        <span className="text-sm font-bold text-green-600">
                          {investment.expected_return.toFixed(2)}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Status and Features */}
                  <div className="flex flex-wrap gap-2 justify-between items-center">
                    <div className="flex flex-wrap gap-2">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          investment.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {investment.is_active ? 'Active' : 'Inactive'}
                      </span>
                      {investment.is_preferred && (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                          Preferred
                        </span>
                      )}
                      {investment.is_approved && (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                          Approved
                        </span>
                      )}
                    </div>
                    {investment.research_rating && (
                      <span className="text-xs font-medium text-gray-600">
                        {investment.research_rating}
                      </span>
                    )}
                  </div>

                  {/* Notes */}
                  {investment.notes && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <p className="text-xs text-gray-600 line-clamp-2">{investment.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
                <h3 className="text-2xl font-bold text-white">
                  {editingInvestment ? 'Edit Investment' : 'Add Investment'}
                </h3>
                <p className="text-blue-100 mt-1">
                  Configure investment product details and characteristics
                </p>
              </div>
              <div className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Product Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.product_name}
                    onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Product Code
                  </label>
                  <input
                    type="text"
                    value={formData.product_code || ''}
                    onChange={(e) => setFormData({ ...formData, product_code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Provider <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.provider}
                    onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Product Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.product_type}
                    onChange={(e) => setFormData({ ...formData, product_type: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    {productTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Asset Class
                  </label>
                  <select
                    value={formData.asset_class_id || ''}
                    onChange={(e) => setFormData({ ...formData, asset_class_id: e.target.value ? parseInt(e.target.value) : undefined })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select asset class</option>
                    {assetClasses?.map((ac) => (
                      <option key={ac.id} value={ac.id}>
                        {ac.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

                  {/* Fees Section */}
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                      💰 Fees & Costs
                    </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Management Fee %
                      </label>
                      <input
                        type="number"
                        value={formData.management_fee || ''}
                        onChange={(e) => setFormData({ ...formData, management_fee: e.target.value ? parseFloat(e.target.value) : undefined })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                        min="0"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Performance Fee %
                      </label>
                      <input
                        type="number"
                        value={formData.performance_fee || ''}
                        onChange={(e) => setFormData({ ...formData, performance_fee: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                        min="0"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Buy Spread %
                      </label>
                      <input
                        type="number"
                        value={formData.buy_spread || ''}
                        onChange={(e) => setFormData({ ...formData, buy_spread: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                        min="0"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Sell Spread %
                      </label>
                      <input
                        type="number"
                        value={formData.sell_spread || ''}
                        onChange={(e) => setFormData({ ...formData, sell_spread: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                        min="0"
                      />
                    </div>
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Minimum Investment
                  </label>
                  <input
                    type="number"
                    value={formData.minimum_investment || ''}
                    onChange={(e) => setFormData({ ...formData, minimum_investment: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    step="0.01"
                    min="0"
                  />
                </div>
              </div>

                  {/* Returns & Risk Section */}
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                      📊 Returns & Risk
                    </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Risk Rating (1-7)
                      </label>
                      <input
                        type="number"
                        value={formData.risk_rating || ''}
                        onChange={(e) => setFormData({ ...formData, risk_rating: e.target.value ? parseInt(e.target.value) : undefined })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        min="1"
                        max="7"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Expected Return %
                      </label>
                      <input
                        type="number"
                        value={formData.expected_return || ''}
                        onChange={(e) => setFormData({ ...formData, expected_return: e.target.value ? parseFloat(e.target.value) : undefined })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        1yr Return %
                      </label>
                      <input
                        type="number"
                        value={formData.historical_return_1yr || ''}
                        onChange={(e) => setFormData({ ...formData, historical_return_1yr: e.target.value ? parseFloat(e.target.value) : undefined })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        3yr Return %
                      </label>
                      <input
                        type="number"
                        value={formData.historical_return_3yr || ''}
                        onChange={(e) => setFormData({ ...formData, historical_return_3yr: e.target.value ? parseFloat(e.target.value) : undefined })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        5yr Return %
                      </label>
                      <input
                        type="number"
                        value={formData.historical_return_5yr || ''}
                        onChange={(e) => setFormData({ ...formData, historical_return_5yr: e.target.value ? parseFloat(e.target.value) : undefined })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        step="0.01"
                      />
                    </div>
                  </div>
                </div>
              </div>

                  {/* Research Section */}
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                      📋 Research & Documents
                    </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Research Rating
                    </label>
                    <select
                      value={formData.research_rating || ''}
                      onChange={(e) => setFormData({ ...formData, research_rating: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select rating</option>
                      {researchRatings.map((rating) => (
                        <option key={rating} value={rating}>
                          {rating}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Available Platforms
                    </label>
                    <input
                      type="text"
                      value={formData.available_platforms?.join(', ') || ''}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        available_platforms: e.target.value ? e.target.value.split(',').map(p => p.trim()) : undefined 
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Aegis, FNZ, Direct"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Fact Sheet URL
                    </label>
                    <input
                      type="url"
                      value={formData.fact_sheet_url || ''}
                      onChange={(e) => setFormData({ ...formData, fact_sheet_url: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      PDS URL
                    </label>
                    <input
                      type="url"
                      value={formData.pds_url || ''}
                      onChange={(e) => setFormData({ ...formData, pds_url: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Research Notes
                  </label>
                  <textarea
                    value={formData.research_notes || ''}
                    onChange={(e) => setFormData({ ...formData, research_notes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                  />
                </div>
              </div>

                  {/* Status Section */}
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                      ⚡ Status
                    </h4>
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
                      checked={formData.is_approved}
                      onChange={(e) => setFormData({ ...formData, is_approved: e.target.checked })}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">Approved</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.is_preferred || false}
                      onChange={(e) => setFormData({ ...formData, is_preferred: e.target.checked })}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">Preferred</span>
                  </label>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes
                </label>
                <textarea
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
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
                      {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Investment'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

export default ApprovedInvestments;