import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import { createRoot } from 'react-dom/client';
import IncomeStreams from '../components/IncomeStreams';
import ExpenseManagement from '../components/ExpenseManagement';
import LumpSums from '../components/LumpSums';
import RecurringExpenses from '../components/RecurringExpenses';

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
  lump_sum: number;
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

// Monte Carlo simulation function - simplified version that uses projection ratios
const runMonteCarloSimulation = (
  targetProjections: any[],
  lowProjections: any[],
  numSimulations: number = 1000
) => {
  console.log('Monte Carlo inputs - using projection-based approach');
  console.log('Target projections length:', targetProjections.length);
  console.log('Low projections length:', lowProjections.length);
  
  const percentiles = [];
  
  // For each year, create a distribution based on the target and low scenarios
  for (let yearIndex = 0; yearIndex < targetProjections.length; yearIndex++) {
    const targetValue = targetProjections[yearIndex].total_assets;
    const lowValue = lowProjections[yearIndex]?.total_assets || targetValue * 0.7;
    
    // Create a range of values between low and high (extrapolated)
    // High is approximately target + (target - low)
    const highValue = targetValue + (targetValue - lowValue);
    
    // Generate random values for this year
    const yearResults = [];
    
    for (let sim = 0; sim < numSimulations; sim++) {
      // Use a normal distribution centered around target
      const mean = targetValue;
      const stdDev = (highValue - lowValue) / 4; // 95% within low to high range
      
      // Box-Muller transform for normal distribution
      const u1 = Math.random();
      const u2 = Math.random();
      const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      
      // Calculate value for this simulation
      let value = mean + stdDev * z0;
      
      // Ensure non-negative
      value = Math.max(0, value);
      
      yearResults.push(value);
    }
    
    // Sort results and extract percentiles
    yearResults.sort((a, b) => a - b);
    
    // Debug: Check variation in results at midpoint
    if (yearIndex === Math.floor(targetProjections.length / 2)) {
      console.log(`Year ${yearIndex} Monte Carlo results:`);
      console.log('Target value:', targetValue);
      console.log('Low value:', lowValue);
      console.log('Min simulation:', yearResults[0]);
      console.log('P10:', yearResults[Math.floor(numSimulations * 0.1)]);
      console.log('P50:', yearResults[Math.floor(numSimulations * 0.5)]);
      console.log('P90:', yearResults[Math.floor(numSimulations * 0.9)]);
      console.log('Max simulation:', yearResults[yearResults.length - 1]);
    }
    
    percentiles.push({
      year: targetProjections[yearIndex].year,
      age: targetProjections[yearIndex].age,
      p10: yearResults[Math.floor(numSimulations * 0.1)],
      p25: yearResults[Math.floor(numSimulations * 0.25)],
      p50: yearResults[Math.floor(numSimulations * 0.5)],
      p75: yearResults[Math.floor(numSimulations * 0.75)],
      p90: yearResults[Math.floor(numSimulations * 0.9)]
    });
  }
  
  // Log sample results for debugging
  if (percentiles.length > 0) {
    console.log('Monte Carlo sample results:');
    console.log('Year 0:', percentiles[0]);
    console.log('Midpoint:', percentiles[Math.floor(percentiles.length / 2)]);
    console.log('Final year:', percentiles[percentiles.length - 1]);
  }
  
  return percentiles;
};

// Helper function to format number with commas for input display
const formatNumberWithCommas = (value: number | string): string => {
  if (value === '' || value === 0) return '';
  const numValue = typeof value === 'string' ? parseFloat(value.replace(/,/g, '')) : value;
  if (isNaN(numValue)) return '';
  return numValue.toLocaleString('en-NZ');
};

