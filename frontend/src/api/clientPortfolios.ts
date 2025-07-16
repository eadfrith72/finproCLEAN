import { apiClient } from './client';

// Types for client portfolios
export interface ClientPortfolio {
  id: number;
  firm_id: number;
  client_id: number;
  name: string;
  portfolio_type: 'CURRENT' | 'ADVISED';
  model_portfolio_id?: number;
  total_value: number;
  available_cash: number;
  cash_in: number;
  cash_out: number;
  fees: number;
  status: 'DRAFT' | 'PROPOSED' | 'APPROVED' | 'ACTIVE' | 'CLOSED';
  portfolio_date?: string;
  investment_timeframe?: number;
  target_amount?: number;
  description?: string;
  adviser_notes?: string;
  created_at: string;
  updated_at: string;
  model_portfolio?: any;
  investment_holdings: ClientInvestmentHolding[];
}

export interface ClientInvestmentHolding {
  id?: number;
  firm_id: number;
  client_portfolio_id: number;
  approved_investment_id: number;
  units_held?: number;
  current_value: number;
  target_value?: number;
  purchase_price?: number;
  purchase_date?: string;
  hold_outside_advised: boolean;
  notes?: string;
  created_at?: string;
  updated_at?: string;
  approved_investment?: any;
}

export interface InvestmentPlanningSession {
  id: number;
  firm_id: number;
  client_id: number;
  adviser_id: number;
  current_portfolio_id?: number;
  advised_portfolio_id?: number;
  session_date: string;
  session_name?: string;
  total_current_value: number;
  total_advised_value: number;
  total_cash_available: number;
  status: 'DRAFT' | 'PROPOSED' | 'APPROVED' | 'ACTIVE' | 'CLOSED';
  session_notes?: string;
  recommendation_rationale?: string;
  created_at: string;
  updated_at: string;
  current_portfolio?: ClientPortfolio;
  advised_portfolio?: ClientPortfolio;
}

export interface PortfolioCalculations {
  portfolio_id: number;
  total_portfolio_value: number;
  total_holdings_value: number;
  total_held_outside: number;
  cash_in: number;
  cash_out: number;
  fees: number;
  cash_available: number;
  holdings_count: number;
}

// API functions
export const clientPortfoliosApi = {
  // Portfolio management
  getClientPortfolios: (clientId: number, portfolioType?: string) => {
    const params = portfolioType ? { portfolio_type: portfolioType } : {};
    return apiClient.get(`/clients/${clientId}/portfolios`, { params });
  },

  createClientPortfolio: (clientId: number, data: Partial<ClientPortfolio>) =>
    apiClient.post(`/clients/${clientId}/portfolios`, data),

  getClientPortfolio: (clientId: number, portfolioId: number) =>
    apiClient.get(`/clients/${clientId}/portfolios/${portfolioId}`),

  updateClientPortfolio: (clientId: number, portfolioId: number, data: Partial<ClientPortfolio>) =>
    apiClient.put(`/clients/${clientId}/portfolios/${portfolioId}`, data),

  deleteClientPortfolio: (clientId: number, portfolioId: number) =>
    apiClient.delete(`/clients/${clientId}/portfolios/${portfolioId}`),

  // Holdings management
  getPortfolioHoldings: (clientId: number, portfolioId: number) =>
    apiClient.get(`/clients/${clientId}/portfolios/${portfolioId}/holdings`),

  addPortfolioHolding: (clientId: number, portfolioId: number, data: Partial<ClientInvestmentHolding>) =>
    apiClient.post(`/clients/${clientId}/portfolios/${portfolioId}/holdings`, data),

  updatePortfolioHolding: (clientId: number, portfolioId: number, holdingId: number, data: Partial<ClientInvestmentHolding>) =>
    apiClient.put(`/clients/${clientId}/portfolios/${portfolioId}/holdings/${holdingId}`, data),

  deletePortfolioHolding: (clientId: number, portfolioId: number, holdingId: number) =>
    apiClient.delete(`/clients/${clientId}/portfolios/${portfolioId}/holdings/${holdingId}`),

  // Planning sessions
  getPlaningSessions: (clientId: number) =>
    apiClient.get(`/clients/${clientId}/planning-sessions`),

  createPlanningSession: (clientId: number, data: Partial<InvestmentPlanningSession>) =>
    apiClient.post(`/clients/${clientId}/planning-sessions`, data),

  getPlanningSession: (clientId: number, sessionId: number) =>
    apiClient.get(`/clients/${clientId}/planning-sessions/${sessionId}`),

  // Calculations
  getPortfolioCalculations: (clientId: number, portfolioId: number) =>
    apiClient.get(`/clients/${clientId}/portfolios/${portfolioId}/calculations`),

  // Model portfolio import
  importModelPortfolio: (clientId: number, portfolioId: number, modelPortfolioId: number, replaceExisting: boolean = false) =>
    apiClient.post(`/clients/${clientId}/portfolios/${portfolioId}/import-model`, {
      model_portfolio_id: modelPortfolioId,
      replace_existing: replaceExisting
    }),

  // Preview model portfolio allocation
  previewModelAllocation: (clientId: number, portfolioId: number, modelPortfolioId: number) =>
    apiClient.post(`/clients/${clientId}/portfolios/${portfolioId}/preview-model-allocation`, {
      model_portfolio_id: modelPortfolioId
    }),
};