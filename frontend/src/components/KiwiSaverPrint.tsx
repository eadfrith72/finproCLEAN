import React from 'react';

interface MemberInfo {
  id: number;
  first_name: string;
  last_name: string;
  annual_income: number;
  kiwisaver_member: boolean;
  kiwisaver_contribution_rate: number;
  date_of_birth: string;
  employment_status?: string;
}

interface KiwiSaverPrintProps {
  clientName: string;
  selectedMember: MemberInfo;
  formData: any;
  projectionData: any;
  currentDate: Date;
  firmLogo?: string;
}

// KiwiSaver Chart Component for Print
const KiwiSaverChartPrint = ({ data }: { data: any }) => {
  if (!data || !data.labels || !data.target_values || !data.low_values || !data.own_contributions) {
    return null;
  }

  const safeTargetValues = data.target_values?.filter((v: number) => typeof v === 'number' && !isNaN(v)) || [];
  const safeLowValues = data.low_values?.filter((v: number) => typeof v === 'number' && !isNaN(v)) || [];
  const safeOwnContributions = data.own_contributions?.filter((v: number) => typeof v === 'number' && !isNaN(v)) || [];
  
  const allValues = [...safeTargetValues, ...safeLowValues, ...safeOwnContributions];
  const maxValue = allValues.length > 0 ? Math.max(...allValues) : 1000;
  const safeMaxValue = maxValue > 0 ? maxValue : 1000;
  
  const chartWidth = 700;
  const chartHeight = 350;
  const padding = 60;
  
  const createPath = (values: number[]) => {
    if (!values || values.length === 0) return '';
    
    const points = values.map((value, index) => {
      const safeValue = typeof value === 'number' && !isNaN(value) ? value : 0;
      const safeIndex = typeof index === 'number' && !isNaN(index) ? index : 0;
      
      const x = padding + (safeIndex / Math.max(values.length - 1, 1)) * (chartWidth - 2 * padding);
      const y = chartHeight - padding - (safeValue / safeMaxValue) * (chartHeight - 2 * padding);
      
      const safeX = isNaN(x) ? padding : x;
      const safeY = isNaN(y) ? chartHeight - padding : y;
      
      return `${safeX},${safeY}`;
    });
    
    return `M ${points.join(' L ')}`;
  };

  return (
    <div style={{ width: '100%', marginTop: '30px' }}>
      <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#111827' }}>
        KiwiSaver Growth Projection
      </h3>
      <svg 
        width={chartWidth} 
        height={chartHeight} 
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        style={{ width: '100%', height: 'auto', maxWidth: `${chartWidth}px` }}>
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
              stroke="#e5e7eb"
              strokeWidth="1"
            />
          );
        })}
        
        {/* Target returns line */}
        <path
          d={createPath(data.target_values || [])}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
        />
        
        {/* Low returns line */}
        <path
          d={createPath(data.low_values || [])}
          fill="none"
          stroke="#dc2626"
          strokeWidth="2.5"
        />
        
        {/* Own contributions line */}
        <path
          d={createPath(data.own_contributions || [])}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2.5"
        />
        
        {/* Y-axis labels */}
        {[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((ratio) => {
          const y = chartHeight - padding - ratio * (chartHeight - 2 * padding);
          const value = safeMaxValue * ratio;
          return (
            <text
              key={ratio}
              x={padding - 10}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#374151"
            >
              ${Math.round(value / 1000)}k
            </text>
          );
        })}
        
        {/* X-axis labels */}
        {(data.labels || []).filter((_: any, index: number) => 
          index === 0 || 
          index === Math.floor((data.labels?.length || 1) / 4) ||
          index === Math.floor((data.labels?.length || 1) / 2) ||
          index === Math.floor(3 * (data.labels?.length || 1) / 4) ||
          index === (data.labels?.length || 1) - 1
        ).map((age: number) => {
          const originalIndex = (data.labels || []).indexOf(age);
          const safeLabelsLength = Math.max((data.labels?.length || 1), 1);
          const x = padding + (originalIndex / (safeLabelsLength - 1)) * (chartWidth - 2 * padding);
          const safeX = isNaN(x) ? padding : x;
          return (
            <text
              key={age}
              x={safeX}
              y={chartHeight - padding + 20}
              textAnchor="middle"
              fontSize="11"
              fill="#374151"
            >
              Age {age}
            </text>
          );
        })}
      </svg>
      
      {/* Legend */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        gap: '30px',
        marginTop: '20px',
        fontSize: '13px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '20px',
            height: '3px',
            backgroundColor: '#2563eb'
          }} />
          <span style={{ color: '#111827' }}>Target Returns</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '20px',
            height: '3px',
            backgroundColor: '#dc2626'
          }} />
          <span style={{ color: '#111827' }}>Low Returns</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '20px',
            height: '3px',
            backgroundColor: '#f59e0b'
          }} />
          <span style={{ color: '#111827' }}>Own Contributions</span>
        </div>
      </div>
    </div>
  );
};

