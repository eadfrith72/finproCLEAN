import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Eye, Plus } from 'lucide-react';
import IncomeDetailModal from './IncomeDetailModal';
import { clientApi } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

interface IncomeStream {
  id: number;
  description: string;
  income_type: string;
  frequency: string;
  current_amount: number;
  future_amount: number | null;
  retired_amount: number | null;
  inflation_adjusted: string;
  client_id: number;
  family_member_id: number | null;
  family_member?: {
    id: number;
    first_name: string;
    last_name: string;
  };
  [key: string]: any;
}


interface IncomeStreamsProps {
  clientId: number;
  onDataChange?: () => void;
}

export default function IncomeStreams({ clientId, onDataChange }: IncomeStreamsProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedIncome, setSelectedIncome] = useState<IncomeStream | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Fetch income streams
  const { data: incomeStreams = [], isLoading } = useQuery({
    queryKey: ['income-streams', clientId],
    queryFn: () => clientApi.getIncomeStreams(clientId).then(res => res.data),
    enabled: !!clientId
  });

  // Fetch family members for association
  const { data: familyMembers = [] } = useQuery({
    queryKey: ['family-members', clientId],
    queryFn: () => clientApi.getFamilyMembers(clientId).then(res => res.data),
    enabled: !!clientId
  });

  // Create/Update mutation
  const saveIncomeMutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditing && selectedIncome) {
        return clientApi.updateIncomeStream(clientId, selectedIncome.id, data);
      } else {
        return clientApi.createIncomeStream(clientId, data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['income-streams', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-summary', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      setShowDetailModal(false);
      setSelectedIncome(null);
      setIsEditing(false);
      showToast(isEditing ? 'Income updated successfully!' : 'Income added successfully!', 'success');
      onDataChange?.();
    },
    onError: (error: any) => {
      console.error('Error saving income:', error.response?.data);
      let errorMessage = 'Failed to save income';
      
      if (error.response?.data?.detail) {
        // Handle both string and array of errors
        if (typeof error.response.data.detail === 'string') {
          errorMessage = error.response.data.detail;
        } else if (Array.isArray(error.response.data.detail)) {
          // Handle validation errors array
          errorMessage = error.response.data.detail
            .map((err: any) => err.msg || err.message || 'Validation error')
            .join(', ');
        } else if (typeof error.response.data.detail === 'object') {
          // Handle single validation error object
          errorMessage = error.response.data.detail.msg || error.response.data.detail.message || 'Validation error';
        }
      }
      
      showToast(errorMessage, 'error');
    }
  });


  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return clientApi.deleteIncomeStream(clientId, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['income-streams', clientId] });
      queryClient.invalidateQueries({ queryKey: ['retirement-summary', clientId] });
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      showToast('Income deleted successfully!', 'success');
      onDataChange?.();
    },
    onError: (error: any) => {
      console.error('Error deleting income:', error.response?.data);
      let errorMessage = 'Failed to delete income';
      
      if (error.response?.data?.detail) {
        // Handle both string and array of errors
        if (typeof error.response.data.detail === 'string') {
          errorMessage = error.response.data.detail;
        } else if (Array.isArray(error.response.data.detail)) {
          // Handle validation errors array
          errorMessage = error.response.data.detail
            .map((err: any) => err.msg || err.message || 'Validation error')
            .join(', ');
        } else if (typeof error.response.data.detail === 'object') {
          // Handle single validation error object
          errorMessage = error.response.data.detail.msg || error.response.data.detail.message || 'Validation error';
        }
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

  const handleAddIncome = () => {
    setSelectedIncome(null);
    setIsEditing(false);
    setShowDetailModal(true);
  };

  const handleEdit = (stream: IncomeStream) => {
    setSelectedIncome(stream);
    setIsEditing(true);
    setShowDetailModal(true);
  };

  const handleSaveIncome = (data: any) => {
    saveIncomeMutation.mutate(data);
  };

  const handleDelete = (stream: IncomeStream) => {
    if (window.confirm(`Are you sure you want to delete "${stream.description}"?`)) {
      deleteMutation.mutate(stream.id);
    }
  };

  const getAnnualAmount = (amount: number, frequency: string) => {
    const multipliers: Record<string, number> = {
      weekly: 52,
      fortnightly: 26,
      monthly: 12,
      quarterly: 4,
      annually: 1
    };
    return amount * (multipliers[frequency] || 1);
  };

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
          Loading income streams...
        </div>
      </div>
    );
  }

  const totalAnnualIncome = incomeStreams.reduce((sum, stream) => 
    sum + getAnnualAmount(stream.current_amount, stream.frequency), 0
  );

  // Group income streams by family member
  const groupedIncomeStreams = incomeStreams.reduce((groups: any, stream: IncomeStream) => {
    const key = stream.family_member_id || 'household';
    if (!groups[key]) {
      groups[key] = {
        member: stream.family_member || null,
        streams: [],
        total: 0
      };
    }
    groups[key].streams.push(stream);
    groups[key].total += getAnnualAmount(stream.current_amount, stream.frequency);
    return groups;
  }, {});

  // Income stream card component
  const IncomeStreamCard = ({ stream, onEdit, onDelete, onView }: any) => (
    <div className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors duration-200">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h4 className="font-semibold text-gray-900">{stream.description}</h4>
            <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full capitalize">
              {stream.income_type}
            </span>
            {stream.inflation_adjusted === 'yes' && (
              <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                +CPI
              </span>
            )}
          </div>
          
          <div className="text-sm text-gray-600 mb-3">
            <span className="capitalize">{stream.frequency}</span>
          </div>
          
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="text-center">
              <div className="text-xs font-medium text-gray-600 mb-1">Current</div>
              <div className="font-semibold text-gray-900">
                {formatCurrency(stream.current_amount)}
              </div>
              <div className="text-xs text-gray-500">
                {formatCurrency(getAnnualAmount(stream.current_amount, stream.frequency))} annually
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-xs font-medium text-gray-600 mb-1">After Advice</div>
              <div className="font-semibold text-gray-900">
                {stream.future_amount ? formatCurrency(stream.future_amount) : '—'}
              </div>
              <div className="text-xs text-gray-500">
                {stream.future_amount 
                  ? `${formatCurrency(getAnnualAmount(stream.future_amount, stream.frequency))} annually`
                  : 'Not set'
                }
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-xs font-medium text-gray-600 mb-1">Retired</div>
              <div className="font-semibold text-gray-900">
                {stream.retired_amount ? formatCurrency(stream.retired_amount) : '—'}
              </div>
              <div className="text-xs text-gray-500">
                {stream.retired_amount 
                  ? `${formatCurrency(getAnnualAmount(stream.retired_amount, stream.frequency))} annually`
                  : 'Not set'
                }
              </div>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2 ml-4">
          <button
            onClick={() => onView(stream)}
            className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors duration-200"
            title="View Details"
          >
            <Eye size={16} />
          </button>
          <button
            onClick={() => onEdit(stream)}
            className="p-2 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors duration-200"
            title="Edit Income"
          >
            ✏️
          </button>
          <button
            onClick={() => onDelete(stream)}
            className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
            title="Delete Income"
            disabled={deleteMutation.isPending}
          >
            🗑️
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 border-b border-gray-100">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xl font-bold text-gray-900 mb-1">💰 Income Streams</h3>
              <p className="text-sm text-gray-600">
                Total Annual Income: {formatCurrency(totalAnnualIncome)}
              </p>
            </div>
            <button
              onClick={handleAddIncome}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors duration-200 flex items-center gap-2"
            >
              <Plus size={16} />
              Add Income
            </button>
          </div>
        </div>


        <div className="p-6">
          {incomeStreams.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-gray-400 text-6xl mb-4">💰</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Income Streams</h3>
              <p className="text-gray-500 mb-4">Add your first income stream to get started</p>
              <button
                onClick={handleAddIncome}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors duration-200"
              >
                Add Income Stream
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Household Income */}
              {groupedIncomeStreams['household'] && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center justify-between">
                    <span>🏠 Household Income</span>
                    <span className="text-green-600">{formatCurrency(groupedIncomeStreams['household'].total)} p.a.</span>
                  </h4>
                  <div className="space-y-3">
                    {groupedIncomeStreams['household'].streams.map((stream: IncomeStream) => (
                      <IncomeStreamCard 
                        key={stream.id} 
                        stream={stream} 
                        onEdit={handleEdit} 
                        onDelete={handleDelete} 
                        onView={(stream: IncomeStream) => {
                          setSelectedIncome(stream);
                          setIsEditing(false);
                          setShowDetailModal(true);
                        }} 
                      />
                    ))}
                  </div>
                </div>
              )}
              
              {/* Family Member Income */}
              {Object.entries(groupedIncomeStreams)
                .filter(([key]) => key !== 'household')
                .map(([memberId, group]: [string, any]) => (
                  <div key={memberId}>
                    <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center justify-between">
                      <span>👤 {group.member ? `${group.member.first_name} ${group.member.last_name}` : 'Unknown Member'}</span>
                      <span className="text-green-600">{formatCurrency(group.total)} p.a.</span>
                    </h4>
                    <div className="space-y-3">
                      {group.streams.map((stream: IncomeStream) => (
                        <IncomeStreamCard 
                          key={stream.id} 
                          stream={stream} 
                          onEdit={handleEdit} 
                          onDelete={handleDelete} 
                          onView={(stream: IncomeStream) => {
                            setSelectedIncome(stream);
                            setIsEditing(false);
                            setShowDetailModal(true);
                          }} 
                        />
                      ))}
                    </div>
                  </div>
                ))
              }
            </div>
          )}
        </div>

        {incomeStreams.length > 0 && (
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 border-t border-gray-100">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-xs font-medium text-gray-600 mb-1">Employment</div>
                <div className="text-lg font-bold text-gray-900">
                  {formatCurrency(
                    incomeStreams
                      .filter((s: IncomeStream) => s.income_type === 'employment')
                      .reduce((sum, s) => sum + getAnnualAmount(s.current_amount, s.frequency), 0)
                  )}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs font-medium text-gray-600 mb-1">Investment</div>
                <div className="text-lg font-bold text-gray-900">
                  {formatCurrency(
                    incomeStreams
                      .filter((s: IncomeStream) => s.income_type === 'investment')
                      .reduce((sum, s) => sum + getAnnualAmount(s.current_amount, s.frequency), 0)
                  )}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs font-medium text-gray-600 mb-1">Other</div>
                <div className="text-lg font-bold text-gray-900">
                  {formatCurrency(
                    incomeStreams
                      .filter((s: IncomeStream) => !['employment', 'investment'].includes(s.income_type))
                      .reduce((sum, s) => sum + getAnnualAmount(s.current_amount, s.frequency), 0)
                  )}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs font-medium text-gray-600 mb-1">Total Annual</div>
                <div className="text-lg font-bold text-green-600">
                  {formatCurrency(totalAnnualIncome)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      
      <IncomeDetailModal
        isOpen={showDetailModal}
        onClose={() => {
          setShowDetailModal(false);
          setSelectedIncome(null);
          setIsEditing(false);
        }}
        income={selectedIncome}
        clientId={clientId}
        onSave={handleSaveIncome}
      />
    </>
  );
}