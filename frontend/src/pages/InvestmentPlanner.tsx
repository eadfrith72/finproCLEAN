import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Plus, Search, PieChart, TrendingUp, Calculator } from 'lucide-react';
import { clientPortfoliosApi } from '../api/clientPortfolios';
import type { ClientPortfolio, ClientInvestmentHolding } from '../api/clientPortfolios';
import { clientsApi } from '../api/clients';
import { investmentApi } from '../api/investments';
import CurrentPortfolioPanel from '../components/CurrentPortfolioPanel';
import AdvisedPortfolioPanel from '../components/AdvisedPortfolioPanel';
import { useToast } from '../contexts/ToastContext';

const InvestmentPlanner: React.FC = () => {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  
  const [currentPortfolio, setCurrentPortfolio] = useState<ClientPortfolio | null>(null);
  const [advisedPortfolio, setAdvisedPortfolio] = useState<ClientPortfolio | null>(null);
  const [sessionName, setSessionName] = useState('');

  // Fetch client details
  const { data: client } = useQuery({
    queryKey: ['client', clientId],
    queryFn: () => clientsApi.getById(Number(clientId)).then(res => res.data),
    enabled: !!clientId,
  });

  // Fetch existing portfolios
  const { data: portfolios, isLoading: portfoliosLoading } = useQuery({
    queryKey: ['clientPortfolios', clientId],
    queryFn: () => clientPortfoliosApi.getClientPortfolios(Number(clientId)).then(res => res.data),
    enabled: !!clientId,
  });

  // Initialize portfolios when data loads
  useEffect(() => {
    if (portfolios) {
      const current = portfolios.find((p: ClientPortfolio) => p.portfolio_type === 'CURRENT');
      const advised = portfolios.find((p: ClientPortfolio) => p.portfolio_type === 'ADVISED');
      
      setCurrentPortfolio(current || null);
      setAdvisedPortfolio(advised || null);
    }
  }, [portfolios]);

  // Create portfolio mutation
  const createPortfolioMutation = useMutation({
    mutationFn: (data: { type: 'CURRENT' | 'ADVISED'; name: string }) =>
      clientPortfoliosApi.createClientPortfolio(Number(clientId), {
        name: data.name,
        portfolio_type: data.type,
        total_value: 0,
        available_cash: 0,
        cash_in: 0,
        cash_out: 0,
        fees: 0,
        status: 'DRAFT'
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clientPortfolios', clientId] });
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to create portfolio', 'error');
    },
  });

  // Save session mutation
  const saveSessionMutation = useMutation({
    mutationFn: (data: any) =>
      clientPortfoliosApi.createPlanningSession(Number(clientId), data),
    onSuccess: () => {
      showToast('Investment planning session saved successfully', 'success');
      navigate(`/clients/${clientId}`);
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to save session', 'error');
    },
  });

  const handleCreateCurrentPortfolio = () => {
    createPortfolioMutation.mutate({
      type: 'CURRENT',
      name: `${client?.first_name} ${client?.last_name} - Current Portfolio`
    });
  };

  const handleCreateAdvisedPortfolio = () => {
    createPortfolioMutation.mutate({
      type: 'ADVISED',
      name: `${client?.first_name} ${client?.last_name} - Advised Portfolio`
    });
  };

  const handleSaveSession = () => {
    if (!currentPortfolio && !advisedPortfolio) {
      showToast('Please create at least one portfolio before saving', 'warning');
      return;
    }

    saveSessionMutation.mutate({
      session_name: sessionName || `Investment Planning - ${new Date().toLocaleDateString()}`,
      current_portfolio_id: currentPortfolio?.id,
      advised_portfolio_id: advisedPortfolio?.id,
      session_notes: `Investment planning session for ${client?.first_name} ${client?.last_name}`,
    });
  };

  if (portfoliosLoading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading investment planner...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate(`/clients/${clientId}`)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft size={20} />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Investment Planner</h1>
                <p className="text-gray-600 mt-1">
                  {client ? `${client.first_name} ${client.last_name}` : 'Loading client...'}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <input
                type="text"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                placeholder="Session name (optional)"
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleSaveSession}
                disabled={saveSessionMutation.isPending}
                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-200 flex items-center"
              >
                <Save className="mr-2" size={18} />
                {saveSessionMutation.isPending ? 'Saving...' : 'Save Session'}
              </button>
            </div>
          </div>
        </div>

        {/* Two-Panel Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Panel - Current Portfolio */}
          <div className="space-y-6">
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                  <PieChart className="mr-3 text-blue-600" size={24} />
                  Current Portfolio (NZ$)
                </h2>
                {!currentPortfolio && (
                  <button
                    onClick={handleCreateCurrentPortfolio}
                    disabled={createPortfolioMutation.isPending}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center"
                  >
                    <Plus className="mr-2" size={16} />
                    Create Current Portfolio
                  </button>
                )}
              </div>

              {currentPortfolio ? (
                <CurrentPortfolioPanel 
                  portfolio={currentPortfolio}
                  clientId={Number(clientId)}
                  onUpdate={() => queryClient.invalidateQueries({ queryKey: ['clientPortfolios', clientId] })}
                />
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <Calculator size={48} className="mx-auto mb-4 opacity-50" />
                  <p className="text-lg mb-2">No current portfolio created</p>
                  <p className="text-sm">Click "Create Current Portfolio" to start capturing the client's existing investments</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Advised Portfolio */}
          <div className="space-y-6">
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                  <TrendingUp className="mr-3 text-purple-600" size={24} />
                  Advised Portfolio (NZ$)
                </h2>
                {!advisedPortfolio && (
                  <div className="flex space-x-2">
                    <button
                      onClick={handleCreateAdvisedPortfolio}
                      disabled={createPortfolioMutation.isPending}
                      className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors flex items-center"
                    >
                      <Plus className="mr-2" size={16} />
                      Custom
                    </button>
                  </div>
                )}
              </div>

              {advisedPortfolio ? (
                <AdvisedPortfolioPanel 
                  portfolio={advisedPortfolio}
                  currentPortfolio={currentPortfolio}
                  clientId={Number(clientId)}
                  onUpdate={() => queryClient.invalidateQueries({ queryKey: ['clientPortfolios', clientId] })}
                />
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <TrendingUp size={48} className="mx-auto mb-4 opacity-50" />
                  <p className="text-lg mb-2">Start building advised portfolio</p>
                  <p className="text-sm mb-4">Choose to use a model portfolio or create a custom allocation</p>
                  <div className="flex justify-center space-x-4">
                    <div className="text-center">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                        <PieChart size={24} className="text-blue-600" />
                      </div>
                      <p className="text-sm font-medium">Model Portfolio</p>
                      <p className="text-xs text-gray-500">Use predefined allocation</p>
                    </div>
                    <div className="text-center">
                      <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                        <Calculator size={24} className="text-orange-600" />
                      </div>
                      <p className="text-sm font-medium">Custom</p>
                      <p className="text-xs text-gray-500">Build from scratch</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvestmentPlanner;