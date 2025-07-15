import { apiClient } from './client';

// Asset Class types
export interface AssetClass {
  id: number;
  firm_id: number;
  name: string;
  code: string;
  asset_type: 'cash' | 'fixed_interest' | 'property' | 'equity_nz' | 'equity_aust' | 'equity_intl' | 'alternative' | 'commodity' | 'other';
  is_defensive: boolean;
  defensive_percentage: number;
  growth_percentage: number;
  expected_return: number;
  expected_return_low?: number;
  expected_return_high?: number;
  expected_volatility?: number;
  maximum_drawdown?: number;
  correlations?: Record<string, number>;
  minimum_allocation: number;
  maximum_allocation: number;
  tax_rate?: number;
  is_pie_eligible: boolean;
  color_code?: string;
  display_order: number;
  is_active: boolean;
  is_default: boolean;
  description?: string;
  benchmark_index?: string;
  created_at: string;
  updated_at?: string;
}

export interface AssetClassCreate {
  name: string;
  code: string;
  asset_type: AssetClass['asset_type'];
  is_defensive?: boolean;
  defensive_percentage?: number;
  growth_percentage?: number;
  expected_return: number;
  expected_return_low?: number;
  expected_return_high?: number;
  expected_volatility?: number;
  maximum_drawdown?: number;
  correlations?: Record<string, number>;
  minimum_allocation?: number;
  maximum_allocation?: number;
  tax_rate?: number;
  is_pie_eligible?: boolean;
  color_code?: string;
  display_order?: number;
  is_active?: boolean;
  is_default?: boolean;
  description?: string;
  benchmark_index?: string;
}


// Approved Investment types
export interface ApprovedInvestment {
  id: number;
  firm_id: number;
  product_name: string;
  product_code?: string;
  provider: string;
  product_type: string;
  asset_class_id?: number;
  asset_class?: AssetClass;
  minimum_investment: number;
  management_fee?: number;
  performance_fee: number;
  buy_spread: number;
  sell_spread: number;
  risk_rating?: number;
  expected_return?: number;
  historical_return_1yr?: number;
  historical_return_3yr?: number;
  historical_return_5yr?: number;
  available_platforms?: string[];
  research_rating?: string;
  research_date?: string;
  research_notes?: string;
  is_approved: boolean;
  approval_date?: string;
  review_date?: string;
  is_preferred: boolean;
  is_active: boolean;
  fact_sheet_url?: string;
  pds_url?: string;
  notes?: string;
  created_at: string;
  updated_at?: string;
}

export interface ApprovedInvestmentCreate {
  product_name: string;
  product_code?: string;
  provider: string;
  product_type: string;
  asset_class_id?: number;
  minimum_investment?: number;
  management_fee?: number;
  performance_fee?: number;
  buy_spread?: number;
  sell_spread?: number;
  risk_rating?: number;
  expected_return?: number;
  historical_return_1yr?: number;
  historical_return_3yr?: number;
  historical_return_5yr?: number;
  available_platforms?: string[];
  research_rating?: string;
  research_date?: string;
  research_notes?: string;
  is_approved?: boolean;
  approval_date?: string;
  review_date?: string;
  is_preferred?: boolean;
  is_active?: boolean;
  fact_sheet_url?: string;
  pds_url?: string;
  notes?: string;
}


// Model Portfolio types
export interface AssetAllocationItem {
  asset_class_id: number;
  allocation: number;
}

export interface ModelPortfolio {
  id: number;
  firm_id: number;
  name: string;
  code?: string;
  risk_profile_id?: number;
  portfolio_type?: string;
  asset_allocation: AssetAllocationItem[];
  rebalance_frequency?: string;
  rebalance_threshold: number;
  expected_return?: number;
  expected_volatility?: number;
  minimum_investment: number;
  is_active: boolean;
  is_default: boolean;
  description?: string;
  investment_philosophy?: string;
  created_at: string;
  updated_at?: string;
}

export interface ModelPortfolioCreate {
  name: string;
  code?: string;
  risk_profile_id?: number;
  portfolio_type?: string;
  asset_allocation: AssetAllocationItem[];
  rebalance_frequency?: string;
  rebalance_threshold?: number;
  expected_return?: number;
  expected_volatility?: number;
  minimum_investment?: number;
  is_active?: boolean;
  is_default?: boolean;
  description?: string;
  investment_philosophy?: string;
}


// Portfolio Allocation Details
export interface PortfolioAllocationDetail {
  asset_class: AssetClass;
  allocation: number;
  defensive_allocation: number;
  growth_allocation: number;
}

export interface PortfolioAllocationDetailsResponse {
  portfolio: {
    id: number;
    name: string;
    code?: string;
    risk_profile_id?: number;
  };
  allocations: PortfolioAllocationDetail[];
  summary: {
    total_defensive: number;
    total_growth: number;
    total_allocation: number;
  };
}

export interface PortfolioInvestmentSelection {
  id?: number;
  model_portfolio_id?: number;
  approved_investment_id: number;
  asset_class_id: number;
  allocation_percentage: number;
  override_expected_return?: number;
  notes?: string;
  approved_investment?: ApprovedInvestment;
  asset_class?: AssetClass;
}

export interface PortfolioInvestmentSelectionCreate {
  approved_investment_id: number;
  asset_class_id: number;
  allocation_percentage: number;
  override_expected_return?: number;
  notes?: string;
}

