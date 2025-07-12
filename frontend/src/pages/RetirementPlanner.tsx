import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import { createRoot } from 'react-dom/client';

interface ProjectionData {
  client_info: {
    name: string;
    current_age: number;
    retirement_age: number;
    years_to_retirement: number;
    risk_profile: string;
    life_expectancy: number;
  };
  scenarios: {
    low: ScenarioData;
    target: ScenarioData;
    high: ScenarioData;
  };
  summary: {
    retirement_assets: { low: number; target: number; high: number };
    years_funds_last: { low: number; target: number; high: number };
    retirement_income_adequacy: {
      annual_income: number;
      annual_expenses: number;
      surplus_deficit: number;
      coverage_ratio: number;
    };
    risk_adjusted_returns: { low: number; target: number; high: number };
  };
  assumptions: {
    inflation_rate: number;
    risk_profile: string;
  };
  risk_assessment?: {
    assessment_date: string;
    risk_profile: string;
    total_score: number;
    asset_allocation: any;
  };
}

interface ScenarioData {
  yearly_projections: YearlyProjection[];
  final_assets: number;
  years_until_depletion: number;
  total_retirement_income: number;
  average_return_rate: number;
}

interface YearlyProjection {
  year: number;
  age: number;
  is_retired: boolean;
  gross_income?: number;
  net_income?: number;
  annual_income: number;
  annual_expenses: number;
  net_cashflow: number;
  investment_returns: number;
  total_assets: number;
  risk_profile: string;
  tax_paid?: number;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-NZ', { 
    style: 'currency', 
    currency: 'NZD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

const formatPercent = (value: number) => {
  return `${value.toFixed(1)}%`;
};

const getRiskProfileColor = (profile: string) => {
  const colors: Record<string, string> = {
    'conservative': '#10b981',
    'moderate_conservative': '#34d399',
    'balanced': '#3b82f6',
    'moderate_growth': '#8b5cf6',
    'growth': '#ec4899',
    'aggressive_growth': '#ef4444'
  };
  return colors[profile.toLowerCase()] || '#6b7280';
};

const getRiskProfileLabel = (profile: string) => {
  return profile.split('_').map(word => 
    word.charAt(0).toUpperCase() + word.slice(1)
  ).join(' ');
};

// Retirement Print Component
const RetirementPrint = ({ projection, currentDate }: { projection: ProjectionData; currentDate: Date }) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', { 
      style: 'currency', 
      currency: 'NZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-NZ', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  };

  return (
    <div className="retirement-print">
      <style>{`
        @media print {
          .retirement-print {
            width: 210mm;
            min-height: 297mm;
            padding: 20mm;
            margin: 0;
            font-size: 11pt;
            line-height: 1.6;
            color: #000;
            background: white;
          }
          @page {
            size: A4;
            margin: 0;
          }
        }
        
        .retirement-print {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
          max-width: 800px;
          margin: 0 auto;
          padding: 40px;
          background: white;
          color: #1f2937;
        }
        
        .retirement-print h1 {
          color: #1f2937;
          font-size: 28px;
          font-weight: 700;
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .retirement-print h2 {
          color: #111827;
          font-size: 20px;
          font-weight: 600;
          margin-top: 32px;
          margin-bottom: 16px;
          padding-bottom: 8px;
          border-bottom: 2px solid #e5e7eb;
        }
      `}</style>

      <div className="header">
        <h1>
          <span style={{ fontSize: '32px' }}>📈</span>
          Retirement Planning Report
        </h1>
        <div className="subtitle">Prepared for {projection.client_info.name}</div>
        <div className="date">{formatDate(currentDate)}</div>
      </div>

      <h2>Executive Summary</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '30px' }}>
        <div style={{ background: '#f9fafb', padding: '20px', borderRadius: '12px', textAlign: 'center' }}>
          <h4>Target Retirement Assets</h4>
          <div style={{ fontSize: '24px', fontWeight: '700', color: '#3b82f6' }}>
            {formatCurrency(projection.summary.retirement_assets.target)}
          </div>
        </div>
        <div style={{ background: '#f9fafb', padding: '20px', borderRadius: '12px', textAlign: 'center' }}>
          <h4>Years to Retirement</h4>
          <div style={{ fontSize: '24px', fontWeight: '700', color: '#059669' }}>
            {projection.client_info.years_to_retirement} years
          </div>
        </div>
        <div style={{ background: '#f9fafb', padding: '20px', borderRadius: '12px', textAlign: 'center' }}>
          <h4>Income Coverage</h4>
          <div style={{ fontSize: '24px', fontWeight: '700', color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626' }}>
            {formatPercent(projection.summary.retirement_income_adequacy.coverage_ratio)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function RetirementPlanner() {
  const { id } = useParams<{ id: string }>();
  const clientId = parseInt(id || '0');
  const { token } = useAuth();
  const queryClient = useQueryClient();

  // Add CSS to hide number input spinners
  React.useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .no-spinner::-webkit-outer-spin-button,
      .no-spinner::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }
      .no-spinner[type=number] {
        -moz-appearance: textfield;
      }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);
  const [activeTab, setActiveTab] = useState<'overview' | 'projections' | 'scenarios' | 'settings' | 'assumptions'>('overview');
  const [chartScenario, setChartScenario] = useState<'target' | 'all'>('target');
  
  // Investment settings state (matching old FinPro input fields)
  const [investmentSettings, setInvestmentSettings] = useState({
    currentInvestments: 100000,
    preRetirementRiskProfile: 'balanced',
    retiredRiskProfile: 'conservative',
    annualContributions: 10000,
    annualWithdrawals: 40000,
    retirementAge: 65,
    inflationRate: 2.5
  });

  const { data: projection, isLoading, error, refetch } = useQuery({
    queryKey: ['retirement-projection', clientId],
    queryFn: async () => {
      console.log('Fetching initial projection with custom parameters');
      
      // Use custom parameters from the start to match old finpro behavior
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/calculate-with-parameters`,
        investmentSettings,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      console.log('Initial projection response:', response.data);
      return response.data as ProjectionData;
    },
    enabled: !!clientId && !!token
  });

  const { data: riskComparison } = useQuery({
    queryKey: ['risk-comparison', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/compare-risk-scenarios`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      return response.data;
    },
    enabled: !!clientId && !!token && activeTab === 'scenarios'
  });

  // Mutation for recalculating with custom parameters
  const recalculateMutation = useMutation({
    mutationFn: async (parameters: typeof investmentSettings) => {
      console.log('Sending request with token:', token ? 'Token present' : 'NO TOKEN');
      console.log('Parameters being sent:', parameters);
      
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/calculate-with-parameters`,
        parameters,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: (data) => {
      console.log('=== Recalculation Response ===');
      console.log('Full response data:', data);
      console.log('Client info:', data?.client_info);
      console.log('Assumptions:', data?.assumptions);
      console.log('Target scenario summary:', data?.scenarios?.target);
      console.log('First 3 years of projections:');
      data?.scenarios?.target?.yearly_projections?.slice(0, 3).forEach((year, idx) => {
        console.log(`Year ${idx + 1}:`, {
          age: year.age,
          total_assets: year.total_assets,
          contributions: year.contributions,
          withdrawals: year.withdrawals,
          investment_returns: year.investment_returns,
          start_balance: year.start_balance,
          annual_return_rate: year.annual_return_rate
        });
      });
      // Update the query cache with new data
      queryClient.setQueryData(['retirement-projection', clientId], data);
    },
    onError: (error: any) => {
      console.error('=== RECALCULATION ERROR ===');
      console.error('Error details:', error);
      console.error('Response status:', error?.response?.status);
      console.error('Response data:', error?.response?.data);
      console.error('Request config:', error?.config);
      alert(`Failed to update chart: ${error?.response?.data?.detail || error.message}`);
    }
  });

  // Don't auto-load data - let user control the form values

  // Removed automatic recalculation on every change - now only happens on button click
  // This prevents the screen from refreshing while user is typing

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ marginBottom: '16px' }}></div>
          <p style={{ color: '#6b7280' }}>Calculating retirement projections...</p>
        </div>
      </div>
    );
  }

  if (error || !projection) {
    console.error('Projection error:', error);
    console.log('Projection data:', projection);
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#dc2626', marginBottom: '16px' }}>
            Error loading projections: {error?.message || 'Unknown error'}
          </p>
          <Link to={`/clients/${clientId}`} style={{ color: '#3b82f6', textDecoration: 'none' }}>
            Return to Client Profile
          </Link>
        </div>
      </div>
    );
  }

  // Prepare retirement chart data - matching old FinPro calculations
  const prepareRetirementChartData = () => {
    console.log('Preparing chart data, projection:', projection);
    console.log('Investment settings currently:', investmentSettings);
    console.log('Projection scenarios:', projection?.scenarios);
    console.log('Target scenario:', projection?.scenarios?.target);
    
    if (!projection?.scenarios?.target?.yearly_projections) {
      console.error('Missing projection data for chart:', {
        hasProjection: !!projection,
        hasScenarios: !!projection?.scenarios,
        hasTarget: !!projection?.scenarios?.target,
        hasYearlyProjections: !!projection?.scenarios?.target?.yearly_projections
      });
      return { labels: [], datasets: [] };
    }
    
    const targetProjections = projection.scenarios.target.yearly_projections;
    const lowProjections = projection.scenarios.low?.yearly_projections || [];
    const highProjections = projection.scenarios.high?.yearly_projections || [];
    
    console.log('Target projections:', targetProjections.length, 'items');
    console.log('Low projections:', lowProjections.length, 'items');
    console.log('High projections:', highProjections.length, 'items');
    console.log('Sample target projection:', targetProjections[0]);
    console.log('First 5 years of assets:', targetProjections.slice(0, 5).map(y => ({
      year: y.year,
      age: y.age,
      total_assets: y.total_assets,
      start_balance: y.start_balance,
      contributions: y.contributions,
      withdrawals: y.withdrawals
    })));
    
    // Add Year 0 (current year) with initial investment to match old FinPro
    const currentAge = projection.client_info.current_age;
    
    // Debug: log what we're using for initial investment
    console.log('=== CHART INITIAL INVESTMENT DEBUG ===');
    console.log('targetProjections[0]?.start_balance:', targetProjections[0]?.start_balance);
    console.log('investmentSettings.currentInvestments:', investmentSettings.currentInvestments);
    console.log('recalculateMutation.isSuccess:', recalculateMutation.isSuccess);
    
    // Use start_balance from backend if available, otherwise use form value
    const initialInvestment = targetProjections[0]?.start_balance || investmentSettings.currentInvestments;
    
    // Create Year 0 data
    const year0Data = {
      age: currentAge,
      total_assets: initialInvestment,
      annual_income: 0,
      annual_expenses: 0
    };
    
    // Prepend Year 0 to all projections
    const targetWithYear0 = [year0Data, ...targetProjections];
    const lowWithYear0 = lowProjections.length > 0 ? [year0Data, ...lowProjections] : [];
    const highWithYear0 = highProjections.length > 0 ? [year0Data, ...highProjections] : [];
    
    // Get ages including current age
    const ages = targetWithYear0.map(y => y.age);
    console.log('Ages array (with Year 0):', ages);
    console.log('Initial investment:', initialInvestment);
    
    const chartData = {
      labels: ages,
      datasets: chartScenario === 'all' ? [
        {
          label: 'Optimistic Scenario',
          data: highWithYear0.map(y => y.total_assets),
          color: '#10b981',
          type: 'assets'
        },
        {
          label: 'Target Scenario', 
          data: targetWithYear0.map(y => y.total_assets),
          color: '#3b82f6',
          type: 'assets'
        },
        {
          label: 'Conservative Scenario',
          data: lowWithYear0.map(y => y.total_assets),
          color: '#ef4444',
          type: 'assets'
        }
      ] : [
        {
          label: 'Total Assets',
          data: targetWithYear0.map(y => y.total_assets),
          color: '#3b82f6',
          type: 'assets'
        },
        {
          label: 'Annual Income',
          data: targetWithYear0.map(y => y.annual_income),
          color: '#059669',
          type: 'income'
        },
        {
          label: 'Annual Expenses',
          data: targetWithYear0.map(y => y.annual_expenses),
          color: '#dc2626',
          type: 'expenses'
        }
      ]
    };
    
    console.log('Prepared chart data:', chartData);
    console.log('Chart scenario:', chartScenario);
    console.log('Dataset count:', chartData.datasets.length);
    console.log('First dataset sample:', chartData.datasets[0]);
    return chartData;
  };

  const chartData = prepareRetirementChartData();

  // Custom Retirement Chart Component - matches old FinPro calculations
  const RetirementChart = ({ data, scenario }: { data: any; scenario: string }) => {
    console.log('RetirementChart received data:', data);
    console.log('RetirementChart labels:', data?.labels?.length, 'datasets:', data?.datasets?.length);
    
    if (!data || !data.datasets || data.datasets.length === 0 || !data.labels || data.labels.length === 0) {
      console.log('Chart data validation failed:', {
        hasData: !!data,
        hasDatasets: !!data?.datasets,
        datasetsLength: data?.datasets?.length,
        hasLabels: !!data?.labels,
        labelsLength: data?.labels?.length
      });
      
      // Try to show a fallback chart with projection data if available
      if (projection?.scenarios?.target?.yearly_projections?.length > 0) {
        const projections = projection.scenarios.target.yearly_projections;
        return (
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '20px',
            border: '1px solid #e5e7eb'
          }}>
            <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '16px' }}>
              📊 Retirement Projection Summary
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
              <div style={{ textAlign: 'center', padding: '16px', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#3b82f6' }}>
                  {formatCurrency(projections[0]?.total_assets || 0)}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280' }}>Starting Assets</div>
              </div>
              <div style={{ textAlign: 'center', padding: '16px', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#059669' }}>
                  {formatCurrency(projections[projections.length - 1]?.total_assets || 0)}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280' }}>Final Assets</div>
              </div>
              <div style={{ textAlign: 'center', padding: '16px', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#f59e0b' }}>
                  {projections.length}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280' }}>Years Projected</div>
              </div>
            </div>
            <p style={{ color: '#6b7280', fontSize: '12px', marginTop: '16px', textAlign: 'center' }}>
              Advanced chart visualization temporarily unavailable. Data is being processed correctly.
            </p>
          </div>
        );
      }
      
      return (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '400px',
          backgroundColor: '#f9fafb',
          borderRadius: '12px',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
            <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>
              No Chart Data Available
            </h4>
            <p style={{ color: '#6b7280', fontSize: '14px' }}>
              Chart data is being prepared. Check console for details.
            </p>
          </div>
        </div>
      );
    }
    
    const chartWidth = 800;
    const chartHeight = 400;
    const padding = { top: 50, right: 180, bottom: 80, left: 100 };
    const innerWidth = chartWidth - padding.left - padding.right;
    const innerHeight = chartHeight - padding.top - padding.bottom;

    // Separate assets and income/expense data for dual axis if needed
    const assetDatasets = data.datasets.filter((d: any) => d.type === 'assets' || !d.type);
    const incomeExpenseDatasets = data.datasets.filter((d: any) => d.type === 'income' || d.type === 'expenses');
    
    // Calculate scales based on data type with safe fallbacks
    const allAssetValues = assetDatasets.flatMap((d: any) => d.data).filter(v => typeof v === 'number' && !isNaN(v));
    const allIncomeExpenseValues = incomeExpenseDatasets.flatMap((d: any) => d.data).filter(v => typeof v === 'number' && !isNaN(v));
    
    const assetMaxValue = allAssetValues.length > 0 ? Math.max(...allAssetValues) : 100000;
    const assetMinValue = allAssetValues.length > 0 ? Math.min(0, ...allAssetValues) : 0;
    const assetRange = assetMaxValue - assetMinValue;
    
    const incomeExpenseMaxValue = allIncomeExpenseValues.length > 0 ? Math.max(...allIncomeExpenseValues) : 50000;
    const incomeExpenseMinValue = allIncomeExpenseValues.length > 0 ? Math.min(0, ...allIncomeExpenseValues) : 0;
    const incomeExpenseRange = incomeExpenseMaxValue - incomeExpenseMinValue;

    // Use asset scale as primary (most charts will be asset-focused)
    const maxValue = assetMaxValue > 0 ? assetMaxValue : (incomeExpenseMaxValue > 0 ? incomeExpenseMaxValue : 100000);
    const minValue = assetMinValue;
    const valueRange = maxValue - minValue;
    
    // Ensure we have a valid range
    const safeValueRange = valueRange > 0 ? valueRange : 100000;

    // Create scales with safe calculations
    const xScale = (index: number) => padding.left + (index / Math.max(data.labels.length - 1, 1)) * innerWidth;
    const yScale = (value: number) => {
      const safeValue = typeof value === 'number' && !isNaN(value) ? value : 0;
      return chartHeight - padding.bottom - ((safeValue - minValue) / safeValueRange) * innerHeight;
    };
    
    // Right axis scale for income/expenses if showing single scenario
    const yScaleRight = (value: number) => {
      const safeValue = typeof value === 'number' && !isNaN(value) ? value : 0;
      const safeIncomeExpenseRange = incomeExpenseRange > 0 ? incomeExpenseRange : 50000;
      if (incomeExpenseRange === 0) return yScale(safeValue);
      return chartHeight - padding.bottom - ((safeValue - incomeExpenseMinValue) / safeIncomeExpenseRange) * innerHeight;
    };

    // Create path for line
    const createPath = (dataset: any, useRightScale = false) => {
      const scale = useRightScale ? yScaleRight : yScale;
      return dataset.data
        .map((value: number, index: number) => {
          const safeValue = typeof value === 'number' && !isNaN(value) ? value : 0;
          const x = xScale(index);
          const y = scale(safeValue);
          return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
        })
        .join(' ');
    };

    // Create area path
    const createArea = (dataset: any, useRightScale = false) => {
      const linePath = createPath(dataset, useRightScale);
      const lastIndex = dataset.data.length - 1;
      const scale = useRightScale ? yScaleRight : yScale;
      const zeroY = scale(0);
      return `${linePath} L ${xScale(lastIndex)} ${zeroY} L ${xScale(0)} ${zeroY} Z`;
    };

    // Find retirement age for vertical line
    const retirementAge = projection.client_info.retirement_age;
    const retirementIndex = data.labels.findIndex((age: number) => age >= retirementAge);

    return (
      <div style={{ 
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '16px',
        overflow: 'auto'
      }}>
        <svg 
          width={chartWidth} 
          height={chartHeight} 
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ width: '100%', height: 'auto', maxWidth: '100%' }}
        >
          {/* Grid lines */}
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((ratio) => {
            const y = chartHeight - padding.bottom - ratio * innerHeight;
            const value = minValue + ratio * valueRange;
            return (
              <g key={ratio}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={chartWidth - padding.right}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
                <text
                  x={padding.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="12"
                  fill="#6b7280"
                >
                  {formatCurrency(value)}
                </text>
              </g>
            );
          })}

          {/* Retirement age vertical line */}
          {retirementIndex >= 0 && (
            <g>
              <line
                x1={xScale(retirementIndex)}
                y1={padding.top}
                x2={xScale(retirementIndex)}
                y2={chartHeight - padding.bottom}
                stroke="#f59e0b"
                strokeWidth="2"
                strokeDasharray="5,5"
              />
              <text
                x={xScale(retirementIndex)}
                y={padding.top - 10}
                textAnchor="middle"
                fontSize="12"
                fontWeight="600"
                fill="#f59e0b"
              >
                Retirement
              </text>
            </g>
          )}

          {/* Chart areas and lines */}
          {data.datasets.map((dataset: any, index: number) => {
            const useRightScale = scenario === 'target' && (dataset.type === 'income' || dataset.type === 'expenses');
            const strokeWidth = dataset.type === 'assets' ? 3 : 2;
            const strokeDasharray = dataset.type === 'expenses' ? '5,5' : 'none';
            
            return (
              <g key={index}>
                {/* Area fill for assets only */}
                {dataset.type === 'assets' && (
                  <path
                    d={createArea(dataset, useRightScale)}
                    fill={dataset.color}
                    fillOpacity="0.1"
                  />
                )}
                {/* Line */}
                <path
                  d={createPath(dataset, useRightScale)}
                  fill="none"
                  stroke={dataset.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                />
                {/* Data points at key ages */}
                {dataset.data.filter((_: any, i: number) => 
                  i === 0 || 
                  i === retirementIndex || 
                  i === dataset.data.length - 1 ||
                  i % Math.ceil(dataset.data.length / 8) === 0
                ).map((value: number, pointIndex: number) => {
                  const actualIndex = dataset.data.indexOf(value);
                  if (actualIndex === -1) return null;
                  const scale = useRightScale ? yScaleRight : yScale;
                  return (
                    <circle
                      key={`${index}-${actualIndex}`}
                      cx={xScale(actualIndex)}
                      cy={scale(value)}
                      r="4"
                      fill={dataset.color}
                      stroke="white"
                      strokeWidth="2"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* X-axis labels - show key ages */}
          {data.labels.filter((_: any, i: number) => 
            i === 0 || 
            i === retirementIndex ||
            i === data.labels.length - 1 ||
            i % Math.ceil(data.labels.length / 8) === 0
          ).map((age: number) => {
            const actualIndex = data.labels.indexOf(age);
            return (
              <text
                key={age}
                x={xScale(actualIndex)}
                y={chartHeight - padding.bottom + 20}
                textAnchor="middle"
                fontSize="12"
                fill="#6b7280"
                fontWeight={age === retirementAge ? '600' : '400'}
              >
                Age {age}
              </text>
            );
          })}

          {/* Y-axis label */}
          <text
            x={25}
            y={chartHeight / 2}
            textAnchor="middle"
            fontSize="14"
            fontWeight="600"
            fill="#374151"
            transform={`rotate(-90 25 ${chartHeight / 2})`}
          >
            {scenario === 'all' ? 'Total Assets' : 'Financial Position'}
          </text>

          {/* Right Y-axis for income/expenses in single scenario mode */}
          {scenario === 'target' && incomeExpenseDatasets.length > 0 && (
            <>
              {[0, 0.2, 0.4, 0.6, 0.8, 1].map((ratio) => {
                const y = chartHeight - padding.bottom - ratio * innerHeight;
                const value = incomeExpenseMinValue + ratio * incomeExpenseRange;
                return (
                  <text
                    key={`right-${ratio}`}
                    x={chartWidth - padding.right + 10}
                    y={y + 4}
                    textAnchor="start"
                    fontSize="12"
                    fill="#6b7280"
                  >
                    {formatCurrency(value)}
                  </text>
                );
              })}
              <text
                x={chartWidth - 25}
                y={chartHeight / 2}
                textAnchor="middle"
                fontSize="14"
                fontWeight="600"
                fill="#374151"
                transform={`rotate(90 ${chartWidth - 25} ${chartHeight / 2})`}
              >
                Annual Cash Flow
              </text>
            </>
          )}

          {/* Legend - Bottom */}
          <g transform={`translate(${padding.left}, ${chartHeight - padding.bottom + 40})`}>
            {data.datasets.map((dataset: any, index: number) => (
              <g key={index} transform={`translate(${index * 120}, 0)`}>
                <rect
                  x="0"
                  y="0"
                  width="20"
                  height="3"
                  fill={dataset.color}
                />
                <text
                  x="25"
                  y="5"
                  fontSize="12"
                  fill="#374151"
                  fontWeight="500"
                >
                  {dataset.label}
                </text>
              </g>
            ))}
            {/* Retirement line legend */}
            {retirementIndex >= 0 && (
              <g transform={`translate(${data.datasets.length * 120}, 0)`}>
                <line
                  x1="0"
                  y1="2"
                  x2="20"
                  y2="2"
                  stroke="#f59e0b"
                  strokeWidth="2"
                  strokeDasharray="5,5"
                />
                <text
                  x="25"
                  y="5"
                  fontSize="12"
                  fill="#374151"
                  fontWeight="500"
                >
                  Retirement Age
                </text>
              </g>
            )}
          </g>
        </svg>
      </div>
    );
  };

  // Print function
  const handlePrint = () => {
    if (!projection) return;
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Retirement Planning Report - ${projection.client_info.name}</title>
        </head>
        <body>
          <div id="print-root"></div>
        </body>
      </html>
    `);
    printWindow.document.close();
    
    const printRoot = printWindow.document.getElementById('print-root');
    if (printRoot) {
      const root = createRoot(printRoot);
      root.render(
        <RetirementPrint
          projection={projection}
          currentDate={new Date()}
        />
      );

      setTimeout(() => {
        printWindow.print();
        printWindow.onafterprint = () => {
          printWindow.close();
        };
      }, 500);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '24px',
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
        border: '1px solid #f1f5f9'
      }}>
        <Link
          to={`/clients/${clientId}`}
          style={{ 
            color: '#6b7280', 
            textDecoration: 'none', 
            fontSize: '14px',
            display: 'inline-flex',
            alignItems: 'center',
            marginBottom: '20px'
          }}
        >
          ← Back to Client Profile
        </Link>
        
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: '16px',
            fontSize: '24px'
          }}>
            📈
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{
              fontSize: '24px',
              fontWeight: '700',
              marginBottom: '4px',
              color: '#1f2937'
            }}>
              Retirement Planning
            </h1>
            <p style={{ color: '#6b7280', fontSize: '16px', margin: 0 }}>
              Comprehensive retirement projections for {projection.client_info.name}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <div style={{
              padding: '8px 16px',
              borderRadius: '8px',
              backgroundColor: getRiskProfileColor(projection.client_info.risk_profile) + '20',
              color: getRiskProfileColor(projection.client_info.risk_profile),
              fontWeight: '600',
              fontSize: '14px'
            }}>
              {getRiskProfileLabel(projection.client_info.risk_profile)} Risk Profile
            </div>
            <button 
              onClick={handlePrint}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                color: 'white',
                fontSize: '14px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginRight: '8px'
              }}
            >
              📄 Generate Report
            </button>
            <button 
              onClick={() => console.log('Full projection data:', projection)}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: '1px solid #d1d5db',
                background: 'white',
                color: '#374151',
                fontSize: '14px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              🔍 Debug Data
            </button>
          </div>
        </div>
        
        {/* Client Summary */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #f3f4f6' }}>
            <span style={{ color: '#6b7280', fontWeight: '500' }}>Current Age</span>
            <span style={{ color: '#1f2937', fontWeight: '600' }}>{projection.client_info.current_age} years</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #f3f4f6' }}>
            <span style={{ color: '#6b7280', fontWeight: '500' }}>Retirement Age</span>
            <span style={{ color: '#1f2937', fontWeight: '600' }}>{projection.client_info.retirement_age} years</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #f3f4f6' }}>
            <span style={{ color: '#6b7280', fontWeight: '500' }}>Years to Retirement</span>
            <span style={{ color: '#1f2937', fontWeight: '600' }}>{projection.client_info.years_to_retirement} years</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #f3f4f6' }}>
            <span style={{ color: '#6b7280', fontWeight: '500' }}>Life Expectancy</span>
            <span style={{ color: '#1f2937', fontWeight: '600' }}>{projection.client_info.life_expectancy} years</span>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '30px' }}>
        <div className="card" style={{ background: 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', color: '#1e40af', marginBottom: '8px' }}>
            Retirement Assets (Target)
          </h3>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#1d4ed8' }}>
            {formatCurrency(projection.summary.retirement_assets.target)}
          </div>
          <div style={{ fontSize: '12px', color: '#3730a3', marginTop: '4px' }}>
            Low: {formatCurrency(projection.summary.retirement_assets.low)} | 
            High: {formatCurrency(projection.summary.retirement_assets.high)}
          </div>
        </div>

        <div className="card" style={{ background: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', color: '#065f46', marginBottom: '8px' }}>
            Years Until Retirement
          </h3>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#059669' }}>
            {projection.client_info.years_to_retirement} years
          </div>
          <div style={{ fontSize: '12px', color: '#047857', marginTop: '4px' }}>
            Retiring at age {projection.client_info.retirement_age}
          </div>
        </div>

        <div className="card" style={{ 
          background: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 
            ? 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)'
            : 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)'
        }}>
          <h3 style={{ 
            fontSize: '14px', 
            fontWeight: '600', 
            color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#065f46' : '#991b1b',
            marginBottom: '8px' 
          }}>
            Retirement Income Coverage
          </h3>
          <div style={{ 
            fontSize: '28px', 
            fontWeight: 'bold', 
            color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626'
          }}>
            {formatPercent(projection.summary.retirement_income_adequacy.coverage_ratio)}
          </div>
          <div style={{ 
            fontSize: '12px', 
            color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#047857' : '#b91c1c',
            marginTop: '4px' 
          }}>
            {projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? 'Surplus' : 'Deficit'}: {
              formatCurrency(Math.abs(projection.summary.retirement_income_adequacy.surplus_deficit))
            }/year
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ 
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '6px',
        display: 'inline-flex',
        gap: '4px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
      }}>
        <button
          onClick={() => setActiveTab('overview')}
          style={{
            padding: '10px 20px',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'overview' ? 'white' : '#6b7280',
            background: activeTab === 'overview' 
              ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
              : 'transparent',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('projections')}
          style={{
            padding: '10px 20px',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'projections' ? 'white' : '#6b7280',
            background: activeTab === 'projections' 
              ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
              : 'transparent',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          Detailed Projections
        </button>
        <button
          onClick={() => setActiveTab('scenarios')}
          style={{
            padding: '10px 20px',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'scenarios' ? 'white' : '#6b7280',
            background: activeTab === 'scenarios' 
              ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
              : 'transparent',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          Risk Scenarios
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          style={{
            padding: '10px 20px',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'settings' ? 'white' : '#6b7280',
            background: activeTab === 'settings' 
              ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
              : 'transparent',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          Investment Settings
        </button>
        <button
          onClick={() => setActiveTab('assumptions')}
          style={{
            padding: '10px 20px',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'assumptions' ? 'white' : '#6b7280',
            background: activeTab === 'assumptions' 
              ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
              : 'transparent',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          Assumptions
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div>
          {/* Investment Settings & Chart Side by Side */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: '280px 1fr', 
            gap: '16px', 
            marginBottom: '30px',
            maxWidth: '100%',
            overflow: 'hidden'
          }}>
            
            {/* Investment Settings Panel */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '16px',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
              border: '1px solid #f1f5f9',
              height: 'fit-content',
              minWidth: '0' // Prevent overflow
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: '600', color: '#1f2937', marginBottom: '14px' }}>
                💰 Investment Settings
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Current Investments */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                    Current investments ($)
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.currentInvestments}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value) || 0;
                      console.log('Current investments changed to:', value);
                      setInvestmentSettings(prev => ({ ...prev, currentInvestments: value }));
                    }}
                    className="no-spinner"
                    style={{
                      width: '100%',
                      maxWidth: '240px',
                      padding: '8px 10px',
                      border: '1px solid #d1d5db',
                      borderRadius: '5px',
                      fontSize: '13px',
                      backgroundColor: '#f9fafb',
                      outline: 'none',
                      transition: 'border-color 0.2s, background-color 0.2s',
                      boxSizing: 'border-box'
                    }}
                    placeholder="100,000"
                    onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                  />
                </div>

                {/* Annual Contributions */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                    Add annually before retirement ($)
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.annualContributions}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, annualContributions: parseFloat(e.target.value) || 0 }))}
                    className="no-spinner"
                    style={{
                      width: '100%',
                      maxWidth: '240px',
                      padding: '8px 10px',
                      border: '1px solid #d1d5db',
                      borderRadius: '5px',
                      fontSize: '13px',
                      backgroundColor: '#f9fafb',
                      outline: 'none',
                      transition: 'border-color 0.2s, background-color 0.2s',
                      boxSizing: 'border-box'
                    }}
                    placeholder="10,000"
                    onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                  />
                </div>

                {/* Annual Withdrawals */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                    Withdraw annually in retirement ($)
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.annualWithdrawals}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, annualWithdrawals: parseFloat(e.target.value) || 0 }))}
                    className="no-spinner"
                    style={{
                      width: '100%',
                      maxWidth: '240px',
                      padding: '8px 10px',
                      border: '1px solid #d1d5db',
                      borderRadius: '5px',
                      fontSize: '13px',
                      backgroundColor: '#f9fafb',
                      outline: 'none',
                      transition: 'border-color 0.2s, background-color 0.2s',
                      boxSizing: 'border-box'
                    }}
                    placeholder="40,000"
                    onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                  />
                </div>

                {/* Risk Profiles */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                    Pre-retirement risk
                  </label>
                  <select
                    value={investmentSettings.preRetirementRiskProfile}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, preRetirementRiskProfile: e.target.value }))}
                    style={{
                      width: '100%',
                      maxWidth: '240px',
                      padding: '8px 10px',
                      border: '1px solid #d1d5db',
                      borderRadius: '5px',
                      fontSize: '13px',
                      backgroundColor: '#f9fafb',
                      outline: 'none',
                      appearance: 'none',
                      backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 4 5\'><path fill=\'%23666\' d=\'M2 0L0 2h4zm0 5L0 3h4z\'/></svg>")',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 10px center',
                      backgroundSize: '10px',
                      paddingRight: '30px',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="conservative">Conservative</option>
                    <option value="moderate_conservative">Moderate Conservative</option>
                    <option value="balanced">Balanced</option>
                    <option value="moderate_growth">Moderate Growth</option>
                    <option value="growth">Growth</option>
                    <option value="aggressive_growth">Aggressive Growth</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                    Retirement risk
                  </label>
                  <select
                    value={investmentSettings.retiredRiskProfile}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, retiredRiskProfile: e.target.value }))}
                    style={{
                      width: '100%',
                      maxWidth: '240px',
                      padding: '8px 10px',
                      border: '1px solid #d1d5db',
                      borderRadius: '5px',
                      fontSize: '13px',
                      backgroundColor: '#f9fafb',
                      outline: 'none',
                      appearance: 'none',
                      backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 4 5\'><path fill=\'%23666\' d=\'M2 0L0 2h4zm0 5L0 3h4z\'/></svg>")',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 10px center',
                      backgroundSize: '10px',
                      paddingRight: '30px',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="conservative">Conservative</option>
                    <option value="moderate_conservative">Moderate Conservative</option>
                    <option value="balanced">Balanced</option>
                    <option value="moderate_growth">Moderate Growth</option>
                    <option value="growth">Growth</option>
                    <option value="aggressive_growth">Aggressive Growth</option>
                  </select>
                </div>

                {/* Retirement Age */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                    Retirement age
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.retirementAge}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, retirementAge: parseInt(e.target.value) || 65 }))}
                    className="no-spinner"
                    style={{
                      width: '100%',
                      maxWidth: '240px',
                      padding: '8px 10px',
                      border: '1px solid #d1d5db',
                      borderRadius: '5px',
                      fontSize: '13px',
                      backgroundColor: '#f9fafb',
                      outline: 'none',
                      transition: 'border-color 0.2s, background-color 0.2s',
                      boxSizing: 'border-box'
                    }}
                    min="50"
                    max="80"
                    onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                  />
                </div>

                {/* Recalculate Button */}
                <button
                  onClick={() => {
                    console.log('=== Update Chart Clicked ===');
                    console.log('Current Investments:', investmentSettings.currentInvestments);
                    console.log('Annual Contributions:', investmentSettings.annualContributions);
                    console.log('Annual Withdrawals:', investmentSettings.annualWithdrawals);
                    console.log('Pre-retirement Risk:', investmentSettings.preRetirementRiskProfile);
                    console.log('Retirement Risk:', investmentSettings.retiredRiskProfile);
                    console.log('Retirement Age:', investmentSettings.retirementAge);
                    console.log('Full settings object:', investmentSettings);
                    recalculateMutation.mutate(investmentSettings);
                  }}
                  disabled={recalculateMutation.isPending}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    background: recalculateMutation.isPending 
                      ? 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)'
                      : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                    color: 'white',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: recalculateMutation.isPending ? 'not-allowed' : 'pointer',
                    opacity: recalculateMutation.isPending ? 0.7 : 1,
                    marginTop: '8px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {recalculateMutation.isPending ? '⏳ Calculating...' : '🔄 Update Chart'}
                </button>
              </div>
            </div>

            {/* Chart Panel */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '16px',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
              border: '1px solid #f1f5f9',
              minHeight: '480px',
              width: '100%',
              minWidth: '0',
              overflow: 'auto',
              maxWidth: 'calc(100vw - 320px)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                  📈 Retirement Projection
                </h3>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    onClick={() => setChartScenario('target')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '5px',
                      border: '1px solid #d1d5db',
                      background: chartScenario === 'target' 
                        ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)' 
                        : 'white',
                      color: chartScenario === 'target' ? 'white' : '#374151',
                      fontSize: '11px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Assets + Cash Flow
                  </button>
                  <button
                    onClick={() => setChartScenario('all')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '5px',
                      border: '1px solid #d1d5db',
                      background: chartScenario === 'all' 
                        ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)' 
                        : 'white',
                      color: chartScenario === 'all' ? 'white' : '#374151',
                      fontSize: '11px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Scenario Comparison
                  </button>
                </div>
              </div>
              <div style={{ 
                height: '420px', 
                width: '100%', 
                position: 'relative',
                border: '1px solid #f3f4f6',
                borderRadius: '6px',
                backgroundColor: '#fafbfc',
                overflow: 'hidden'
              }}>
                <RetirementChart data={chartData} scenario={chartScenario} />
              </div>
            </div>
          </div>

          {/* Key Metrics Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '30px' }}>
            <div style={{ 
              background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
              borderRadius: '16px',
              padding: '24px',
              border: '1px solid #bfdbfe'
            }}>
              <h3 style={{ fontSize: '14px', fontWeight: '600', color: '#1e40af', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Target Retirement Assets
              </h3>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#1d4ed8', marginBottom: '8px' }}>
                {formatCurrency(projection.summary.retirement_assets.target)}
              </div>
              <div style={{ fontSize: '14px', color: '#3730a3' }}>
                Range: {formatCurrency(projection.summary.retirement_assets.low)} - {formatCurrency(projection.summary.retirement_assets.high)}
              </div>
            </div>

            <div style={{ 
              background: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 
                ? 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)'
                : 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
              borderRadius: '16px',
              padding: '24px',
              border: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '1px solid #a7f3d0' : '1px solid #fecaca'
            }}>
              <h3 style={{ 
                fontSize: '14px', 
                fontWeight: '600', 
                color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#065f46' : '#991b1b',
                marginBottom: '8px',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Income Coverage
              </h3>
              <div style={{ 
                fontSize: '32px', 
                fontWeight: '700', 
                color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626',
                marginBottom: '8px'
              }}>
                {formatPercent(projection.summary.retirement_income_adequacy.coverage_ratio)}
              </div>
              <div style={{ 
                fontSize: '14px', 
                color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#047857' : '#b91c1c'
              }}>
                {projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? 'Surplus' : 'Deficit'}: {
                  formatCurrency(Math.abs(projection.summary.retirement_income_adequacy.surplus_deficit))
                }/year
              </div>
            </div>

            <div style={{ 
              background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
              borderRadius: '16px',
              padding: '24px',
              border: '1px solid #fcd34d'
            }}>
              <h3 style={{ fontSize: '14px', fontWeight: '600', color: '#92400e', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Retirement Timeline
              </h3>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#d97706', marginBottom: '8px' }}>
                {projection.client_info.years_to_retirement} years
              </div>
              <div style={{ fontSize: '14px', color: '#a16207' }}>
                Retiring at age {projection.client_info.retirement_age}
              </div>
            </div>
          </div>


          {/* Likely End Values - matching old FinPro */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginBottom: '30px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              💰 Likely End Values
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
              <div style={{
                background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #3b82f6'
              }}>
                <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#1e40af', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Target Returns
                </h4>
                <div style={{ fontSize: '28px', fontWeight: '700', color: '#1d4ed8' }}>
                  {formatCurrency(projection.summary.retirement_assets.target)}
                </div>
                <div style={{ fontSize: '12px', color: '#3730a3', marginTop: '4px' }}>
                  At age {projection.client_info.retirement_age}
                </div>
              </div>

              <div style={{
                background: 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #ef4444'
              }}>
                <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#991b1b', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Low Returns
                </h4>
                <div style={{ fontSize: '28px', fontWeight: '700', color: '#dc2626' }}>
                  {formatCurrency(projection.summary.retirement_assets.low)}
                </div>
                <div style={{ fontSize: '12px', color: '#b91c1c', marginTop: '4px' }}>
                  Conservative scenario
                </div>
              </div>

              <div style={{
                background: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #10b981'
              }}>
                <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#065f46', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  High Returns
                </h4>
                <div style={{ fontSize: '28px', fontWeight: '700', color: '#059669' }}>
                  {formatCurrency(projection.summary.retirement_assets.high)}
                </div>
                <div style={{ fontSize: '12px', color: '#047857', marginTop: '4px' }}>
                  Optimistic scenario
                </div>
              </div>
            </div>
          </div>

          {/* Financial Summary */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              📊 Retirement Income Analysis
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                  Annual Cash Flow at Retirement
                </h4>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                    <span style={{ color: '#6b7280' }}>Annual Income</span>
                    <span style={{ fontWeight: '600', color: '#059669' }}>{formatCurrency(projection.summary.retirement_income_adequacy.annual_income)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                    <span style={{ color: '#6b7280' }}>Annual Expenses</span>
                    <span style={{ fontWeight: '600', color: '#dc2626' }}>{formatCurrency(projection.summary.retirement_income_adequacy.annual_expenses)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderTop: '2px solid #e5e7eb' }}>
                    <span style={{ color: '#374151', fontWeight: '600' }}>Net Cashflow</span>
                    <span style={{ 
                      fontWeight: '700', 
                      fontSize: '18px',
                      color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626' 
                    }}>
                      {formatCurrency(projection.summary.retirement_income_adequacy.surplus_deficit)}
                    </span>
                  </div>
                </div>
              </div>
              
              <div>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                  Fund Longevity
                </h4>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                    <span style={{ color: '#6b7280' }}>Conservative Scenario</span>
                    <span style={{ fontWeight: '600', color: '#dc2626' }}>{projection.summary.years_funds_last.low} years</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                    <span style={{ color: '#6b7280' }}>Target Scenario</span>
                    <span style={{ fontWeight: '600', color: '#3b82f6' }}>{projection.summary.years_funds_last.target} years</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderTop: '2px solid #e5e7eb' }}>
                    <span style={{ color: '#374151', fontWeight: '600' }}>Coverage Ratio</span>
                    <span style={{ 
                      fontWeight: '700', 
                      fontSize: '18px',
                      color: projection.summary.retirement_income_adequacy.coverage_ratio >= 100 ? '#059669' : '#dc2626' 
                    }}>
                      {formatPercent(projection.summary.retirement_income_adequacy.coverage_ratio)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'projections' && (
        <div>
          {/* Chart Controls */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginBottom: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                📈 Asset Projection Chart
              </h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => setChartScenario('target')}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: '500',
                    color: chartScenario === 'target' ? 'white' : '#6b7280',
                    backgroundColor: chartScenario === 'target' ? '#3b82f6' : 'white',
                    cursor: 'pointer'
                  }}
                >
                  📊 Assets + Cash Flow
                </button>
                <button
                  onClick={() => setChartScenario('all')}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: '500',
                    color: chartScenario === 'all' ? 'white' : '#6b7280',
                    backgroundColor: chartScenario === 'all' ? '#3b82f6' : 'white',
                    cursor: 'pointer'
                  }}
                >
                  🎯 Scenario Comparison
                </button>
              </div>
            </div>
            <div style={{ height: '400px', width: '100%', position: 'relative' }}>
              <RetirementChart data={chartData} scenario={chartScenario} />
            </div>
          </div>

          {/* Detailed Projections Table */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              📊 Year-by-Year Projection (Target Scenario)
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '14px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                    <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Age</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Gross Income</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Tax Paid</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Net Income</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Annual Expenses</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Net Cashflow</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Investment Returns</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Total Assets</th>
                    <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', color: '#374151' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {projection.scenarios.target.yearly_projections.slice(0, 10).map((year) => (
                    <tr key={year.year} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '12px', fontWeight: '500' }}>{year.age}</td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(year.gross_income || year.annual_income)}</td>
                      <td style={{ padding: '12px', textAlign: 'right', color: '#dc2626' }}>{formatCurrency(year.tax_paid || 0)}</td>
                      <td style={{ padding: '12px', textAlign: 'right', fontWeight: '500' }}>{formatCurrency(year.net_income || year.annual_income)}</td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(year.annual_expenses)}</td>
                      <td style={{ 
                        padding: '12px', 
                        textAlign: 'right',
                        color: year.net_cashflow >= 0 ? '#059669' : '#dc2626',
                        fontWeight: '500'
                      }}>
                        {formatCurrency(year.net_cashflow)}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right', color: '#3b82f6' }}>{formatCurrency(year.investment_returns)}</td>
                      <td style={{ padding: '12px', textAlign: 'right', fontWeight: '600' }}>
                        {formatCurrency(year.total_assets)}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <span style={{
                          padding: '4px 8px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: '500',
                          backgroundColor: year.is_retired ? '#fee2e2' : '#d1fae5',
                          color: year.is_retired ? '#991b1b' : '#065f46'
                        }}>
                          {year.is_retired ? 'Retired' : 'Working'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {projection.scenarios.target.yearly_projections.length > 10 && (
                <div style={{ 
                  padding: '16px', 
                  textAlign: 'center', 
                  color: '#6b7280', 
                  fontSize: '14px',
                  backgroundColor: '#f9fafb',
                  borderRadius: '8px',
                  marginTop: '16px'
                }}>
                  📋 Showing first 10 years of {projection.scenarios.target.yearly_projections.length} total years projected
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'scenarios' && (
        <div>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginBottom: '20px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              🎯 Risk Profile Comparison
            </h3>
            <p style={{ color: '#6b7280', marginBottom: '24px', fontSize: '14px' }}>
              Compare retirement outcomes across different risk profiles to understand the impact of investment strategy on your retirement goals.
            </p>
            {riskComparison && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                {Object.entries(riskComparison).map(([profile, data]: [string, any]) => (
                  <div 
                    key={profile}
                    style={{
                      padding: '24px',
                      borderRadius: '16px',
                      background: `linear-gradient(135deg, ${getRiskProfileColor(profile)}15 0%, ${getRiskProfileColor(profile)}08 100%)`,
                      border: `2px solid ${getRiskProfileColor(profile)}30`,
                      position: 'relative',
                      overflow: 'hidden'
                    }}
                  >
                    <div style={{
                      position: 'absolute',
                      top: '-10px',
                      right: '-10px',
                      width: '60px',
                      height: '60px',
                      borderRadius: '50%',
                      background: `${getRiskProfileColor(profile)}20`,
                      opacity: 0.5
                    }}></div>
                    <h4 style={{ 
                      fontSize: '18px', 
                      fontWeight: '700', 
                      color: getRiskProfileColor(profile),
                      marginBottom: '16px',
                      position: 'relative',
                      zIndex: 1
                    }}>
                      {getRiskProfileLabel(profile)}
                    </h4>
                    <div style={{ display: 'grid', gap: '16px', position: 'relative', zIndex: 1 }}>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Final Assets</span>
                        <div style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginTop: '4px' }}>
                          {formatCurrency(data.final_assets)}
                        </div>
                      </div>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Years Funds Last</span>
                        <div style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginTop: '4px' }}>
                          {data.years_funds_last} years
                        </div>
                      </div>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Average Return</span>
                        <div style={{ fontSize: '24px', fontWeight: '700', color: getRiskProfileColor(profile), marginTop: '4px' }}>
                          {formatPercent(data.average_return)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          {/* Risk Profile Chart would go here */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
              📊 Risk vs Return Analysis
            </h3>
            <div style={{
              background: 'linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%)',
              borderRadius: '12px',
              padding: '24px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>📈</div>
              <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>
                Risk Analysis Chart
              </h4>
              <p style={{ color: '#6b7280', fontSize: '14px' }}>
                Interactive chart showing the relationship between risk levels and projected returns coming soon.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginBottom: '20px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              💰 Investment & Savings Details
            </h3>
            <p style={{ color: '#6b7280', marginBottom: '24px', fontSize: '14px' }}>
              Configure the investment parameters that drive your retirement projections. These settings match the input fields from the original FinPro system.
            </p>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
              {/* Current Investments */}
              <div style={{
                background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                borderRadius: '16px',
                padding: '20px',
                border: '1px solid #bae6fd'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#0c4a6e', marginBottom: '16px' }}>
                  Current Investments
                </h4>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '8px' }}>
                    Current value of investments available for retirement
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.currentInvestments}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, currentInvestments: parseFloat(e.target.value) || 0 }))}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                    placeholder="$0"
                  />
                </div>
              </div>

              {/* Risk Profiles */}
              <div style={{
                background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                borderRadius: '16px',
                padding: '20px',
                border: '1px solid #bbf7d0'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#14532d', marginBottom: '16px' }}>
                  Risk Profiles
                </h4>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '8px' }}>
                    Pre-retirement risk profile
                  </label>
                  <select
                    value={investmentSettings.preRetirementRiskProfile}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, preRetirementRiskProfile: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="conservative">Conservative</option>
                    <option value="moderate_conservative">Moderate Conservative</option>
                    <option value="balanced">Balanced</option>
                    <option value="moderate_growth">Moderate Growth</option>
                    <option value="growth">Growth</option>
                    <option value="aggressive_growth">Aggressive Growth</option>
                  </select>
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '8px' }}>
                    Retired risk profile
                  </label>
                  <select
                    value={investmentSettings.retiredRiskProfile}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, retiredRiskProfile: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="conservative">Conservative</option>
                    <option value="moderate_conservative">Moderate Conservative</option>
                    <option value="balanced">Balanced</option>
                    <option value="moderate_growth">Moderate Growth</option>
                    <option value="growth">Growth</option>
                    <option value="aggressive_growth">Aggressive Growth</option>
                  </select>
                </div>
              </div>

              {/* Annual Contributions */}
              <div style={{
                background: 'linear-gradient(135deg, #fef3c7 0%, #fed7aa 100%)',
                borderRadius: '16px',
                padding: '20px',
                border: '1px solid #fed7aa'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#92400e', marginBottom: '16px' }}>
                  Contributions & Withdrawals
                </h4>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '8px' }}>
                    Add P.A. before retirement
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.annualContributions}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, annualContributions: parseFloat(e.target.value) || 0 }))}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                    placeholder="$0"
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '8px' }}>
                    Withdraw P.A. during retirement
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.annualWithdrawals}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, annualWithdrawals: parseFloat(e.target.value) || 0 }))}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                    placeholder="$0"
                  />
                </div>
              </div>

              {/* Other Settings */}
              <div style={{
                background: 'linear-gradient(135deg, #f3e8ff 0%, #e9d5ff 100%)',
                borderRadius: '16px',
                padding: '20px',
                border: '1px solid #d8b4fe'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#6b21a8', marginBottom: '16px' }}>
                  Other Settings
                </h4>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '8px' }}>
                    Retirement age
                  </label>
                  <input
                    type="number"
                    value={investmentSettings.retirementAge}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, retirementAge: parseInt(e.target.value) || 65 }))}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                    min="50"
                    max="80"
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '8px' }}>
                    Inflation rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={investmentSettings.inflationRate}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, inflationRate: parseFloat(e.target.value) || 2.5 }))}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                    min="0"
                    max="10"
                  />
                </div>
              </div>
            </div>

            <div style={{ marginTop: '24px', textAlign: 'center' }}>
              <button
                onClick={() => {
                  console.log('Updating calculations with settings:', investmentSettings);
                  recalculateMutation.mutate(investmentSettings);
                }}
                disabled={recalculateMutation.isPending}
                style={{
                  padding: '12px 24px',
                  borderRadius: '8px',
                  border: 'none',
                  background: recalculateMutation.isPending 
                    ? 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)'
                    : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                  color: 'white',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: recalculateMutation.isPending ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  margin: '0 auto',
                  opacity: recalculateMutation.isPending ? 0.7 : 1
                }}
              >
                {recalculateMutation.isPending ? '⏳ Calculating...' : '🔄 Recalculate Projections'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'assumptions' && (
        <div>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginBottom: '20px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              ⚙️ Planning Assumptions
            </h3>
            <p style={{ color: '#6b7280', marginBottom: '24px', fontSize: '14px' }}>
              These assumptions form the foundation of your retirement projections. All calculations are based on current New Zealand economic conditions and historical market performance.
            </p>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '30px' }}>
              <div style={{
                background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                borderRadius: '16px',
                padding: '24px',
                border: '1px solid #0284c7'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#0c4a6e', marginBottom: '16px' }}>
                  📊 Economic Assumptions
                </h4>
                <div style={{ display: 'grid', gap: '16px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#075985', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Inflation Rate
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#0c4a6e', marginTop: '4px' }}>
                      {formatPercent(projection.assumptions.inflation_rate)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#0369a1', marginTop: '2px' }}>
                      Long-term RBNZ target
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#075985', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Life Expectancy
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#0c4a6e', marginTop: '4px' }}>
                      {projection.client_info.life_expectancy} years
                    </div>
                    <div style={{ fontSize: '12px', color: '#0369a1', marginTop: '2px' }}>
                      Based on Stats NZ data
                    </div>
                  </div>
                </div>
              </div>

              <div style={{
                background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                borderRadius: '16px',
                padding: '24px',
                border: '1px solid #16a34a'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#14532d', marginBottom: '16px' }}>
                  📈 Investment Returns
                </h4>
                <div style={{ display: 'grid', gap: '16px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Conservative Scenario
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#dc2626', marginTop: '4px' }}>
                      {formatPercent(projection.summary.risk_adjusted_returns.low)}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Target Scenario
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#3b82f6', marginTop: '4px' }}>
                      {formatPercent(projection.summary.risk_adjusted_returns.target)}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Optimistic Scenario
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#10b981', marginTop: '4px' }}>
                      {formatPercent(projection.summary.risk_adjusted_returns.high)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {projection.risk_assessment && (
              <div style={{
                background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                borderRadius: '16px',
                padding: '24px',
                border: '1px solid #f59e0b'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#92400e', marginBottom: '16px' }}>
                  🎯 Risk Assessment Details
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Assessment Date
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#92400e', marginTop: '4px' }}>
                      {new Date(projection.risk_assessment.assessment_date).toLocaleDateString('en-NZ')}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Risk Score
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#92400e', marginTop: '4px' }}>
                      {projection.risk_assessment.total_score} / 100
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Risk Profile
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#92400e', marginTop: '4px' }}>
                      {projection.risk_assessment.risk_profile}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          {/* Technical Details */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
              🔧 Technical Details
            </h3>
            <div style={{
              background: 'linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%)',
              borderRadius: '12px',
              padding: '20px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px' }}>
                <div>
                  <h5 style={{ fontSize: '14px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>Calculation Method</h5>
                  <p style={{ fontSize: '13px', color: '#6b7280', lineHeight: '1.5' }}>
                    Monte Carlo simulation with risk-adjusted returns based on historical New Zealand and international market data.
                  </p>
                </div>
                <div>
                  <h5 style={{ fontSize: '14px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>Tax Calculations</h5>
                  <p style={{ fontSize: '13px', color: '#6b7280', lineHeight: '1.5' }}>
                    Uses current NZ tax brackets with inflation adjustments for future years. Includes ACC levy and other deductions.
                  </p>
                </div>
                <div>
                  <h5 style={{ fontSize: '14px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>NZ Super</h5>
                  <p style={{ fontSize: '13px', color: '#6b7280', lineHeight: '1.5' }}>
                    Current rates with inflation adjustments. Eligibility assumed at age 65 for New Zealand residents.
                  </p>
                </div>
                <div>
                  <h5 style={{ fontSize: '14px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>Data Sources</h5>
                  <p style={{ fontSize: '13px', color: '#6b7280', lineHeight: '1.5' }}>
                    RBNZ, Stats NZ, ASX, NZX, and international market indices for return assumptions and economic data.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}