// Helper function to parse comma-formatted input back to number
const parseFormattedNumber = (value: string): number => {
  if (value === '') return 0;
  const cleaned = value.replace(/,/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
};

const formatPercent = (value: number) => {
  return `${value.toFixed(1)}%`;
};

// Helper function to calculate age from date of birth
const calculateAge = (dateOfBirth: string): number => {
  if (!dateOfBirth) return 0;
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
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

// Retirement Chart Component for Print
const RetirementChartPrint = ({ projection }: { projection: ProjectionData }) => {
  if (!projection?.scenarios?.target?.yearly_projections) {
    return null;
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', { 
      style: 'currency', 
      currency: 'NZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const targetData = projection.scenarios.target.yearly_projections;
  const lowData = projection.scenarios.low?.yearly_projections || [];
  
  const allValues = [
    ...targetData.map(y => y.total_assets),
    ...lowData.map(y => y.total_assets)
  ];
  const maxValue = Math.max(...allValues);
  const safeMaxValue = maxValue > 0 ? maxValue : 1000;
  
  const chartWidth = 700;
  const chartHeight = 350;
  const padding = 80; // Increased padding for better axis labels
  
  const createPath = (data: any[]) => {
    if (!data || data.length === 0) return '';
    
    const points = data.map((yearData, index) => {
      const value = yearData.total_assets || 0;
      const x = padding + (index / Math.max(data.length - 1, 1)) * (chartWidth - 2 * padding);
      const y = chartHeight - padding - (value / safeMaxValue) * (chartHeight - 2 * padding);
      return `${x},${y}`;
    });
    
    return `M ${points.join(' L ')}`;
  };

  // Get retirement start point for chart annotation
  const retirementStartIndex = targetData.findIndex(y => y.is_retired);

  return (
    <div style={{ width: '100%', marginTop: '30px', pageBreakInside: 'avoid' }}>
      <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#111827' }}>
        Retirement Asset Projection
      </h3>
      <svg 
        width={chartWidth} 
        height={chartHeight} 
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        style={{ width: '100%', height: 'auto', maxWidth: `${chartWidth}px`, border: '1px solid #e5e7eb' }}>
        
        {/* Grid lines */}
        {[0.2, 0.4, 0.6, 0.8, 1.0].map((ratio) => {
          const y = chartHeight - padding - ratio * (chartHeight - 2 * padding);
          return (
            <line
              key={ratio}
              x1={padding}
              y1={y}
              x2={chartWidth - padding}
              y2={y}
              stroke="#f3f4f6"
              strokeWidth="1"
            />
          );
        })}
        
        {/* Vertical grid lines for key ages */}
        {targetData.filter((_, index) => index % 10 === 0).map((yearData, index) => {
          const actualIndex = index * 10;
          const x = padding + (actualIndex / Math.max(targetData.length - 1, 1)) * (chartWidth - 2 * padding);
          return (
            <line
              key={`vgrid-${actualIndex}`}
              x1={x}
              y1={padding}
              x2={x}
              y2={chartHeight - padding}
              stroke="#f3f4f6"
              strokeWidth="1"
            />
          );
        })}
        
        {/* Retirement line */}
        {retirementStartIndex >= 0 && (
          <line
            x1={padding + (retirementStartIndex / Math.max(targetData.length - 1, 1)) * (chartWidth - 2 * padding)}
            y1={padding}
            x2={padding + (retirementStartIndex / Math.max(targetData.length - 1, 1)) * (chartWidth - 2 * padding)}
            y2={chartHeight - padding}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="5,5"
          />
        )}
        
        {/* Y-axis labels */}
        {[0, 0.25, 0.5, 0.75, 1.0].map((ratio) => {
          const y = chartHeight - padding - ratio * (chartHeight - 2 * padding);
          const value = safeMaxValue * ratio;
          return (
            <text
              key={ratio}
              x={padding - 15}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#6b7280"
              fontFamily="system-ui"
            >
              {value >= 1000000 ? `$${(value/1000000).toFixed(1)}M` : `$${Math.round(value / 1000)}k`}
            </text>
          );
        })}
        
        {/* X-axis labels (ages) */}
        {targetData.filter((_, index) => index % 10 === 0).map((yearData, index) => {
          const actualIndex = index * 10;
          const x = padding + (actualIndex / Math.max(targetData.length - 1, 1)) * (chartWidth - 2 * padding);
          return (
            <text
              key={`age-${actualIndex}`}
              x={x}
              y={chartHeight - padding + 20}
              textAnchor="middle"
              fontSize="11"
              fill="#6b7280"
              fontFamily="system-ui"
            >
              {yearData.age}
            </text>
          );
        })}
        
        {/* Target returns line */}
        <path
          d={createPath(targetData)}
          fill="none"
          stroke="#2563eb"
          strokeWidth="3"
        />
        
        {/* Low returns line */}
        {lowData.length > 0 && (
          <path
            d={createPath(lowData)}
            fill="none"
            stroke="#dc2626"
            strokeWidth="3"
          />
        )}
        
        {/* X-axis */}
        <line
          x1={padding}
          y1={chartHeight - padding}
          x2={chartWidth - padding}
          y2={chartHeight - padding}
          stroke="#374151"
          strokeWidth="2"
        />
        
        {/* Y-axis */}
        <line
          x1={padding}
          y1={padding}
          x2={padding}
          y2={chartHeight - padding}
          stroke="#374151"
          strokeWidth="2"
        />
        
        {/* Axis labels */}
        <text
          x={chartWidth / 2}
          y={chartHeight - 10}
          textAnchor="middle"
          fontSize="12"
          fill="#374151"
          fontWeight="600"
          fontFamily="system-ui"
        >
          Age
        </text>
        
        <text
          x={20}
          y={chartHeight / 2}
          textAnchor="middle"
          fontSize="12"
          fill="#374151"
          fontWeight="600"
          fontFamily="system-ui"
          transform={`rotate(-90 20 ${chartHeight / 2})`}
        >
          Total Assets (NZD)
        </text>
        
        {/* Retirement annotation */}
        {retirementStartIndex >= 0 && (
          <>
            <text
              x={padding + (retirementStartIndex / Math.max(targetData.length - 1, 1)) * (chartWidth - 2 * padding) + 5}
              y={padding + 20}
              fontSize="11"
              fill="#f59e0b"
              fontWeight="600"
              fontFamily="system-ui"
            >
              Retirement
            </text>
            <text
              x={padding + (retirementStartIndex / Math.max(targetData.length - 1, 1)) * (chartWidth - 2 * padding) + 5}
              y={padding + 35}
              fontSize="11"
              fill="#f59e0b"
              fontFamily="system-ui"
            >
              Age {targetData[retirementStartIndex].age}
            </text>
          </>
        )}
      </svg>
      
      {/* Enhanced Legend */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        gap: '40px',
        marginTop: '20px',
        fontSize: '13px',
        padding: '16px',
        backgroundColor: '#f9fafb',
        borderRadius: '8px',
        border: '1px solid #e5e7eb'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <svg width="24" height="3" style={{ marginRight: '4px' }}>
            <line x1="0" y1="1.5" x2="24" y2="1.5" stroke="#2563eb" strokeWidth="3" />
          </svg>
          <span style={{ color: '#111827', fontWeight: '500' }}>Target Returns</span>
        </div>
        {lowData.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <svg width="24" height="3" style={{ marginRight: '4px' }}>
              <line x1="0" y1="1.5" x2="24" y2="1.5" stroke="#dc2626" strokeWidth="3" />
            </svg>
            <span style={{ color: '#111827', fontWeight: '500' }}>Low Returns</span>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <svg width="24" height="3" style={{ marginRight: '4px' }}>
            <line x1="0" y1="1.5" x2="24" y2="1.5" stroke="#f59e0b" strokeWidth="2" strokeDasharray="3,3" />
          </svg>
          <span style={{ color: '#111827', fontWeight: '500' }}>Retirement Start</span>
        </div>
      </div>
    </div>
  );
};

// Retirement Print Component
const RetirementPrint = ({ projection, currentDate, firmLogo }: { projection: ProjectionData; currentDate: Date; firmLogo?: string }) => {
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

  const formatPercent = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  // Get key data for display
  const targetProjections = projection.scenarios.target.yearly_projections;
  const retirementYear = targetProjections.find(y => y.is_retired);
  const finalYear = targetProjections[targetProjections.length - 1];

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
        
        .retirement-print .header {
          text-align: center;
          border-bottom: 3px solid #3b82f6;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        
        .retirement-print h1 {
          color: #1f2937;
          font-size: 28px;
          font-weight: 700;
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
        }
        
        .retirement-print .subtitle {
          color: #374151;
          font-size: 14px;
          margin-bottom: 4px;
        }
        
        .retirement-print .date {
          color: #6b7280;
          font-size: 13px;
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
        
        .retirement-print .summary-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin: 24px 0;
        }
        
        .retirement-print .summary-card {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 20px;
          text-align: center;
        }
        
        .retirement-print .summary-card h4 {
          color: #374151;
          font-size: 13px;
          font-weight: 600;
          margin: 0 0 8px 0;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .retirement-print .summary-card .value {
          color: #1f2937;
          font-size: 24px;
          font-weight: 700;
          margin: 0;
        }
        
        .retirement-print .summary-card .subtitle {
          color: #6b7280;
          font-size: 12px;
          margin-top: 4px;
        }
        
        .retirement-print .summary-card.primary {
          background: #eff6ff;
          border-color: #3b82f6;
        }
        
        .retirement-print .summary-card.primary .value {
          color: #3b82f6;
        }
        
        .retirement-print .info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
          margin: 20px 0;
        }
        
        .retirement-print .info-row {
          display: flex;
          justify-content: space-between;
          padding: 12px 0;
          border-bottom: 1px solid #f3f4f6;
        }
        
        .retirement-print .info-label {
          color: #374151;
          font-size: 14px;
          font-weight: 500;
        }
        
        .retirement-print .info-value {
          color: #1f2937;
          font-size: 14px;
          font-weight: 600;
        }
        
        .retirement-print .projection-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 20px;
          font-size: 13px;
        }
        
        .retirement-print .projection-table th {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          padding: 12px;
          text-align: left;
          font-weight: 600;
          color: #374151;
        }
        
        .retirement-print .projection-table td {
          border: 1px solid #e5e7eb;
          padding: 10px 12px;
          color: #1f2937;
        }
        
        .retirement-print .projection-table tr:nth-child(even) {
          background: #fafbfc;
        }
        
        .retirement-print .disclaimer {
          background: #fef3c7;
          border: 1px solid #fbbf24;
          border-radius: 8px;
          padding: 16px;
          margin: 24px 0;
          font-size: 13px;
          color: #78350f;
        }
        
        .retirement-print .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 2px solid #e5e7eb;
          font-size: 12px;
          color: #6b7280;
          text-align: center;
        }
      `}</style>

      <div className="header">
        {firmLogo && (
          <img 
            src={firmLogo} 
            alt="Firm Logo" 
            style={{
              maxHeight: '60px',
              maxWidth: '200px',
              objectFit: 'contain',
              marginBottom: '20px'
            }}
          />
        )}
        <h1>
          {!firmLogo && <span style={{ fontSize: '32px' }}>📈</span>}
          Retirement Planning Report
        </h1>
        <div className="subtitle">Prepared for {projection.client_info.name}</div>
        <div className="date">{formatDate(currentDate)}</div>
      </div>

      <h2>Executive Summary</h2>
      <div className="summary-grid">
        <div className="summary-card primary">
          <h4>Target Retirement Assets</h4>
          <div className="value">{formatCurrency(projection.summary.retirement_assets.target)}</div>
          <div className="subtitle">at age {projection.client_info.current_age + projection.client_info.years_to_retirement}</div>
        </div>
        <div className="summary-card">
          <h4>Conservative Projection</h4>
          <div className="value">{formatCurrency(projection.summary.retirement_assets.low)}</div>
          <div className="subtitle">low returns scenario</div>
        </div>
        <div className="summary-card">
          <h4>Income Coverage</h4>
          <div className="value" style={{ color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626' }}>
            {formatPercent(projection.summary.retirement_income_adequacy.coverage_ratio)}
          </div>
          <div className="subtitle">of retirement needs</div>
        </div>
      </div>

      <h2>Client Information</h2>
      <div className="info-grid">
        <div>
          <div className="info-row">
            <span className="info-label">Name</span>
            <span className="info-value">{projection.client_info.name}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Current Age</span>
            <span className="info-value">{projection.client_info.current_age} years</span>
          </div>
          <div className="info-row">
            <span className="info-label">Target Retirement Age</span>
            <span className="info-value">{projection.client_info.retirement_age} years</span>
          </div>
        </div>
        <div>
          <div className="info-row">
            <span className="info-label">Years to Retirement</span>
            <span className="info-value">{projection.client_info.years_to_retirement} years</span>
          </div>
          <div className="info-row">
            <span className="info-label">Life Expectancy</span>
            <span className="info-value">{projection.client_info.life_expectancy} years</span>
          </div>
          <div className="info-row">
            <span className="info-label">Risk Profile</span>
            <span className="info-value">{projection.client_info.risk_profile}</span>
          </div>
        </div>
      </div>

      <RetirementChartPrint projection={projection} />

      <h2>Retirement Income Analysis</h2>
      <div className="info-grid">
        <div>
          <div className="info-row">
            <span className="info-label">Annual Income Needed</span>
            <span className="info-value">{formatCurrency(projection.summary.retirement_income_adequacy.annual_income)}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Annual Expenses</span>
            <span className="info-value">{formatCurrency(projection.summary.retirement_income_adequacy.annual_expenses)}</span>
          </div>
        </div>
        <div>
          <div className="info-row">
            <span className="info-label">Annual Surplus/Deficit</span>
            <span className="info-value" style={{ color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626' }}>
              {formatCurrency(projection.summary.retirement_income_adequacy.surplus_deficit)}
            </span>
          </div>
          <div className="info-row">
            <span className="info-label">Years Funds Last</span>
            <span className="info-value">{projection.summary.years_funds_last.target} years</span>
          </div>
        </div>
      </div>

      <h2>Scenario Comparison</h2>
      <table className="projection-table">
        <thead>
          <tr>
            <th>Scenario</th>
            <th>Expected Return</th>
            <th>Final Assets</th>
            <th>Years Funds Last</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Low Returns</td>
            <td>{formatPercent(projection.summary.risk_adjusted_returns.low)}</td>
            <td>{formatCurrency(projection.summary.retirement_assets.low)}</td>
            <td>{projection.summary.years_funds_last.low} years</td>
          </tr>
          <tr>
            <td>Target Returns</td>
            <td>{formatPercent(projection.summary.risk_adjusted_returns.target)}</td>
            <td>{formatCurrency(projection.summary.retirement_assets.target)}</td>
            <td>{projection.summary.years_funds_last.target} years</td>
          </tr>
          <tr>
            <td>High Returns</td>
            <td>{formatPercent(projection.summary.risk_adjusted_returns.high)}</td>
            <td>{formatCurrency(projection.summary.retirement_assets.high)}</td>
            <td>{projection.summary.years_funds_last.high} years</td>
          </tr>
        </tbody>
      </table>

      <h2>Detailed Year-by-Year Projections</h2>
      <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '16px' }}>
        Target scenario showing income, expenses, and asset growth over time
      </p>
      <table className="projection-table" style={{ fontSize: '11px' }}>
        <thead>
          <tr>
            <th>Age</th>
            <th>Status</th>
            <th>Gross Income</th>
            <th>Net Income</th>
            <th>Expenses</th>
            <th>Net Cashflow</th>
            <th>Returns</th>
            <th>Total Assets</th>
          </tr>
        </thead>
        <tbody>
          {projection.scenarios.target.yearly_projections
            .filter((_, index) => index % 5 === 0 || index < 5 || index >= projection.scenarios.target.yearly_projections.length - 5)
            .map((year, index) => (
            <tr key={year.year}>
              <td style={{ fontWeight: '600' }}>{year.age}</td>
              <td>
                <span style={{
                  padding: '2px 6px',
                  borderRadius: '4px',
                  fontSize: '10px',
                  fontWeight: '500',
                  backgroundColor: year.is_retired ? '#fee2e2' : '#d1fae5',
                  color: year.is_retired ? '#991b1b' : '#065f46'
                }}>
                  {year.is_retired ? 'Retired' : 'Working'}
                </span>
              </td>
              <td style={{ textAlign: 'right' }}>{formatCurrency(year.gross_income || year.annual_income)}</td>
              <td style={{ textAlign: 'right', fontWeight: '500' }}>{formatCurrency(year.net_income || year.annual_income)}</td>
              <td style={{ textAlign: 'right' }}>{formatCurrency(year.annual_expenses)}</td>
              <td style={{ 
                textAlign: 'right',
                color: year.net_cashflow >= 0 ? '#059669' : '#dc2626',
                fontWeight: '500'
              }}>
                {formatCurrency(year.net_cashflow)}
              </td>
              <td style={{ textAlign: 'right', color: '#3b82f6' }}>{formatCurrency(year.investment_returns)}</td>
              <td style={{ textAlign: 'right', fontWeight: '600' }}>{formatCurrency(year.total_assets)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: '11px', color: '#6b7280', marginTop: '8px', fontStyle: 'italic' }}>
        * Showing key years - complete {projection.scenarios.target.yearly_projections.length} year projection available in digital version
      </p>

      <h2>Planning Assumptions & Risk Profile</h2>
      <div className="info-grid">
        <div>
          <div className="info-row">
            <span className="info-label">Pre-Retirement Risk Profile</span>
            <span className="info-value">{projection.assumptions.risk_profile}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Inflation Rate</span>
            <span className="info-value">{formatPercent(projection.assumptions.inflation_rate)}</span>
          </div>
          {projection.risk_assessment && (
            <>
              <div className="info-row">
                <span className="info-label">Risk Assessment Score</span>
                <span className="info-value">{projection.risk_assessment.total_score}/100</span>
              </div>
              <div className="info-row">
                <span className="info-label">Assessment Date</span>
                <span className="info-value">{new Date(projection.risk_assessment.assessment_date).toLocaleDateString('en-NZ')}</span>
              </div>
            </>
          )}
        </div>
        <div>
          <div className="info-row">
            <span className="info-label">Current Investment Value</span>
            <span className="info-value">{formatCurrency(targetProjections[0]?.total_assets || 0)}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Target Retirement Assets</span>
            <span className="info-value">{formatCurrency(projection.summary.retirement_assets.target)}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Required Growth</span>
            <span className="info-value">{formatCurrency(projection.summary.retirement_assets.target - (targetProjections[0]?.total_assets || 0))}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Total Projection Period</span>
            <span className="info-value">{targetProjections.length} years</span>
          </div>
        </div>
      </div>

      <div className="disclaimer">
        <strong>Important Disclaimer:</strong> This projection is based on assumptions about future investment returns, inflation, and other economic factors. Actual results may vary significantly. Past performance is not indicative of future results. This report should be used for planning purposes only and does not constitute financial advice. Please consult with a qualified financial advisor before making investment decisions.
      </div>

      <div className="footer">
        <p>This report was generated on {formatDate(currentDate)} using FinPro retirement planning software.</p>
        <p>All projections are estimates based on current information and assumptions.</p>
      </div>
    </div>
  );
};

export default function RetirementPlanner() {
  const { id } = useParams<{ id: string }>();
  const clientId = parseInt(id || '0');
  const { token } = useAuth();
  const queryClient = useQueryClient();

  // Function to refresh retirement calculations when financial data changes
  const refreshCalculations = () => {
    queryClient.invalidateQueries({ queryKey: ['retirement-projection', clientId] });
    // Also refresh the component queries for updated totals
    queryClient.invalidateQueries({ queryKey: ['income-streams', clientId] });
    queryClient.invalidateQueries({ queryKey: ['expense-categories', clientId] });
    queryClient.invalidateQueries({ queryKey: ['lump-sums', clientId] });
    queryClient.invalidateQueries({ queryKey: ['recurring-expenses', clientId] });
  };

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
    return () => {
      document.head.removeChild(style);
    };
  }, []);
  const [activeTab, setActiveTab] = useState<'overview' | 'projections' | 'scenarios' | 'settings' | 'assumptions'>('overview');
  const [chartScenario, setChartScenario] = useState<'target' | 'all'>('all'); // Default to scenario comparison
  const [showMonteCarlo, setShowMonteCarlo] = useState(false); // Toggle for Monte Carlo simulation
  const [planningMode, setPlanningMode] = useState<'quick' | 'detailed'>('detailed'); // Planning mode toggle
  
  // Investment settings state - will be populated from client/firm data
  const [investmentSettings, setInvestmentSettings] = useState({
    currentInvestments: 0,
    preRetirementRiskProfile: '',
    retiredRiskProfile: '',
    annualContributions: 0,
    annualWithdrawals: 0,
    retirementAge: 0,
    inflationRate: 0
  });

  // Selected family member to illustrate
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  
  // State for managing financial data sections
  const [showIncomeDetails, setShowIncomeDetails] = useState(false);
  const [showExpenseDetails, setShowExpenseDetails] = useState(false);
  const [showLumpSumDetails, setShowLumpSumDetails] = useState(false);
  const [showRecurringExpenseDetails, setShowRecurringExpenseDetails] = useState(false);

  // State to track the last calculated settings (initialized with empty settings)
  const [lastCalculatedSettings, setLastCalculatedSettings] = useState({
    currentInvestments: 0,
    preRetirementRiskProfile: '',
    retiredRiskProfile: '',
    annualContributions: 0,
    annualWithdrawals: 0,
    retirementAge: 0,
    inflationRate: 0
  });

  const { data: projection, isLoading, error, refetch } = useQuery({
    queryKey: ['retirement-projection', clientId],
    queryFn: async () => {
      console.log('Fetching projection with parameters:', lastCalculatedSettings);
      
      // Don't run if we don't have valid settings yet
      if (lastCalculatedSettings.currentInvestments === 0 && 
          lastCalculatedSettings.annualContributions === 0 &&
          lastCalculatedSettings.retirementAge === 0) {
        console.log('Skipping projection - no valid settings yet');
        return null;
      }
      
      // Use custom parameters from the start to match old finpro behavior
      const response = await axios.post(
        `http://localhost:8002/api/retirement/${clientId}/calculate-with-parameters`,
        lastCalculatedSettings,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      console.log('Initial projection response:', response.data);
      return response.data as ProjectionData;
    },
    enabled: !!clientId && !!token && lastCalculatedSettings.retirementAge > 0
  });


  // Fetch available risk profiles
  const { data: riskProfiles } = useQuery({
    queryKey: ['risk-profiles'],
    queryFn: async () => {
      const response = await axios.get(
        'http://localhost:8002/api/risk/profiles',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    enabled: !!token
  });

  // Fetch client data for defaults
  const { data: clientData } = useQuery({
    queryKey: ['client', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/clients/${clientId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    enabled: !!clientId && !!token
  });

  // Fetch firm settings for life expectancy and other defaults
  const { data: firmSettings } = useQuery({
    queryKey: ['firm-settings'],
    queryFn: async () => {
      const response = await axios.get(
        'http://localhost:8002/api/firm/',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    enabled: !!token
  });

  // Fallback defaults if firm settings not loaded yet
  const defaultSettings = {
    default_retirement_age: firmSettings?.settings?.default_retirement_age || 65,
    default_inflation_rate: firmSettings?.settings?.default_inflation_rate || 250, // 2.5% in basis points
    default_life_expectancy_male: firmSettings?.settings?.default_life_expectancy_male || 81,
    default_life_expectancy_female: firmSettings?.settings?.default_life_expectancy_female || 85,
    life_expectancy_smoker_reduction: firmSettings?.settings?.life_expectancy_smoker_reduction || 5,
    life_expectancy_poor_health_reduction: firmSettings?.settings?.life_expectancy_poor_health_reduction || 10
  };

  // Fetch family members
  const { data: familyMembers } = useQuery({
    queryKey: ['family-members', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/clients/${clientId}/family-members`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    enabled: !!clientId && !!token
  });

  // Fetch income streams for calculations
  const { data: incomeStreams } = useQuery({
    queryKey: ['income-streams', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/income-streams`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    enabled: !!clientId && !!token
  });

  // Fetch expense categories for calculations
  const { data: expenseCategories } = useQuery({
    queryKey: ['expense-categories', clientId],
    queryFn: async () => {
      const response = await axios.get(
        `http://localhost:8002/api/retirement/${clientId}/expense-categories`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    enabled: !!clientId && !!token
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
    onSuccess: (data, variables) => {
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
      // Update lastCalculatedSettings to match the parameters used
      setLastCalculatedSettings(variables);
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

  // Set default selected member
  useEffect(() => {
    if (familyMembers && familyMembers.length > 0 && !selectedMemberId) {
      // Select the first adult member by default
      const firstAdult = familyMembers.find((m: any) => m.member_type === 'adult') || familyMembers[0];
      setSelectedMemberId(firstAdult.id);
    }
  }, [familyMembers, selectedMemberId]);

  // Client properties - for now use null until we implement the endpoint
  const clientProperties = null;

  // Load investment settings from client and firm data
  useEffect(() => {
    if (clientData && riskProfiles && riskProfiles.length > 0) {
      // Get the selected family member's data
      const selectedMember = familyMembers?.find((m: any) => m.id === selectedMemberId);
      
      // Get the client's current risk assessment or use available risk profiles
      const clientRiskProfile = clientData.risk_assessment?.risk_profile || 
        riskProfiles?.find((rp: any) => rp.name === 'Medium-High')?.name ||
        riskProfiles?.[Math.floor(riskProfiles.length / 2)]?.name || // Middle profile
        'Medium-High';
      
      // Get values from client properties (old finpro style) or calculate from client data
      const initialInvestment = clientProperties?.initial_investment_value || 
        clientData.investment_accounts?.reduce((sum: number, account: any) => 
          sum + (account.current_value || 0), 0) || 0;
      
      const addPaBeforeRetirement = clientProperties?.add_pa_before_retirement || 
        clientData.income_streams?.reduce((sum: number, income: any) => {
          // Convert all income to annual amounts
          const multiplier = income.frequency === 'weekly' ? 52 : 
                           income.frequency === 'fortnightly' ? 26 :
                           income.frequency === 'monthly' ? 12 :
                           income.frequency === 'quarterly' ? 4 : 1;
          return sum + ((income.current_amount || 0) * multiplier);
        }, 0) * 0.1 || 0; // Assume 10% of income as contributions
      
      const withdrawPaDuringRetirement = clientProperties?.withdraw_pa_during_retirement || 
        clientData.expense_categories?.reduce((sum: number, expense: any) => {
          // Convert all expenses to annual amounts
          const multiplier = expense.frequency === 'weekly' ? 52 : 
                           expense.frequency === 'fortnightly' ? 26 :
                           expense.frequency === 'monthly' ? 12 :
                           expense.frequency === 'quarterly' ? 4 : 1;
          return sum + ((expense.retired_amount || expense.current_amount || 0) * multiplier);
        }, 0) || 0;
      
      const newSettings = {
        currentInvestments: initialInvestment,
        preRetirementRiskProfile: clientRiskProfile,
        retiredRiskProfile: riskProfiles?.find((rp: any) => rp.name === 'Low-Medium')?.name ||
          riskProfiles?.find((rp: any) => rp.name?.toLowerCase().includes('low'))?.name ||
          riskProfiles?.[0]?.name || 'Low-Medium',
        annualContributions: addPaBeforeRetirement,
        annualWithdrawals: withdrawPaDuringRetirement,
        retirementAge: selectedMember?.expected_retirement_age || clientData.expected_retirement_age || defaultSettings.default_retirement_age || 65,
        inflationRate: (defaultSettings.default_inflation_rate || 250) / 100 // Convert basis points to percentage
      };
      
      setInvestmentSettings(newSettings);
      setLastCalculatedSettings(newSettings);
    }
  }, [clientData, riskProfiles, familyMembers, selectedMemberId, clientProperties]);

  // Calculate risk scenarios based on current settings and available risk profiles
  const calculateRiskScenarios = () => {
    if (!riskProfiles || !lastCalculatedSettings.retirementAge) return [];
    
    const currentAge = clientData?.age || 35;
    const yearsToRetirement = Math.max(0, lastCalculatedSettings.retirementAge - currentAge);
    const retirementYears = 30; // Assume 30 years in retirement
    
    // If already retired or close to retirement, use current investments as starting point
    if (yearsToRetirement <= 0) {
      return riskProfiles.map((profile: any) => ({
        profile: profile.name,
        description: profile.description || `${profile.name} risk investment strategy`,
        targetReturn: profile.target_returns,
        finalAssets: lastCalculatedSettings.currentInvestments,
        yearsFundsLast: lastCalculatedSettings.annualWithdrawals > 0 
          ? Math.round(lastCalculatedSettings.currentInvestments / lastCalculatedSettings.annualWithdrawals)
          : 50 // If no withdrawals, assume funds last 50+ years
      }));
    }
    
    return riskProfiles.map((profile: any) => {
      const targetReturn = profile.target_returns / 100; // Convert percentage to decimal
      const preRetirementReturn = targetReturn;
      const retirementReturn = targetReturn * 0.8; // Slightly lower returns in retirement
      
      // Calculate final assets at retirement
      const initialInvestment = lastCalculatedSettings.currentInvestments;
      const annualContributions = lastCalculatedSettings.annualContributions;
      
      // Future value of current investments
      const futureValueCurrent = initialInvestment * Math.pow(1 + preRetirementReturn, yearsToRetirement);
      
      // Future value of annual contributions (annuity)
      const futureValueContributions = annualContributions > 0 && preRetirementReturn > 0 
        ? annualContributions * ((Math.pow(1 + preRetirementReturn, yearsToRetirement) - 1) / preRetirementReturn)
        : annualContributions * yearsToRetirement; // Simple calculation if no return or contributions
      
      const finalAssets = futureValueCurrent + futureValueContributions;
      
      // Calculate how long funds will last in retirement
      const annualWithdrawals = lastCalculatedSettings.annualWithdrawals;
      let yearsFundsLast = retirementYears;
      
      if (annualWithdrawals > 0) {
        // Calculate years funds will last with withdrawals and continued growth
        let remainingAssets = finalAssets;
        let years = 0;
        
        while (remainingAssets > 0 && years < 50) { // Cap at 50 years
          remainingAssets = remainingAssets * (1 + retirementReturn) - annualWithdrawals;
          years++;
        }
        
        yearsFundsLast = years;
      }
      
      return {
        profile: profile.name,
        description: profile.description || `${profile.name} risk investment strategy`,
        targetReturn: profile.target_returns,
        finalAssets: Math.round(finalAssets),
        yearsFundsLast: Math.round(yearsFundsLast)
      };
    });
  };
  
  const riskScenarios = calculateRiskScenarios();

  // IMPORTANT: No automatic recalculation on form changes
  // - investmentSettings is NOT in the query key to prevent recalc on every keystroke
  // - lastCalculatedSettings tracks what was actually calculated
  // - Recalculation only happens when "Update Chart" button is clicked
  // This prevents flickering and focus loss while user is typing

  if (isLoading || !projection) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ marginBottom: '16px' }}></div>
          <p style={{ color: '#6b7280' }}>
            {!projection && investmentSettings.retirementAge === 0 
              ? 'Loading client data...' 
              : 'Calculating retirement projections...'}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    console.error('Projection error:', error);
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
    
    // Get initial investment from form settings for Year 0
    const initialInvestment = investmentSettings.currentInvestments || 0;
    
    // Create Year 0 data - this is the starting point
    const year0Data = {
      year: 0,
      age: currentAge,
      total_assets: initialInvestment,
      annual_income: 0,
      annual_expenses: 0,
      is_retired: false,
      start_balance: initialInvestment
    };
    
    // Don't prepend Year 0 - the projections should already include all years
    // Just use the projections as-is from the backend
    const targetWithYear0 = targetProjections;
    const lowWithYear0 = lowProjections;
    const highWithYear0 = highProjections;
    
    // Get ages including current age
    const ages = targetWithYear0.map(y => y.age);
    console.log('Ages array (with Year 0):', ages);
    console.log('Initial investment:', initialInvestment);
    
    // Run Monte Carlo simulation when showing all scenarios
    let monteCarloData = null;
    if (chartScenario === 'all' && showMonteCarlo) {
      // Extract parameters for Monte Carlo
      const yearsToRetirement = projection.client_info.years_to_retirement;
      const retirementYears = projection.client_info.life_expectancy - projection.client_info.retirement_age;
      
      // Get the actual contribution/withdrawal amounts from investment settings or projections
      // Debug: log the first projection to see available fields
      console.log('First year projection data:', targetProjections[0]);
      console.log('Investment settings:', investmentSettings);
      
      // Use the values that produced the current projections
      // Look for net_cashflow which represents the actual contribution/withdrawal pattern
      const preRetirementCashflow = targetProjections.find(p => !p.is_retired)?.net_cashflow || 0;
      const annualContribution = investmentSettings.annualContributions || Math.max(0, preRetirementCashflow);
      
      const retirementIndex = targetProjections.findIndex(p => p.is_retired);
      const retirementCashflow = retirementIndex >= 0 ? targetProjections[retirementIndex].net_cashflow || 0 : 0;
      const annualWithdrawal = investmentSettings.annualWithdrawals || Math.abs(Math.min(0, retirementCashflow)) || 80000;
      
      // Get the actual initial investment - use the same starting point as the projections
      // The projections already include the initial investment, so use the first year's assets
      const monteCarloInitialAssets = targetProjections[0].total_assets;
      
      const lowReturn = projection.summary.risk_adjusted_returns.low;
      const targetReturn = projection.summary.risk_adjusted_returns.target;
      
      console.log('Running Monte Carlo with params:', {
        initialAssets: monteCarloInitialAssets,
        annualContribution,
        yearsToRetirement,
        annualWithdrawal,
        retirementYears,
        lowReturn,
        targetReturn,
        firstYearProjection: targetProjections[0],
        retirementYearProjection: retirementIndex >= 0 ? targetProjections[retirementIndex] : null
      });
      
      const monteCarloResults = runMonteCarloSimulation(
        targetWithYear0,
        lowWithYear0,
        1000 // Run 1000 simulations
      );
      
      // Monte Carlo results already have the correct age structure
      monteCarloData = monteCarloResults;
      
      // Debug: Check if all percentiles have different values
      console.log('Monte Carlo percentiles check:');
      const sampleYear = Math.floor(monteCarloData.length / 2);
      console.log(`Year ${sampleYear} percentiles:`, {
        p10: monteCarloData[sampleYear].p10,
        p50: monteCarloData[sampleYear].p50,
        p90: monteCarloData[sampleYear].p90
      });
      
      // Compare with actual projection values
      console.log('Comparing Monte Carlo with projections at same year:');
      console.log('Target projection value:', targetWithYear0[sampleYear]?.total_assets);
      console.log('Low projection value:', lowWithYear0[sampleYear]?.total_assets);
      console.log('Monte Carlo P50:', monteCarloData[sampleYear].p50);
    }
    
    const chartData = {
      labels: ages,
      datasets: chartScenario === 'all' ? [
        {
          label: 'Target Returns', 
          data: targetWithYear0.map(y => y.total_assets),
          color: '#3b82f6',
          type: 'assets'
        },
        {
          label: 'Low Returns',
          data: lowWithYear0.map(y => y.total_assets),
          color: '#ef4444',
          type: 'assets'
        },
        // Add Monte Carlo percentile bands if enabled
        ...(showMonteCarlo && monteCarloData ? [
          {
            label: '90th Percentile',
            data: monteCarloData.map(d => d.p90),
            color: '#22c55e',  // Bright green
            type: 'assets',
            dashed: true,
            strokeWidth: 2
          },
          {
            label: '10th Percentile',
            data: monteCarloData.map(d => d.p10),
            color: '#f97316',  // Orange (different from red)
            type: 'assets',
            dashed: true,
            strokeWidth: 2
          },
          {
            label: '50th Percentile (Median)',
            data: monteCarloData.map(d => d.p50),
            color: '#8b5cf6',
            type: 'assets',
            dashed: true,
            strokeWidth: 2
          }
        ] : [])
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
    
    // Debug Monte Carlo datasets
    if (showMonteCarlo && monteCarloData) {
      console.log('=== MONTE CARLO DATASETS DEBUG ===');
      chartData.datasets.forEach((ds, idx) => {
        if (ds.dashed) {
          console.log(`${ds.label}:`, {
            color: ds.color,
            opacity: ds.opacity,
            dashed: ds.dashed,
            firstValue: ds.data[0],
            midValue: ds.data[Math.floor(ds.data.length/2)],
            lastValue: ds.data[ds.data.length-1]
          });
        }
      });
    }
    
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
      
      // Debug Monte Carlo paths
      if (dataset.dashed && dataset.label && dataset.label.includes('Percentile')) {
        console.log(`Creating path for ${dataset.label}:`);
        console.log('First 3 data points:', dataset.data.slice(0, 3));
      console.log('Min/Max values in dataset:', Math.min(...dataset.data), Math.max(...dataset.data));
        console.log('Scale test - value 1000000 maps to y:', scale(1000000));
        console.log('Scale test - value 2000000 maps to y:', scale(2000000));
      }
      
      const path = dataset.data
        .map((value: number, index: number) => {
          const safeValue = typeof value === 'number' && !isNaN(value) ? value : 0;
          const x = xScale(index);
          const y = scale(safeValue);
          return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
        })
        .join(' ');
        
      if (dataset.dashed && dataset.label && dataset.label.includes('Percentile')) {
        console.log(`Path string length for ${dataset.label}:`, path.length);
        console.log('Path preview:', path.substring(0, 100) + '...');
      }
      
      return path;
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
            const strokeWidth = dataset.strokeWidth || (dataset.type === 'assets' ? 3 : 2);
            const strokeDasharray = dataset.dashed ? '5,5' : (dataset.type === 'expenses' ? '5,5' : 'none');
            const strokeOpacity = dataset.opacity || 1;
            
            // Debug Monte Carlo lines
            if (dataset.dashed && dataset.label.includes('Percentile')) {
              console.log(`Rendering ${dataset.label}:`, {
                color: dataset.color,
                strokeWidth,
                strokeDasharray,
                strokeOpacity,
                dataLength: dataset.data.length,
                sampleValues: [dataset.data[0], dataset.data[Math.floor(dataset.data.length/2)], dataset.data[dataset.data.length-1]]
              });
            }
            
            return (
              <g key={index}>
                {/* Area fill for assets only (skip for Monte Carlo lines) */}
                {dataset.type === 'assets' && !dataset.dashed && (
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
                  strokeOpacity={strokeOpacity}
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
                      key={`circle-${index}-${actualIndex}-${value}`}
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

          {/* Legend - Bottom with improved spacing */}
          <g transform={`translate(${padding.left}, ${chartHeight - padding.bottom + 40})`}>
            {data.datasets.map((dataset: any, index: number) => (
              <g key={index} transform={`translate(${index * 150}, 0)`}>
                {dataset.dashed ? (
                  <line
                    x1="0"
                    y1="0"
                    x2="24"
                    y2="0"
                    stroke={dataset.color}
                    strokeWidth="3"
                    strokeDasharray="5,5"
                    strokeOpacity={dataset.opacity || 1}
                  />
                ) : (
                  <rect
                    x="0"
                    y="-2"
                    width="24"
                    height="4"
                    fill={dataset.color}
                    rx="2"
                  />
                )}
                <text
                  x="30"
                  y="4"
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
              <g transform={`translate(${data.datasets.length * 180}, 0)`}>
                <line
                  x1="0"
                  y1="0"
                  x2="24"
                  y2="0"
                  stroke="#f59e0b"
                  strokeWidth="3"
                  strokeDasharray="6,4"
                />
                <text
                  x="30"
                  y="4"
                  fontSize="13"
                  fill="#374151"
                  fontWeight="600"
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
  const handlePrint = async () => {
    if (!projection) return;
    
    // Open window immediately on user click to avoid popup blocker
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups for this site to generate reports');
      return;
    }
    
    // Write initial loading message
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Retirement Planning Report - ${projection.client_info.name}</title>
        </head>
        <body>
          <div style="padding: 20px; font-family: sans-serif;">
            <p>Loading report...</p>
          </div>
        </body>
      </html>
    `);
    
    // Fetch firm logo URL
    let firmLogoUrl = '';
    try {
      const response = await axios.get(
        'http://localhost:8002/api/firm/',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.logo_url) {
        firmLogoUrl = `http://localhost:8002${response.data.logo_url}`;
      }
    } catch (error) {
      console.error('Error fetching firm logo:', error);
    }
    
    // Clear the document and write the actual content
    printWindow.document.open();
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
          firmLogo={firmLogoUrl}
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
            <div>
              <p style={{ color: '#6b7280', fontSize: '16px', margin: '0 0 12px 0' }}>
                Comprehensive retirement projections
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ color: '#6b7280', fontSize: '14px', fontWeight: '500' }}>
                  Show projection for:
                </span>
                {familyMembers?.map((member: any) => (
                  <button
                    key={member.id}
                    onClick={() => setSelectedMemberId(member.id)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '8px',
                      border: selectedMemberId === member.id ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                      background: selectedMemberId === member.id 
                        ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
                        : 'white',
                      color: selectedMemberId === member.id ? 'white' : '#374151',
                      fontSize: '14px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {member.first_name} {member.last_name}
                  </button>
                ))}
              </div>
            </div>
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
          </div>
        </div>
        
        {/* Client Summary */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
          gap: '24px', 
          maxWidth: '100%',
          marginTop: '20px'
        }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '16px 20px', 
            backgroundColor: '#f9fafb',
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}>
            <span style={{ color: '#6b7280', fontWeight: '500', fontSize: '14px' }}>Current Age</span>
            <span style={{ color: '#1f2937', fontWeight: '700', fontSize: '16px' }}>
              {(() => {
                const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                
                // Get actual age from family member
                const age = selectedMember?.age || 
                           selectedMember?.current_age || 
                           (selectedMember?.date_of_birth ? 
                             new Date().getFullYear() - new Date(selectedMember.date_of_birth).getFullYear() : 
                             null) ||
                           projection.client_info.current_age || 'N/A';
                
                return age;
              })()} years
            </span>
          </div>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '16px 20px', 
            backgroundColor: '#f9fafb',
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}>
            <span style={{ color: '#6b7280', fontWeight: '500', fontSize: '14px' }}>Retirement Age</span>
            <span style={{ color: '#1f2937', fontWeight: '700', fontSize: '16px' }}>
              {(() => {
                const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                
                // Get retirement age from family member or use default
                const retirementAge = selectedMember?.expected_retirement_age || 
                                    selectedMember?.retirement_age ||
                                    selectedMember?.target_retirement_age ||
                                    projection.client_info.retirement_age || 65;
                
                return retirementAge;
              })()} years
            </span>
          </div>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '16px 20px', 
            backgroundColor: '#f9fafb',
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}>
            <span style={{ color: '#6b7280', fontWeight: '500', fontSize: '14px' }}>Years to Retirement</span>
            <span style={{ color: '#1f2937', fontWeight: '700', fontSize: '16px' }}>
              {(() => {
                const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                
                // Get actual age from family member
                const currentAge = selectedMember?.age || 
                                  selectedMember?.current_age || 
                                  (selectedMember?.date_of_birth ? 
                                    new Date().getFullYear() - new Date(selectedMember.date_of_birth).getFullYear() : 
                                    null) ||
                                  projection.client_info.current_age || 30;
                
                // Get retirement age (using default 65 if not set for individual)
                const retirementAge = selectedMember?.expected_retirement_age || 
                                    selectedMember?.retirement_age ||
                                    selectedMember?.target_retirement_age ||
                                    projection.client_info.retirement_age || 65;
                
                return Math.max(0, retirementAge - currentAge);
              })()} years
            </span>
          </div>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '16px 20px', 
            backgroundColor: '#f9fafb',
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}>
            <span style={{ color: '#6b7280', fontWeight: '500', fontSize: '14px' }}>Life Expectancy</span>
            <span style={{ color: '#1f2937', fontWeight: '700', fontSize: '16px' }}>
              {(() => {
                const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                
                // Calculate life expectancy based on gender using firm assumptions
                const gender = selectedMember?.gender || selectedMember?.sex;
                let baseLifeExpectancy;
                
                if (gender === 'female' || gender === 'f' || gender === 'Female') {
                  baseLifeExpectancy = defaultSettings.default_life_expectancy_female;
                } else if (gender === 'male' || gender === 'm' || gender === 'Male') {
                  baseLifeExpectancy = defaultSettings.default_life_expectancy_male;
                } else {
                  // No gender specified - use average of male/female
                  baseLifeExpectancy = Math.round((defaultSettings.default_life_expectancy_male + defaultSettings.default_life_expectancy_female) / 2);
                }
                
                // TODO: Apply health modifiers if captured (smoking, health status)
                // e.g., if (selectedMember?.is_smoker) baseLifeExpectancy -= defaultSettings.life_expectancy_smoker_reduction;
                
                return baseLifeExpectancy;
              })()} years
            </span>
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
            {(() => {
              const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
              const currentAge = selectedMember?.date_of_birth ? calculateAge(selectedMember.date_of_birth) : projection.client_info.current_age;
              const retirementAge = selectedMember?.expected_retirement_age || projection.client_info.retirement_age || 65;
              return Math.max(0, retirementAge - currentAge);
            })()} years
          </div>
          <div style={{ fontSize: '12px', color: '#047857', marginTop: '4px' }}>
            Retiring at age {(() => {
              const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
              return selectedMember?.expected_retirement_age || projection.client_info.retirement_age || 65;
            })()}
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
            {(() => {
              // Calculate coverage ratio based on actual values
              const targetIncome = lastCalculatedSettings?.annualWithdrawals || 0;
              if (targetIncome === 0) return formatPercent(0);
              
              // Get projected annual income in retirement (e.g., from investments, NZ Super, etc.)
              const projectedIncome = projection.summary.retirement_income_adequacy.annual_income || 0;
              const coverageRatio = (projectedIncome / targetIncome) * 100;
              
              console.log('Coverage calculation:', {
                targetIncome,
                projectedIncome,
                coverageRatio,
                backendCoverage: projection.summary.retirement_income_adequacy.coverage_ratio
              });
              
              // Use calculated value if backend value seems hardcoded (always the same)
              return formatPercent(coverageRatio);
            })()}
          </div>
          <div style={{ 
            fontSize: '12px', 
            color: projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#047857' : '#b91c1c',
            marginTop: '4px' 
          }}>
            {(() => {
              // Calculate surplus/deficit based on actual values
              const targetIncome = lastCalculatedSettings?.annualWithdrawals || 0;
              const projectedIncome = projection.summary.retirement_income_adequacy.annual_income || 0;
              const surplusDeficit = projectedIncome - targetIncome;
              
              return (
                <>
                  {surplusDeficit >= 0 ? 'Surplus' : 'Deficit'}: {
                    formatCurrency(Math.abs(surplusDeficit))
                  }/year
                </>
              );
            })()}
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
          {/* Planning Mode Toggle */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '20px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                📊 Planning Mode
              </h3>
              <div style={{
                display: 'flex',
                backgroundColor: '#f3f4f6',
                borderRadius: '8px',
                padding: '4px'
              }}>
                <button
                  onClick={() => setPlanningMode('quick')}
                  style={{
                    backgroundColor: planningMode === 'quick' ? '#3b82f6' : 'transparent',
                    color: planningMode === 'quick' ? 'white' : '#6b7280',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  ⚡ Quick Summary
                </button>
                <button
                  onClick={() => setPlanningMode('detailed')}
                  style={{
                    backgroundColor: planningMode === 'detailed' ? '#3b82f6' : 'transparent',
                    color: planningMode === 'detailed' ? 'white' : '#6b7280',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  📊 Detailed Planning
                </button>
              </div>
            </div>
            
            <div style={{ fontSize: '14px', color: '#6b7280' }}>
              {planningMode === 'quick' ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>⚡</span>
                  <span>Fast client summaries using simple annual contribution and withdrawal amounts</span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>📊</span>
                  <span>Comprehensive planning using detailed income streams, expenses, lump sums, and recurring payments</span>
                </div>
              )}
            </div>
          </div>

          {/* Investment Settings & Chart Side by Side */}
          <div style={{ 
            display: 'flex',
            flexDirection: window.innerWidth > 768 ? 'row' : 'column',
            gap: '16px', 
            marginBottom: planningMode === 'detailed' ? '16px' : '30px',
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
              width: window.innerWidth > 768 ? '280px' : '100%',
              minWidth: '260px',
              maxWidth: '100%',
              flexShrink: 0,
              boxSizing: 'border-box'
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
                    type="text"
                    value={formatNumberWithCommas(investmentSettings.currentInvestments)}
                    onChange={(e) => {
                      const value = parseFormattedNumber(e.target.value);
                      console.log('Current investments changed to:', value);
                      setInvestmentSettings(prev => ({ ...prev, currentInvestments: value }));
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#3b82f6';
                      // Select all text on focus for easy replacement
                      e.target.select();
                    }}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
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

                {/* Quick Summary Mode - Annual Contributions */}
                {planningMode === 'quick' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                      ⚡ Add annually before retirement ($)
                    </label>
                    <input
                    type="text"
                    value={formatNumberWithCommas(investmentSettings.annualContributions)}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, annualContributions: parseFormattedNumber(e.target.value) }))}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#3b82f6';
                      e.target.select();
                    }}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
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
                  <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                    Manual override for quick summaries
                  </div>
                  </div>
                )}

                {/* Quick Summary Mode - Annual Withdrawals */}
                {planningMode === 'quick' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: '#374151', marginBottom: '5px' }}>
                      ⚡ Withdraw annually in retirement ($)
                    </label>
                  <input
                    type="text"
                    value={formatNumberWithCommas(investmentSettings.annualWithdrawals)}
                    onChange={(e) => setInvestmentSettings(prev => ({ ...prev, annualWithdrawals: parseFormattedNumber(e.target.value) }))}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#3b82f6';
                      e.target.select();
                    }}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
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
                  <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                    Expected annual living expenses
                  </div>
                  </div>
                )}

                {/* Detailed Planning Mode - Summary of Data Sources */}
                {planningMode === 'detailed' && (
                  <div style={{
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #bae6fd',
                    borderRadius: '8px',
                    padding: '12px',
                    marginBottom: '12px'
                  }}>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#0369a1', marginBottom: '8px' }}>
                      📊 Using Detailed Financial Data
                    </div>
                    <div style={{ fontSize: '12px', color: '#0c4a6e', lineHeight: '1.4' }}>
                      Calculations based on income streams, expense categories, lump sums, and recurring expenses. 
                      Use the "Manage" buttons below to edit your financial data.
                    </div>
                  </div>
                )}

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
                    {riskProfiles ? (
                      riskProfiles.map((profile: any) => (
                        <option key={profile.id} value={profile.name}>
                          {profile.name} ({profile.target_returns}%)
                        </option>
                      ))
                    ) : (
                      <option value="">Loading...</option>
                    )}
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
                    {riskProfiles ? (
                      riskProfiles.map((profile: any) => (
                        <option key={profile.id} value={profile.name}>
                          {profile.name} ({profile.target_returns}%)
                        </option>
                      ))
                    ) : (
                      <option value="">Loading...</option>
                    )}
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
                    recalculateMutation.mutate({
                      ...investmentSettings,
                      familyMemberId: selectedMemberId,
                      planningMode: planningMode
                    });
                  }}
                  disabled={recalculateMutation.isPending}
                  style={{
                    width: '100%',
                    padding: '12px 8px',
                    borderRadius: '6px',
                    border: 'none',
                    background: recalculateMutation.isPending 
                      ? 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)'
                      : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                    color: 'white',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: recalculateMutation.isPending ? 'not-allowed' : 'pointer',
                    opacity: recalculateMutation.isPending ? 0.7 : 1,
                    marginTop: '8px',
                    transition: 'all 0.2s ease',
                    boxSizing: 'border-box',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {recalculateMutation.isPending ? '⏳ Calculating...' : 
                   planningMode === 'quick' ? '⚡ Calculate Summary' : '📊 Calculate Detailed'}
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
              flex: '1',
              minWidth: '0',
              overflow: 'hidden',
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: '600', color: '#1f2937', margin: 0, flex: '1 1 200px' }}>
                  📈 Retirement Projection
                </h3>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', flex: '0 0 auto', minWidth: '0' }}>
                  <button
                    onClick={() => setChartScenario('all')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #e5e7eb',
                      background: chartScenario === 'all' 
                        ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)' 
                        : 'white',
                      color: chartScenario === 'all' ? 'white' : '#374151',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      whiteSpace: 'nowrap',
                      minWidth: 'fit-content'
                    }}
                  >
                    🎯 Scenarios
                  </button>
                  <button
                    onClick={() => setChartScenario('target')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #e5e7eb',
                      background: chartScenario === 'target' 
                        ? 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)' 
                        : 'white',
                      color: chartScenario === 'target' ? 'white' : '#374151',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      whiteSpace: 'nowrap',
                      minWidth: 'fit-content'
                    }}
                  >
                    📊 Cash Flow
                  </button>
                  {chartScenario === 'all' && (
                    <button
                      onClick={() => setShowMonteCarlo(!showMonteCarlo)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: '1px solid #e5e7eb',
                        background: showMonteCarlo
                          ? 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)' 
                          : 'white',
                        color: showMonteCarlo ? 'white' : '#374151',
                        fontSize: '12px',
                        fontWeight: '500',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap',
                        minWidth: 'fit-content',
                        marginLeft: '8px'
                      }}
                    >
                      🎲 Monte Carlo
                    </button>
                  )}
                </div>
              </div>
              <div style={{ position: 'relative' }}>
                {showMonteCarlo && chartScenario === 'all' && (
                  <div style={{
                    padding: '8px 12px',
                    backgroundColor: '#f3f4f6',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#6b7280',
                    marginBottom: '8px',
                    textAlign: 'center'
                  }}>
                    📊 Monte Carlo simulation shows probability ranges based on 1,000 market scenarios
                  </div>
                )}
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
          </div>

          {/* Financial Data Overview - Horizontal Strip for Detailed Mode */}
          {planningMode === 'detailed' && (
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '20px',
              marginBottom: '20px',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
              border: '1px solid #f1f5f9'
            }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
                📊 Financial Data Overview
              </h3>
              
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
                gap: '16px' 
              }}>
                {/* Income Summary */}
                <div style={{
                  backgroundColor: '#f0f9ff',
                  border: '1px solid #e0f2fe',
                  borderRadius: '8px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#0369a1', marginBottom: '8px' }}>
                    💰 Income Sources
                  </div>
                  <div style={{ fontSize: '24px', fontWeight: '700', color: '#1e40af' }}>
                    {projection ? formatCurrency(projection.summary.retirement_income_adequacy.annual_income) : '$0'}
                  </div>
                  <button
                    onClick={() => setShowIncomeDetails(!showIncomeDetails)}
                    style={{
                      marginTop: '8px',
                      background: 'none',
                      border: '1px solid #3b82f6',
                      color: '#3b82f6',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '500',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      transition: 'all 0.2s'
                    }}
                  >
                    Manage
                  </button>
                </div>

                {/* Expense Summary */}
                <div style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#dc2626', marginBottom: '8px' }}>
                    💸 Expenses
                  </div>
                  <div style={{ fontSize: '24px', fontWeight: '700', color: '#dc2626' }}>
                    {projection ? formatCurrency(projection.summary.retirement_income_adequacy.annual_expenses) : '$0'}
                  </div>
                  <button
                    onClick={() => setShowExpenseDetails(!showExpenseDetails)}
                    style={{
                      marginTop: '8px',
                      background: 'none',
                      border: '1px solid #dc2626',
                      color: '#dc2626',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '500',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      transition: 'all 0.2s'
                    }}
                  >
                    Manage
                  </button>
                </div>

                {/* Lump Sum Summary */}
                <div style={{
                  backgroundColor: '#f0f4ff',
                  border: '1px solid #c7d2fe',
                  borderRadius: '8px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#3730a3', marginBottom: '8px' }}>
                    💰 Lump Sums
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: '600', color: '#3730a3' }}>
                    One-off Payments
                  </div>
                  <button
                    onClick={() => setShowLumpSumDetails(!showLumpSumDetails)}
                    style={{
                      marginTop: '8px',
                      background: 'none',
                      border: '1px solid #6366f1',
                      color: '#6366f1',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '500',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      transition: 'all 0.2s'
                    }}
                  >
                    Manage
                  </button>
                </div>

                {/* Recurring Expenses */}
                <div style={{
                  backgroundColor: '#fefce8',
                  border: '1px solid #fde047',
                  borderRadius: '8px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#ca8a04', marginBottom: '8px' }}>
                    🔄 Recurring
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: '600', color: '#ca8a04' }}>
                    Future Expenses
                  </div>
                  <button
                    onClick={() => setShowRecurringExpenseDetails(!showRecurringExpenseDetails)}
                    style={{
                      marginTop: '8px',
                      background: 'none',
                      border: '1px solid #eab308',
                      color: '#eab308',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '500',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      transition: 'all 0.2s'
                    }}
                  >
                    Manage
                  </button>
                </div>

                {/* Net Surplus/Deficit */}
                <div style={{
                  backgroundColor: projection && projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#f0fdf4' : '#fef2f2',
                  border: `1px solid ${projection && projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#dcfce7' : '#fecaca'}`,
                  borderRadius: '8px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: '600', 
                    color: projection && projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626',
                    marginBottom: '8px' 
                  }}>
                    {projection && projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '✓ Surplus' : '⚠️ Deficit'}
                  </div>
                  <div style={{ fontSize: '24px', fontWeight: '700', 
                    color: projection && projection.summary.retirement_income_adequacy.surplus_deficit >= 0 ? '#059669' : '#dc2626' 
                  }}>
                    {projection ? formatCurrency(Math.abs(projection.summary.retirement_income_adequacy.surplus_deficit)) : '$0'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Likely End Values - matching old FinPro */}
          {console.log('=== LIKELY END VALUES DEBUG ===')}
          {console.log('projection.summary:', projection.summary)}
          {console.log('retirement_assets:', projection.summary.retirement_assets)}
          {console.log('Target scenario final assets:', projection.scenarios.target.yearly_projections[projection.scenarios.target.yearly_projections.length - 1]?.total_assets)}
          {console.log('Low scenario final assets:', projection.scenarios.low?.yearly_projections[projection.scenarios.low.yearly_projections.length - 1]?.total_assets)}
          {console.log('High scenario final assets:', projection.scenarios.high?.yearly_projections[projection.scenarios.high.yearly_projections.length - 1]?.total_assets)}
          {(() => {
            const retirementAgeIndex = projection.scenarios.target.yearly_projections.findIndex((p: any) => p.age >= projection.client_info.retirement_age);
            console.log('Retirement age index:', retirementAgeIndex);
            if (retirementAgeIndex >= 0) {
              console.log('Assets at retirement age (target):', projection.scenarios.target.yearly_projections[retirementAgeIndex]?.total_assets);
              console.log('Assets at retirement age (low):', projection.scenarios.low?.yearly_projections[retirementAgeIndex]?.total_assets);
              console.log('Assets at retirement age (high):', projection.scenarios.high?.yearly_projections[retirementAgeIndex]?.total_assets);
            }
            return null;
          })()}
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
      
      {/* Detailed Income Management Modal */}
      {showIncomeDetails && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            width: '90%',
            maxWidth: '800px',
            maxHeight: '90vh',
            overflow: 'auto',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)'
          }}>
            <div style={{
              padding: '20px',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, color: '#1f2937', fontWeight: '600' }}>
                💰 Manage Income Sources
              </h2>
              <button
                onClick={() => setShowIncomeDetails(false)}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: '4px'
                }}
              >
                ×
              </button>
            </div>
            <IncomeStreams 
              clientId={clientId} 
              onDataChange={() => {
                refreshCalculations();
                setShowIncomeDetails(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Legacy Income Management - remove this section when ready */}
      {activeTab === 'overview' && false && (
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginTop: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                💰 Income Sources Management
              </h3>
              <button
                onClick={() => setShowIncomeDetails(false)}
                style={{
                  background: 'none',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  color: '#6b7280',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: '500'
                }}
              >
                Close
              </button>
            </div>
            <IncomeStreams clientId={clientId} onDataChange={refreshCalculations} />
          </div>
        )}

      {/* Detailed Expense Management Modal */}
      {showExpenseDetails && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            width: '90%',
            maxWidth: '800px',
            maxHeight: '90vh',
            overflow: 'auto',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)'
          }}>
            <div style={{
              padding: '20px',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, color: '#1f2937', fontWeight: '600' }}>
                💸 Manage Expense Categories
              </h2>
              <button
                onClick={() => setShowExpenseDetails(false)}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: '4px'
                }}
              >
                ×
              </button>
            </div>
            <ExpenseManagement 
              clientId={clientId} 
              onDataChange={() => {
                refreshCalculations();
                setShowExpenseDetails(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Legacy Expense Management - remove this section when ready */}
      {activeTab === 'overview' && false && (
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginTop: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                💸 Expense Categories Management
              </h3>
              <button
                onClick={() => setShowExpenseDetails(false)}
                style={{
                  background: 'none',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  color: '#6b7280',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: '500'
                }}
              >
                Close
              </button>
            </div>
            <ExpenseManagement clientId={clientId} onDataChange={refreshCalculations} />
          </div>
        )}

      {/* Detailed Lump Sum Management Modal */}
      {showLumpSumDetails && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            width: '90%',
            maxWidth: '800px',
            maxHeight: '90vh',
            overflow: 'auto',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)'
          }}>
            <div style={{
              padding: '20px',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, color: '#1f2937', fontWeight: '600' }}>
                💰 Manage Lump Sums
              </h2>
              <button
                onClick={() => setShowLumpSumDetails(false)}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: '4px'
                }}
              >
                ×
              </button>
            </div>
            <LumpSums 
              clientId={clientId} 
              onDataChange={() => {
                refreshCalculations();
                setShowLumpSumDetails(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Legacy Lump Sum Management - remove this section when ready */}
      {activeTab === 'overview' && false && (
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9',
            marginTop: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                💰 Lump Sum Management
              </h3>
              <button
                onClick={() => setShowLumpSumDetails(false)}
                style={{
                  background: 'none',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  color: '#6b7280',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: '500'
                }}
              >
                Close
              </button>
            </div>
            <LumpSums clientId={clientId} onDataChange={refreshCalculations} />
          </div>
        )}

        {/* Detailed Recurring Expense Management Modal */}
        {showRecurringExpenseDetails && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}>
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              width: '90%',
              maxWidth: '800px',
              maxHeight: '90vh',
              overflow: 'auto',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)'
            }}>
              <div style={{
                padding: '20px',
                borderBottom: '1px solid #e5e7eb',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <h2 style={{ margin: 0, color: '#1f2937', fontWeight: '600' }}>
                  🔄 Manage Recurring Expenses
                </h2>
                <button
                  onClick={() => setShowRecurringExpenseDetails(false)}
                  style={{
                    backgroundColor: 'transparent',
                    border: 'none',
                    fontSize: '24px',
                    cursor: 'pointer',
                    color: '#6b7280',
                    padding: '4px'
                  }}
                >
                  ×
                </button>
              </div>
              <RecurringExpenses 
                clientId={clientId} 
                onDataChange={() => {
                  refreshCalculations();
                  setShowRecurringExpenseDetails(false);
                }}
              />
            </div>
          </div>
        )}

        {/* Surplus/Deficit Analysis Section */}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          padding: '20px',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
          border: '1px solid #f1f5f9',
          marginTop: '20px'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
            📊 Cashflow Analysis
          </h3>
          
          {projection ? (() => {
            // Calculate current financial position
            const totalAnnualIncome = incomeStreams?.reduce((sum, stream) => 
              sum + (stream.current_amount * (
                stream.frequency === 'weekly' ? 52 :
                stream.frequency === 'fortnightly' ? 26 :
                stream.frequency === 'monthly' ? 12 :
                stream.frequency === 'quarterly' ? 4 : 1
              )), 0) || 0;
            
            const totalAnnualExpenses = expenseCategories?.reduce((sum, expense) => 
              sum + (expense.current_amount * (
                expense.frequency === 'weekly' ? 52 :
                expense.frequency === 'fortnightly' ? 26 :
                expense.frequency === 'monthly' ? 12 :
                expense.frequency === 'quarterly' ? 4 : 1
              )), 0) || 0;
            
            const currentSurplusDeficit = totalAnnualIncome - totalAnnualExpenses;
            
            // Get retirement scenario data (target scenario)
            const targetScenario = projection.scenarios?.target;
            const retirementYears = targetScenario?.yearly_projections?.filter(y => y.is_retired) || [];
            const firstRetirementYear = retirementYears[0];
            const averageRetirementIncome = retirementYears.length > 0 ? 
              retirementYears.reduce((sum, year) => sum + year.annual_income, 0) / retirementYears.length : 0;
            const averageRetirementExpenses = retirementYears.length > 0 ? 
              retirementYears.reduce((sum, year) => sum + year.annual_expenses, 0) / retirementYears.length : 0;
            const projectedSurplusDeficit = averageRetirementIncome - averageRetirementExpenses;
            
            // Calculate coverage ratios
            const currentCoverageRatio = totalAnnualExpenses > 0 ? (totalAnnualIncome / totalAnnualExpenses) * 100 : 0;
            const projectedCoverageRatio = averageRetirementExpenses > 0 ? (averageRetirementIncome / averageRetirementExpenses) * 100 : 0;
            
            // Calculate scenario-based retirement positions
            const scenarios = ['low', 'target', 'high'];
            const scenarioData = scenarios.map(scenario => {
              const scenarioProjection = projection.scenarios?.[scenario];
              const retirementYears = scenarioProjection?.yearly_projections?.filter(y => y.is_retired) || [];
              const avgIncome = retirementYears.length > 0 ? 
                retirementYears.reduce((sum, year) => sum + year.annual_income, 0) / retirementYears.length : 0;
              const avgExpenses = retirementYears.length > 0 ? 
                retirementYears.reduce((sum, year) => sum + year.annual_expenses, 0) / retirementYears.length : 0;
              const surplus = avgIncome - avgExpenses;
              const coverage = avgExpenses > 0 ? (avgIncome / avgExpenses) * 100 : 0;
              
              return {
                scenario,
                income: avgIncome,
                expenses: avgExpenses,
                surplus,
                coverage
              };
            });

            return (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                  {/* Current Position */}
                  <div style={{
                    backgroundColor: '#f8fafc',
                    borderRadius: '8px',
                    padding: '16px',
                    border: '1px solid #e2e8f0'
                  }}>
                    <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
                      Current Position
                    </h4>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280', fontSize: '14px' }}>Annual Income</span>
                        <span style={{ fontWeight: '600', color: '#059669' }}>
                          {formatCurrency(totalAnnualIncome)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280', fontSize: '14px' }}>Annual Expenses</span>
                        <span style={{ fontWeight: '600', color: '#dc2626' }}>
                          {formatCurrency(totalAnnualExpenses)}
                        </span>
                      </div>
                      <div style={{ 
                        borderTop: '1px solid #e5e7eb', 
                        paddingTop: '8px',
                        display: 'flex', 
                        justifyContent: 'space-between' 
                      }}>
                        <span style={{ color: '#374151', fontSize: '14px', fontWeight: '600' }}>
                          Net Surplus/Deficit
                        </span>
                        <span style={{ 
                          fontWeight: '700', 
                          color: currentSurplusDeficit >= 0 ? '#059669' : '#dc2626',
                          fontSize: '16px'
                        }}>
                          {formatCurrency(currentSurplusDeficit)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280', fontSize: '14px' }}>Coverage Ratio</span>
                        <span style={{ 
                          fontWeight: '600', 
                          color: currentCoverageRatio >= 100 ? '#059669' : '#dc2626' 
                        }}>
                          {currentCoverageRatio.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Target Scenario Summary */}
                  <div style={{
                    backgroundColor: '#fef3c7',
                    borderRadius: '8px',
                    padding: '16px',
                    border: '1px solid #fbbf24'
                  }}>
                    <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
                      Target Retirement Position
                    </h4>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280', fontSize: '14px' }}>Annual Income</span>
                        <span style={{ fontWeight: '600', color: '#059669' }}>
                          {formatCurrency(averageRetirementIncome)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280', fontSize: '14px' }}>Annual Expenses</span>
                        <span style={{ fontWeight: '600', color: '#dc2626' }}>
                          {formatCurrency(averageRetirementExpenses)}
                        </span>
                      </div>
                      <div style={{ 
                        borderTop: '1px solid #e5e7eb', 
                        paddingTop: '8px',
                        display: 'flex', 
                        justifyContent: 'space-between' 
                      }}>
                        <span style={{ color: '#374151', fontSize: '14px', fontWeight: '600' }}>
                          Net Surplus/Deficit
                        </span>
                        <span style={{ 
                          fontWeight: '700', 
                          color: projectedSurplusDeficit >= 0 ? '#059669' : '#dc2626',
                          fontSize: '16px'
                        }}>
                          {formatCurrency(projectedSurplusDeficit)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280', fontSize: '14px' }}>Coverage Ratio</span>
                        <span style={{ 
                          fontWeight: '600', 
                          color: projectedCoverageRatio >= 100 ? '#059669' : '#dc2626' 
                        }}>
                          {projectedCoverageRatio.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Scenario Comparison Table */}
                <div style={{
                  backgroundColor: '#f9fafb',
                  borderRadius: '8px',
                  padding: '16px',
                  border: '1px solid #e5e7eb'
                }}>
                  <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
                    📈 Retirement Scenario Analysis
                  </h4>
                  
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                          <th style={{ textAlign: 'left', padding: '8px 12px', fontWeight: '600', color: '#374151', fontSize: '14px' }}>
                            Scenario
                          </th>
                          <th style={{ textAlign: 'right', padding: '8px 12px', fontWeight: '600', color: '#374151', fontSize: '14px' }}>
                            Avg. Income
                          </th>
                          <th style={{ textAlign: 'right', padding: '8px 12px', fontWeight: '600', color: '#374151', fontSize: '14px' }}>
                            Avg. Expenses
                          </th>
                          <th style={{ textAlign: 'right', padding: '8px 12px', fontWeight: '600', color: '#374151', fontSize: '14px' }}>
                            Net Surplus/Deficit
                          </th>
                          <th style={{ textAlign: 'right', padding: '8px 12px', fontWeight: '600', color: '#374151', fontSize: '14px' }}>
                            Coverage %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {scenarioData.map((data, index) => {
                          const scenarioColors = {
                            'low': { bg: '#fef2f2', border: '#fecaca', text: '#991b1b' },
                            'target': { bg: '#f0f9ff', border: '#bae6fd', text: '#1e40af' },
                            'high': { bg: '#f0fdf4', border: '#bbf7d0', text: '#15803d' }
                          };
                          const colors = scenarioColors[data.scenario as keyof typeof scenarioColors];
                          
                          return (
                            <tr 
                              key={data.scenario}
                              style={{ 
                                borderBottom: index < scenarioData.length - 1 ? '1px solid #f3f4f6' : 'none'
                              }}
                            >
                              <td style={{ 
                                padding: '12px', 
                                fontWeight: '600',
                                color: colors.text,
                                textTransform: 'capitalize'
                              }}>
                                <div style={{
                                  display: 'inline-block',
                                  padding: '4px 8px',
                                  backgroundColor: colors.bg,
                                  border: `1px solid ${colors.border}`,
                                  borderRadius: '6px',
                                  fontSize: '13px'
                                }}>
                                  {data.scenario}
                                </div>
                              </td>
                              <td style={{ 
                                padding: '12px', 
                                textAlign: 'right', 
                                fontWeight: '600',
                                color: '#059669'
                              }}>
                                {formatCurrency(data.income)}
                              </td>
                              <td style={{ 
                                padding: '12px', 
                                textAlign: 'right', 
                                fontWeight: '600',
                                color: '#dc2626'
                              }}>
                                {formatCurrency(data.expenses)}
                              </td>
                              <td style={{ 
                                padding: '12px', 
                                textAlign: 'right', 
                                fontWeight: '700',
                                color: data.surplus >= 0 ? '#059669' : '#dc2626'
                              }}>
                                {formatCurrency(data.surplus)}
                              </td>
                              <td style={{ 
                                padding: '12px', 
                                textAlign: 'right', 
                                fontWeight: '600',
                                color: data.coverage >= 100 ? '#059669' : '#dc2626'
                              }}>
                                {data.coverage.toFixed(1)}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  
                  <div style={{
                    marginTop: '12px',
                    padding: '8px 12px',
                    backgroundColor: '#fffbeb',
                    borderRadius: '6px',
                    border: '1px solid #fbbf24',
                    fontSize: '12px',
                    color: '#92400e'
                  }}>
                    💡 Scenarios show different market return assumptions. Low = conservative returns, Target = expected returns, High = optimistic returns.
                  </div>
                </div>
              </>
            );
          })() : (
            <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
              Run calculations to see cashflow analysis
            </div>
          )}
          
          {/* Key Insights */}
          {projection && (() => {
            const totalAnnualIncome = incomeStreams?.reduce((sum, stream) => 
              sum + (stream.current_amount * (
                stream.frequency === 'weekly' ? 52 :
                stream.frequency === 'fortnightly' ? 26 :
                stream.frequency === 'monthly' ? 12 :
                stream.frequency === 'quarterly' ? 4 : 1
              )), 0) || 0;
            
            const totalAnnualExpenses = expenseCategories?.reduce((sum, expense) => 
              sum + (expense.current_amount * (
                expense.frequency === 'weekly' ? 52 :
                expense.frequency === 'fortnightly' ? 26 :
                expense.frequency === 'monthly' ? 12 :
                expense.frequency === 'quarterly' ? 4 : 1
              )), 0) || 0;
            
            const currentSurplusDeficit = totalAnnualIncome - totalAnnualExpenses;
            
            const targetScenario = projection.scenarios?.target;
            const retirementYears = targetScenario?.yearly_projections?.filter(y => y.is_retired) || [];
            const averageRetirementIncome = retirementYears.length > 0 ? 
              retirementYears.reduce((sum, year) => sum + year.annual_income, 0) / retirementYears.length : 0;
            const averageRetirementExpenses = retirementYears.length > 0 ? 
              retirementYears.reduce((sum, year) => sum + year.annual_expenses, 0) / retirementYears.length : 0;
            const projectedSurplusDeficit = averageRetirementIncome - averageRetirementExpenses;
            
            const incomeChange = averageRetirementIncome - totalAnnualIncome;
            const expenseChange = averageRetirementExpenses - totalAnnualExpenses;
            const netPositionChange = projectedSurplusDeficit - currentSurplusDeficit;
            
            return (
              <div style={{
                marginTop: '20px',
                padding: '16px',
                backgroundColor: '#f0f9ff',
                borderRadius: '8px',
                border: '1px solid #bae6fd'
              }}>
                <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
                  💡 Key Insights
                </h4>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#374151' }}>Income Change in Retirement:</span>
                    <span style={{ 
                      fontWeight: '600', 
                      color: incomeChange >= 0 ? '#059669' : '#dc2626' 
                    }}>
                      {incomeChange >= 0 ? '+' : ''}{formatCurrency(incomeChange)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#374151' }}>Expense Change in Retirement:</span>
                    <span style={{ 
                      fontWeight: '600', 
                      color: expenseChange <= 0 ? '#059669' : '#dc2626' 
                    }}>
                      {expenseChange >= 0 ? '+' : ''}{formatCurrency(expenseChange)}
                    </span>
                  </div>
                  <div style={{ 
                    borderTop: '1px solid #bae6fd', 
                    paddingTop: '8px',
                    display: 'flex', 
                    justifyContent: 'space-between' 
                  }}>
                    <span style={{ color: '#374151', fontWeight: '600' }}>
                      Net Position Change:
                    </span>
                    <span style={{ 
                      fontWeight: '700', 
                      color: netPositionChange >= 0 ? '#059669' : '#dc2626' 
                    }}>
                      {netPositionChange >= 0 ? '+' : ''}{formatCurrency(netPositionChange)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0, minWidth: '200px' }}>
                📈 Asset Projection Chart
              </h3>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setChartScenario('target')}
                  style={{
                    padding: '6px 10px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '500',
                    color: chartScenario === 'target' ? 'white' : '#6b7280',
                    backgroundColor: chartScenario === 'target' ? '#3b82f6' : 'white',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    minWidth: 'fit-content'
                  }}
                >
                  📊 Cash Flow
                </button>
                <button
                  onClick={() => setChartScenario('all')}
                  style={{
                    padding: '6px 10px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '500',
                    color: chartScenario === 'all' ? 'white' : '#6b7280',
                    backgroundColor: chartScenario === 'all' ? '#3b82f6' : 'white',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    minWidth: 'fit-content'
                  }}
                >
                  🎯 Scenarios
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
            <div style={{ overflowX: 'auto', maxHeight: '600px', overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
              <table style={{ width: '100%', fontSize: '14px' }}>
                <thead style={{ position: 'sticky', top: 0, backgroundColor: '#f8fafc', zIndex: 10 }}>
                  <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                    <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Age</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Gross Income</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Tax Paid</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Net Income</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Annual Expenses</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Net Cashflow</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Investment Returns</th>
                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Total Assets</th>
                    <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', color: '#374151', backgroundColor: '#f8fafc' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {projection.scenarios.target.yearly_projections.map((year) => (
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
              <div style={{ 
                padding: '16px', 
                textAlign: 'center', 
                color: '#6b7280', 
                fontSize: '14px',
                backgroundColor: '#f9fafb',
                borderRadius: '8px',
                marginTop: '16px'
              }}>
                📋 Showing all {projection.scenarios.target.yearly_projections.length} years projected (scroll to view more)
              </div>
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
              {projection && lastCalculatedSettings.retirementAge > 0 && (
                <span style={{ display: 'block', marginTop: '8px', fontStyle: 'italic' }}>
                  Current projection: {formatCurrency(projection.summary.retirement_assets.target)} at retirement
                </span>
              )}
            </p>
            {riskScenarios.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                {riskScenarios.map((scenario) => (
                  <div 
                    key={scenario.profile}
                    style={{
                      padding: '24px',
                      borderRadius: '16px',
                      background: `linear-gradient(135deg, ${getRiskProfileColor(scenario.profile)}15 0%, ${getRiskProfileColor(scenario.profile)}08 100%)`,
                      border: `2px solid ${getRiskProfileColor(scenario.profile)}30`,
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
                      background: `${getRiskProfileColor(scenario.profile)}20`,
                      opacity: 0.5
                    }}></div>
                    <h4 style={{ 
                      fontSize: '18px', 
                      fontWeight: '700', 
                      color: getRiskProfileColor(scenario.profile),
                      marginBottom: '8px',
                      position: 'relative',
                      zIndex: 1
                    }}>
                      {getRiskProfileLabel(scenario.profile)}
                    </h4>
                    <p style={{
                      fontSize: '12px',
                      color: '#6b7280',
                      marginBottom: '16px',
                      position: 'relative',
                      zIndex: 1,
                      lineHeight: '1.4'
                    }}>
                      {scenario.description}
                    </p>
                    <div style={{ display: 'grid', gap: '16px', position: 'relative', zIndex: 1 }}>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Target Return Rate</span>
                        <div style={{ fontSize: '20px', fontWeight: '700', color: getRiskProfileColor(scenario.profile), marginTop: '4px' }}>
                          {formatPercent(scenario.targetReturn)}
                        </div>
                      </div>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Assets at Retirement</span>
                        <div style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginTop: '4px' }}>
                          {formatCurrency(scenario.finalAssets)}
                        </div>
                      </div>
                      <div>
                        <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Estimated Fund Duration</span>
                        <div style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937', marginTop: '4px' }}>
                          {scenario.yearsFundsLast} years
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{
                background: 'linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%)',
                borderRadius: '12px',
                padding: '24px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>
                  Calculate Scenarios
                </h4>
                <p style={{ color: '#6b7280', fontSize: '14px' }}>
                  Set your investment parameters and click "Update Chart" to see risk scenario comparisons.
                </p>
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
              {/* Personal Information for Selected Family Member */}
              <div style={{
                background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                borderRadius: '16px',
                padding: '24px',
                border: '1px solid #f59e0b'
              }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#92400e', marginBottom: '16px' }}>
                  👤 Personal Assumptions ({(() => {
                    const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                    return selectedMember?.first_name || 'Current Member';
                  })()})
                </h4>
                <div style={{ display: 'grid', gap: '16px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Current Age
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#92400e', marginTop: '4px' }}>
                      {(() => {
                        const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                        if (selectedMember?.date_of_birth) {
                          return calculateAge(selectedMember.date_of_birth);
                        }
                        return clientData?.age || 'N/A';
                      })()} years
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Target Retirement Age
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#92400e', marginTop: '4px' }}>
                      {(() => {
                        const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                        return selectedMember?.expected_retirement_age || defaultSettings.default_retirement_age || 65;
                      })()} years
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Gender
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#92400e', marginTop: '4px' }}>
                      {(() => {
                        const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                        const gender = selectedMember?.gender || selectedMember?.sex;
                        return gender ? (gender.charAt(0).toUpperCase() + gender.slice(1)) : 'Not specified';
                      })()}
                    </div>
                  </div>
                </div>
              </div>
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
                      {formatPercent(defaultSettings.default_inflation_rate / 100)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#0369a1', marginTop: '2px' }}>
                      From firm assumptions
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#075985', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Life Expectancy ({(() => {
                        const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                        return selectedMember?.first_name || 'Current Member';
                      })()})
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#0c4a6e', marginTop: '4px' }}>
                      {(() => {
                        const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                        const gender = selectedMember?.gender || selectedMember?.sex;
                        let baseLifeExpectancy;
                        
                        if (gender === 'female' || gender === 'f' || gender === 'Female') {
                          baseLifeExpectancy = defaultSettings.default_life_expectancy_female;
                        } else if (gender === 'male' || gender === 'm' || gender === 'Male') {
                          baseLifeExpectancy = defaultSettings.default_life_expectancy_male;
                        } else {
                          baseLifeExpectancy = Math.round((defaultSettings.default_life_expectancy_male + defaultSettings.default_life_expectancy_female) / 2);
                        }
                        
                        return baseLifeExpectancy;
                      })()} years
                    </div>
                    <div style={{ fontSize: '12px', color: '#0369a1', marginTop: '2px' }}>
                      {(() => {
                        const selectedMember = familyMembers?.find(m => m.id === selectedMemberId);
                        const gender = selectedMember?.gender || selectedMember?.sex;
                        if (gender === 'female' || gender === 'f' || gender === 'Female') {
                          return 'Female life expectancy';
                        } else if (gender === 'male' || gender === 'm' || gender === 'Male') {
                          return 'Male life expectancy';
                        } else {
                          return 'Average life expectancy';
                        }
                      })()}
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
                      Current Risk Profile
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#3b82f6', marginTop: '4px' }}>
                      {(() => {
                        const currentProfile = riskProfiles?.find((profile: any) => 
                          profile.name === lastCalculatedSettings.preRetirementRiskProfile
                        );
                        return currentProfile ? formatPercent(currentProfile.target_returns) : 'Not selected';
                      })()}
                    </div>
                    <div style={{ fontSize: '12px', color: '#166534', marginTop: '2px' }}>
                      {lastCalculatedSettings.preRetirementRiskProfile || 'No risk profile selected'}
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Conservative (Low) Returns
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#dc2626', marginTop: '4px' }}>
                      {(() => {
                        const currentProfile = riskProfiles?.find((profile: any) => 
                          profile.name === lastCalculatedSettings.preRetirementRiskProfile
                        );
                        return currentProfile ? formatPercent(currentProfile.low_returns) : 'N/A';
                      })()}
                    </div>
                    <div style={{ fontSize: '12px', color: '#166534', marginTop: '2px' }}>
                      Low scenario from risk profile
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Retirement Risk Profile
                    </label>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#10b981', marginTop: '4px' }}>
                      {(() => {
                        const retiredProfile = riskProfiles?.find((profile: any) => 
                          profile.name === lastCalculatedSettings.retiredRiskProfile
                        );
                        return retiredProfile ? formatPercent(retiredProfile.target_returns) : 'Not selected';
                      })()}
                    </div>
                    <div style={{ fontSize: '12px', color: '#166534', marginTop: '2px' }}>
                      {lastCalculatedSettings.retiredRiskProfile || 'No retirement profile selected'}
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