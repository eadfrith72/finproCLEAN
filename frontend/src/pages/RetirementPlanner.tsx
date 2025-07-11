import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';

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
  annual_income: number;
  annual_expenses: number;
  net_cashflow: number;
  investment_returns: number;
  total_assets: number;
  risk_profile: string;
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

export default function RetirementPlanner() {
  const { id } = useParams<{ id: string }>();
  const clientId = parseInt(id || '0');
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState<'projection' | 'scenarios' | 'assumptions'>('projection');
  const [chartScenario, setChartScenario] = useState<'target' | 'all'>('target');

  const { data: projection, isLoading, error } = useQuery({
    queryKey: ['retirement-projection', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/risk-adjusted-projection`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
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
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#dc2626', marginBottom: '16px' }}>Error loading projections</p>
          <Link to={`/clients/${clientId}`} style={{ color: '#3b82f6', textDecoration: 'none' }}>
            Return to Client Profile
          </Link>
        </div>
      </div>
    );
  }

  const chartData = {
    labels: projection.scenarios.target.yearly_projections.map(y => y.age),
    datasets: chartScenario === 'all' ? [
      {
        label: 'High Scenario',
        data: projection.scenarios.high.yearly_projections.map(y => y.total_assets),
        color: '#10b981'
      },
      {
        label: 'Target Scenario',
        data: projection.scenarios.target.yearly_projections.map(y => y.total_assets),
        color: '#3b82f6'
      },
      {
        label: 'Low Scenario',
        data: projection.scenarios.low.yearly_projections.map(y => y.total_assets),
        color: '#ef4444'
      }
    ] : [
      {
        label: 'Total Assets',
        data: projection.scenarios.target.yearly_projections.map(y => y.total_assets),
        color: '#3b82f6'
      }
    ]
  };

  // Custom Chart Component
  const RetirementChart = ({ data, scenario }: { data: any; scenario: string }) => {
    const chartWidth = 800;
    const chartHeight = 400;
    const padding = { top: 40, right: 60, bottom: 60, left: 80 };
    const innerWidth = chartWidth - padding.left - padding.right;
    const innerHeight = chartHeight - padding.top - padding.bottom;

    // Find min and max values across all datasets
    const allValues = data.datasets.flatMap((d: any) => d.data);
    const maxValue = Math.max(...allValues);
    const minValue = Math.min(0, ...allValues);
    const valueRange = maxValue - minValue;

    // Create scales
    const xScale = (index: number) => padding.left + (index / (data.labels.length - 1)) * innerWidth;
    const yScale = (value: number) => chartHeight - padding.bottom - ((value - minValue) / valueRange) * innerHeight;

    // Create path for line
    const createPath = (dataset: any) => {
      return dataset.data
        .map((value: number, index: number) => `${index === 0 ? 'M' : 'L'} ${xScale(index)} ${yScale(value)}`)
        .join(' ');
    };

    // Create area path
    const createArea = (dataset: any) => {
      const linePath = createPath(dataset);
      const lastIndex = dataset.data.length - 1;
      return `${linePath} L ${xScale(lastIndex)} ${yScale(0)} L ${xScale(0)} ${yScale(0)} Z`;
    };

    return (
      <div style={{ width: '100%', overflow: 'auto' }}>
        <svg 
          width={chartWidth} 
          height={chartHeight} 
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ width: '100%', height: 'auto', minWidth: `${chartWidth}px` }}
        >
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padding.top + (1 - ratio) * innerHeight;
            const value = minValue + ratio * valueRange;
            return (
              <g key={ratio}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={chartWidth - padding.right}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeDasharray="3,3"
                />
                <text
                  x={padding.left - 10}
                  y={y + 5}
                  textAnchor="end"
                  fontSize="12"
                  fill="#6b7280"
                >
                  {formatCurrency(value)}
                </text>
              </g>
            );
          })}

          {/* X-axis labels */}
          {data.labels.filter((_: any, i: number) => i % Math.ceil(data.labels.length / 10) === 0).map((age: number, index: number) => {
            const actualIndex = data.labels.indexOf(age);
            return (
              <text
                key={actualIndex}
                x={xScale(actualIndex)}
                y={chartHeight - padding.bottom + 20}
                textAnchor="middle"
                fontSize="12"
                fill="#6b7280"
              >
                {age}
              </text>
            );
          })}

          {/* Chart areas and lines */}
          {data.datasets.map((dataset: any, index: number) => (
            <g key={index}>
              {/* Area fill */}
              <path
                d={createArea(dataset)}
                fill={dataset.color}
                fillOpacity="0.1"
              />
              {/* Line */}
              <path
                d={createPath(dataset)}
                fill="none"
                stroke={dataset.color}
                strokeWidth="2"
              />
              {/* Data points */}
              {dataset.data.filter((_: any, i: number) => i % Math.ceil(dataset.data.length / 20) === 0).map((value: number, pointIndex: number) => {
                const actualIndex = pointIndex * Math.ceil(dataset.data.length / 20);
                return (
                  <circle
                    key={actualIndex}
                    cx={xScale(actualIndex)}
                    cy={yScale(value)}
                    r="3"
                    fill={dataset.color}
                  />
                );
              })}
            </g>
          ))}

          {/* Axis labels */}
          <text
            x={chartWidth / 2}
            y={chartHeight - 10}
            textAnchor="middle"
            fontSize="14"
            fontWeight="600"
            fill="#374151"
          >
            Age
          </text>
          <text
            x={20}
            y={chartHeight / 2}
            textAnchor="middle"
            fontSize="14"
            fontWeight="600"
            fill="#374151"
            transform={`rotate(-90 20 ${chartHeight / 2})`}
          >
            Total Assets
          </text>

          {/* Legend */}
          <g transform={`translate(${chartWidth - padding.right - 150}, ${padding.top})`}>
            {data.datasets.map((dataset: any, index: number) => (
              <g key={index} transform={`translate(0, ${index * 25})`}>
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
                >
                  {dataset.label}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '30px' }}>
        <Link
          to={`/clients/${clientId}`}
          style={{ 
            color: '#6b7280', 
            textDecoration: 'none', 
            fontSize: '14px',
            display: 'inline-flex',
            alignItems: 'center',
            marginBottom: '10px'
          }}
        >
          ← Back to Client Profile
        </Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 'bold', margin: 0, color: '#1f2937' }}>
              Retirement Planning
            </h1>
            <p style={{ color: '#6b7280', margin: '4px 0 0 0' }}>
              {projection.client_info.name} • Age {projection.client_info.current_age}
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
            <button className="btn btn-primary" style={{ backgroundColor: '#059669' }}>
              📄 Generate Report
            </button>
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
        marginBottom: '20px',
        display: 'inline-flex',
        gap: '4px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
      }}>
        <button
          onClick={() => setActiveTab('projection')}
          style={{
            padding: '10px 20px',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'projection' ? 'white' : '#6b7280',
            background: activeTab === 'projection' 
              ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
              : 'transparent',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          Projection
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
      {activeTab === 'projection' && (
        <div>
          {/* Chart Controls */}
          <div className="card" style={{ marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                Asset Projection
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
                  Target Only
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
                  All Scenarios
                </button>
              </div>
            </div>
            <div style={{ height: '400px', width: '100%', position: 'relative' }}>
              <RetirementChart data={chartData} scenario={chartScenario} />
            </div>
          </div>

          {/* Detailed Projections Table */}
          <div className="card">
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              Year-by-Year Projection (Target Scenario)
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '14px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                    <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Age</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151' }}>Annual Income</th>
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
                      <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(year.annual_income)}</td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(year.annual_expenses)}</td>
                      <td style={{ 
                        padding: '12px', 
                        textAlign: 'right',
                        color: year.net_cashflow >= 0 ? '#059669' : '#dc2626',
                        fontWeight: '500'
                      }}>
                        {formatCurrency(year.net_cashflow)}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(year.investment_returns)}</td>
                      <td style={{ padding: '12px', textAlign: 'right', fontWeight: '600' }}>
                        {formatCurrency(year.total_assets)}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '4px',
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
                <div style={{ padding: '16px', textAlign: 'center', color: '#6b7280', fontSize: '14px' }}>
                  Showing first 10 years of {projection.scenarios.target.yearly_projections.length} total years
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'scenarios' && (
        <div>
          <div className="card" style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              Risk Profile Comparison
            </h3>
            {riskComparison && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
                {Object.entries(riskComparison).map(([profile, data]: [string, any]) => (
                  <div 
                    key={profile}
                    style={{
                      padding: '20px',
                      borderRadius: '12px',
                      backgroundColor: '#f9fafb',
                      border: '1px solid #e5e7eb'
                    }}
                  >
                    <h4 style={{ 
                      fontSize: '16px', 
                      fontWeight: '600', 
                      color: getRiskProfileColor(profile),
                      marginBottom: '12px'
                    }}>
                      {getRiskProfileLabel(profile)}
                    </h4>
                    <div style={{ display: 'grid', gap: '8px' }}>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280' }}>Final Assets:</span>
                        <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
                          {formatCurrency(data.final_assets)}
                        </div>
                      </div>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280' }}>Years Funds Last:</span>
                        <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
                          {data.years_funds_last} years
                        </div>
                      </div>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280' }}>Average Return:</span>
                        <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
                          {formatPercent(data.average_return)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'assumptions' && (
        <div>
          <div className="card">
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
              Planning Assumptions
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                  General Assumptions
                </h4>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                      Inflation Rate
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
                      {formatPercent(projection.assumptions.inflation_rate)}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                      Life Expectancy
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
                      {projection.client_info.life_expectancy} years
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                  Risk-Adjusted Returns
                </h4>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                      Low Scenario
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '500', color: '#dc2626' }}>
                      {formatPercent(projection.summary.risk_adjusted_returns.low)}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                      Target Scenario
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '500', color: '#3b82f6' }}>
                      {formatPercent(projection.summary.risk_adjusted_returns.target)}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                      High Scenario
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '500', color: '#10b981' }}>
                      {formatPercent(projection.summary.risk_adjusted_returns.high)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {projection.risk_assessment && (
              <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid #e5e7eb' }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                  Risk Assessment Details
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                      Assessment Date
                    </label>
                    <div style={{ fontSize: '16px', color: '#1f2937' }}>
                      {new Date(projection.risk_assessment.assessment_date).toLocaleDateString('en-NZ')}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                      Total Score
                    </label>
                    <div style={{ fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
                      {projection.risk_assessment.total_score} / 100
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}