export interface ModelPortfolioWithSelections extends ModelPortfolio {
  investment_selections: PortfolioInvestmentSelection[];
  risk_profile?: any;
}

// CSV Import types
export interface ImportPreviewItem {
  row_number: number;
  original_data: Record<string, string>;
  mapped_data: Record<string, any>;
  validation_errors: string[];
  is_valid: boolean;
}

export interface ImportPreviewResponse {
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  parsing_errors: number;
  preview_data: ImportPreviewItem[];
  errors: Array<{
    row_number: number;
    error: string;
    data: Record<string, string>;
  }>;
  asset_classes_available: Array<{
    id: number;
    code: string;
    name: string;
  }>;
}

export interface ImportResult {
  success: boolean;
  imported: number;
  updated: number;
  skipped: number;
  errors: number;
  details: {
    imported_investments: Array<{
      row_number: number;
      product_name: string;
      product_code?: string;
    }>;
    updated_investments: Array<{
      row_number: number;
      product_name: string;
      product_code?: string;
    }>;
    skipped_rows: Array<{
      row_number: number;
      product_name: string;
      product_code?: string;
      errors: string[];
    }>;
    error_rows: Array<{
      row_number: number;
      error: string;
      data: Record<string, string>;
    }>;
  };
}

// Investment API
export const investmentApi = {
  // Asset Classes
  getAssetClasses: (params?: { is_active?: boolean }) => 
    apiClient.get<AssetClass[]>('/investments/asset-classes', { params }),
  
  createAssetClass: (data: AssetClassCreate) => 
    apiClient.post<AssetClass>('/investments/asset-classes', data),
  
  updateAssetClass: (id: number, data: Partial<AssetClassCreate>) => 
    apiClient.put<AssetClass>(`/investments/asset-classes/${id}`, data),
  
  deleteAssetClass: (id: number) => 
    apiClient.delete(`/investments/asset-classes/${id}`),
  
  // Approved Investments
  getApprovedInvestments: (params?: { 
    is_active?: boolean; 
    asset_class_id?: number;
    provider?: string;
    product_type?: string;
  }) => 
    apiClient.get<ApprovedInvestment[]>('/investments/approved-investments', { params }),
  
  createApprovedInvestment: (data: ApprovedInvestmentCreate) => 
    apiClient.post<ApprovedInvestment>('/investments/approved-investments', data),
  
  updateApprovedInvestment: (id: number, data: Partial<ApprovedInvestmentCreate>) => 
    apiClient.put<ApprovedInvestment>(`/investments/approved-investments/${id}`, data),
  
  deleteApprovedInvestment: (id: number) => 
    apiClient.delete(`/investments/approved-investments/${id}`),
  
  // Model Portfolios
  getModelPortfolios: (params?: { 
    is_active?: boolean; 
    risk_profile_id?: number;
  }) => 
    apiClient.get<ModelPortfolio[]>('/investments/model-portfolios', { params }),
  
  createModelPortfolio: (data: ModelPortfolioCreate) => 
    apiClient.post<ModelPortfolio>('/investments/model-portfolios', data),
  
  updateModelPortfolio: (id: number, data: Partial<ModelPortfolioCreate>) => 
    apiClient.put<ModelPortfolio>(`/investments/model-portfolios/${id}`, data),
  
  deleteModelPortfolio: (id: number) => 
    apiClient.delete(`/investments/model-portfolios/${id}`),
  
  getPortfolioAllocationDetails: (portfolioId: number) => 
    apiClient.get<PortfolioAllocationDetailsResponse>(`/investments/model-portfolios/${portfolioId}/allocation-details`),
  
  // CSV Import
  previewInvestmentImport: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<ImportPreviewResponse>('/investments/approved-investments/import/preview', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  
  importApprovedInvestments: (file: File, options?: { skip_invalid?: boolean; update_existing?: boolean }) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<ImportResult>('/investments/approved-investments/import', formData, {
      params: options,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  
  exportApprovedInvestments: (params?: { format?: string; is_active?: boolean }) => {
    return apiClient.get('/investments/approved-investments/export', {
      params,
      responseType: 'blob',
    });
  },

  // Portfolio Investment Selections
  getPortfolioInvestmentSelections: (portfolioId: number) => 
    apiClient.get<PortfolioInvestmentSelection[]>(`/investments/model-portfolios/${portfolioId}/investment-selections`),

  addPortfolioInvestmentSelection: (portfolioId: number, data: PortfolioInvestmentSelectionCreate) => 
    apiClient.post<PortfolioInvestmentSelection>(`/investments/model-portfolios/${portfolioId}/investment-selections`, data),

  updatePortfolioInvestmentSelection: (
    portfolioId: number,
    selectionId: number,
    data: Partial<PortfolioInvestmentSelectionCreate>
  ) => 
    apiClient.put<PortfolioInvestmentSelection>(
      `/investments/model-portfolios/${portfolioId}/investment-selections/${selectionId}`,
      data
    ),

  deletePortfolioInvestmentSelection: (portfolioId: number, selectionId: number) => 
    apiClient.delete(`/investments/model-portfolios/${portfolioId}/investment-selections/${selectionId}`),

  getPortfolioWithSelections: (portfolioId: number) => 
    apiClient.get<ModelPortfolioWithSelections>(`/investments/model-portfolios/${portfolioId}/with-selections`),
};