export const KiwiSaverPrint: React.FC<KiwiSaverPrintProps> = ({ 
  clientName, 
  selectedMember, 
  formData, 
  projectionData, 
  currentDate,
  firmLogo 
}) => {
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

    // Calculate key metrics
    const yearsToRetirement = projectionData?.member_info?.years_to_maturity || 0;
    const totalContributions = (projectionData?.projections?.total_member_contributions || 0) + 
                              (projectionData?.projections?.total_employer_contributions || 0) +
                              (projectionData?.projections?.total_tax_credits || 0);

    return (
      <div className="kiwisaver-print">
        <style>{`
          @media print {
            .kiwisaver-print {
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
          
          .kiwisaver-print {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            max-width: 800px;
            margin: 0 auto;
            padding: 40px;
            background: white;
            color: #1f2937;
          }
          
          .kiwisaver-print h1 {
            color: #1f2937;
            font-size: 28px;
            font-weight: 700;
            margin-bottom: 8px;
            display: flex;
            align-items: center;
            gap: 12px;
          }
          
          .kiwisaver-print h2 {
            color: #111827;
            font-size: 20px;
            font-weight: 600;
            margin-top: 32px;
            margin-bottom: 16px;
            padding-bottom: 8px;
            border-bottom: 2px solid #e5e7eb;
          }
          
          .kiwisaver-print h3 {
            color: #374151;
            font-size: 16px;
            font-weight: 600;
            margin-top: 24px;
            margin-bottom: 12px;
          }
          
          .kiwisaver-print .header {
            border-bottom: 3px solid #3b82f6;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          
          .kiwisaver-print .subtitle {
            color: #374151;
            font-size: 14px;
            margin-bottom: 4px;
          }
          
          .kiwisaver-print .date {
            color: #6b7280;
            font-size: 13px;
          }
          
          .kiwisaver-print .summary-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 20px;
            margin: 24px 0;
          }
          
          .kiwisaver-print .summary-card {
            background: #f9fafb;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 20px;
            text-align: center;
          }
          
          .kiwisaver-print .summary-card h4 {
            color: #374151;
            font-size: 13px;
            font-weight: 600;
            margin: 0 0 8px 0;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          
          .kiwisaver-print .summary-card .value {
            color: #1f2937;
            font-size: 24px;
            font-weight: 700;
            margin: 0;
          }
          
          .kiwisaver-print .summary-card .subtitle {
            color: #6b7280;
            font-size: 12px;
            margin-top: 4px;
          }
          
          .kiwisaver-print .summary-card.primary {
            background: #eff6ff;
            border-color: #3b82f6;
          }
          
          .kiwisaver-print .summary-card.primary .value {
            color: #3b82f6;
          }
          
          .kiwisaver-print .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
            margin: 20px 0;
          }
          
          .kiwisaver-print .info-row {
            display: flex;
            justify-content: space-between;
            padding: 12px 0;
            border-bottom: 1px solid #f3f4f6;
          }
          
          .kiwisaver-print .info-label {
            color: #374151;
            font-size: 14px;
            font-weight: 500;
          }
          
          .kiwisaver-print .info-value {
            color: #1f2937;
            font-size: 14px;
            font-weight: 600;
          }
          
          .kiwisaver-print .projection-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
            font-size: 13px;
          }
          
          .kiwisaver-print .projection-table th {
            background: #f9fafb;
            border: 1px solid #e5e7eb;
            padding: 12px;
            text-align: left;
            font-weight: 600;
            color: #374151;
          }
          
          .kiwisaver-print .projection-table td {
            border: 1px solid #e5e7eb;
            padding: 10px 12px;
            color: #1f2937;
          }
          
          .kiwisaver-print .projection-table tr:nth-child(even) {
            background: #fafbfc;
          }
          
          .kiwisaver-print .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 2px solid #e5e7eb;
            font-size: 12px;
            color: #6b7280;
          }
          
          .kiwisaver-print .disclaimer {
            background: #fef3c7;
            border: 1px solid #fbbf24;
            border-radius: 8px;
            padding: 16px;
            margin: 24px 0;
            font-size: 13px;
            color: #78350f;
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
            {!firmLogo && <span style={{ fontSize: '32px' }}>🥝</span>}
            KiwiSaver Projection Report
          </h1>
          <div className="subtitle">Prepared for {clientName}</div>
          <div className="date">{formatDate(currentDate)}</div>
        </div>

        <div className="summary-grid">
          <div className="summary-card primary">
            <h4>Target Projection</h4>
            <div className="value">{formatCurrency(projectionData?.projections?.final_target || 0)}</div>
            <div className="subtitle">at age {projectionData?.member_info?.maturity_age || 65}</div>
          </div>
          <div className="summary-card">
            <h4>Conservative Projection</h4>
            <div className="value">{formatCurrency(projectionData?.projections?.final_low || 0)}</div>
            <div className="subtitle">low returns scenario</div>
          </div>
          <div className="summary-card">
            <h4>Total Contributions</h4>
            <div className="value">{formatCurrency(totalContributions)}</div>
            <div className="subtitle">over {yearsToRetirement} years</div>
          </div>
        </div>

        <h2>Member Information</h2>
        <div className="info-grid">
          <div>
            <div className="info-row">
              <span className="info-label">Name</span>
              <span className="info-value">{selectedMember.first_name} {selectedMember.last_name}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Current Age</span>
              <span className="info-value">{projectionData?.member_info?.age || 'N/A'} years</span>
            </div>
            <div className="info-row">
              <span className="info-label">Retirement Age</span>
              <span className="info-value">{projectionData?.member_info?.maturity_age || 65} years</span>
            </div>
          </div>
          <div>
            <div className="info-row">
              <span className="info-label">Employment Income</span>
              <span className="info-value">{formatCurrency(Number(formData.employment_income))}</span>
            </div>
            <div className="info-row">
              <span className="info-label">KiwiSaver Status</span>
              <span className="info-value">{formData.already_in_kiwisaver ? 'Already Member' : 'Not Yet Member'}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Years to Retirement</span>
              <span className="info-value">{yearsToRetirement} years</span>
            </div>
          </div>
        </div>

        <h2>KiwiSaver Account Details</h2>
        <div className="info-grid">
          <div>
            <div className="info-row">
              <span className="info-label">Current Balance</span>
              <span className="info-value">{formatCurrency(Number(formData.current_balance))}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Member Contribution</span>
              <span className="info-value">{formData.contribution_rate}%</span>
            </div>
            <div className="info-row">
              <span className="info-label">Employer Contribution</span>
              <span className="info-value">{formData.employer_contribution_rate}%</span>
            </div>
          </div>
          <div>
            <div className="info-row">
              <span className="info-label">Voluntary Contributions</span>
              <span className="info-value">{formatCurrency(Number(formData.voluntary_savings))} p.a.</span>
            </div>
            <div className="info-row">
              <span className="info-label">Risk Profile</span>
              <span className="info-value">{formData.risk_profile}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Provider</span>
              <span className="info-value">{formData.provider_name || 'Not specified'}</span>
            </div>
          </div>
        </div>

        <h2>Contribution Breakdown</h2>
        <div className="info-grid">
          <div>
            <div className="info-row">
              <span className="info-label">Your Contributions</span>
              <span className="info-value">{formatCurrency(projectionData?.projections?.total_member_contributions || 0)}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Employer Contributions</span>
              <span className="info-value">{formatCurrency(projectionData?.projections?.total_employer_contributions || 0)}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Government Tax Credits</span>
              <span className="info-value">{formatCurrency(projectionData?.projections?.total_tax_credits || 0)}</span>
            </div>
          </div>
          <div>
            <div className="info-row">
              <span className="info-label">Total Contributions</span>
              <span className="info-value" style={{ color: '#3b82f6', fontSize: '16px' }}>
                {formatCurrency(totalContributions)}
              </span>
            </div>
            <div className="info-row">
              <span className="info-label">Investment Growth (Target)</span>
              <span className="info-value">
                {formatCurrency((projectionData?.projections?.final_target || 0) - totalContributions - Number(formData.current_balance))}
              </span>
            </div>
          </div>
        </div>

        <KiwiSaverChartPrint data={projectionData?.chart_data} />

        <div className="disclaimer">
          <strong>Important Notice:</strong> This projection is based on assumptions about future returns, inflation, and other factors. 
          Actual results will vary. The projections shown are not guaranteed and should not be relied upon as the sole basis for 
          investment decisions. Please consult with a qualified financial adviser.
        </div>

        <h2>Projection Assumptions</h2>
        <div className="info-grid">
          <div>
            <div className="info-row">
              <span className="info-label">Target Return Rate</span>
              <span className="info-value">{((projectionData?.detailed_projections?.[0]?.target_return || 5))}% p.a.</span>
            </div>
            <div className="info-row">
              <span className="info-label">Low Return Rate</span>
              <span className="info-value">{((projectionData?.detailed_projections?.[0]?.low_return || 3))}% p.a.</span>
            </div>
          </div>
          <div>
            <div className="info-row">
              <span className="info-label">Inflation Rate</span>
              <span className="info-value">2.5% p.a.</span>
            </div>
            <div className="info-row">
              <span className="info-label">Tax Rate</span>
              <span className="info-value">{formData.marginal_tax_rate}%</span>
            </div>
          </div>
        </div>

        <div className="footer">
          <p>This report was generated on {formatDate(currentDate)} using FinPro Modern KiwiSaver Planning tools.</p>
          <p>© {currentDate.getFullYear()} {clientName}. All projections are estimates only.</p>
        </div>
      </div>
    );
};