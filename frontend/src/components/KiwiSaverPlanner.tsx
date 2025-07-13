import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clientApi, apiClient } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import FormField from './FormField';
import { createRoot } from 'react-dom/client';
import { KiwiSaverPrint } from './KiwiSaverPrint';

interface KiwiSaverPlannerProps {
  clientId?: number;
}

export interface MemberInfo {
  id: number;
  first_name: string;
  last_name: string;
  annual_income: number;
  kiwisaver_member: boolean;
  kiwisaver_contribution_rate: number;
  date_of_birth: string;
  employment_status?: string;
}

interface KiwiSaverAccountData {
  id?: number;
  client_id?: number;
  family_member_id: number;
  provider_name: string;
  scheme_name: string;
  current_balance: number;
  contribution_rate: number;
  employer_contribution_rate: number;
  voluntary_contributions: number;
  employment_income?: number;
  risk_profile: string;
  maturity_age: number;
  already_in_kiwisaver: boolean;
}

interface ProjectionData {
  member_info: {
    name: string;
    age: number;
    maturity_age: number;
    years_to_maturity: number;
  };
  account_info: {
    provider: string;
    current_balance: number;
    contribution_rate: number;
    employer_contribution_rate: number;
    voluntary_contributions: number;
    risk_profile: string;
  };
  projections: {
    final_target: number;
    final_low: number;
    final_target_today: number;
    final_low_today: number;
    total_member_contributions: number;
    total_employer_contributions: number;
    total_tax_credits: number;
  };
  chart_data: {
    labels: number[];
    target_values: number[];
    low_values: number[];
    own_contributions: number[];
  };
}

const KiwiSaverChart = ({ data }: { data: ProjectionData['chart_data'] }) => {
  // Check if data exists and has required properties
  if (!data || !data.labels || !data.target_values || !data.low_values || !data.own_contributions) {
    return (
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '24px',
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
        border: '1px solid #f1f5f9',
        textAlign: 'center'
      }}>
        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#1f2937' }}>
          📈 KiwiSaver Growth Projection
        </h3>
        <p style={{ color: '#6b7280' }}>No projection data available</p>
      </div>
    );
  }

  // Ensure all arrays have valid numbers and calculate max value safely
  const safeTargetValues = data.target_values?.filter(v => typeof v === 'number' && !isNaN(v)) || [];
  const safeLowValues = data.low_values?.filter(v => typeof v === 'number' && !isNaN(v)) || [];
  const safeOwnContributions = data.own_contributions?.filter(v => typeof v === 'number' && !isNaN(v)) || [];
  
  const allValues = [...safeTargetValues, ...safeLowValues, ...safeOwnContributions];
  const maxValue = allValues.length > 0 ? Math.max(...allValues) : 1000; // fallback to 1000 if no valid values
  const safeMaxValue = maxValue > 0 ? maxValue : 1000; // ensure positive non-zero value
  
  const chartWidth = 800;
  const chartHeight = 400;
  const padding = 60;
  
  const createPath = (values: number[]) => {
    if (!values || values.length === 0) return '';
    
    const points = values.map((value, index) => {
      // Ensure we have valid numbers
      const safeValue = typeof value === 'number' && !isNaN(value) ? value : 0;
      const safeIndex = typeof index === 'number' && !isNaN(index) ? index : 0;
      
      const x = padding + (safeIndex / Math.max(values.length - 1, 1)) * (chartWidth - 2 * padding);
      const y = chartHeight - padding - (safeValue / safeMaxValue) * (chartHeight - 2 * padding);
      
      // Ensure coordinates are valid numbers
      const safeX = isNaN(x) ? padding : x;
      const safeY = isNaN(y) ? chartHeight - padding : y;
      
      return `${safeX},${safeY}`;
    });
    
    return `M ${points.join(' L ')}`;
  };

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '24px',
      boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
      border: '1px solid #f1f5f9'
    }}>
      <h3 style={{
        fontSize: '18px',
        fontWeight: '600',
        marginBottom: '20px',
        color: '#1f2937',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        📈 KiwiSaver Growth Projection
      </h3>
      
      <div style={{ position: 'relative', width: '100%', overflow: 'auto' }}>
        <svg 
          width={chartWidth} 
          height={chartHeight} 
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ width: '100%', height: 'auto', minWidth: `${chartWidth}px` }}>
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
                stroke="#f1f5f9"
                strokeWidth="1"
              />
            );
          })}
          
          {/* Target returns line */}
          <path
            d={createPath(data.target_values || [])}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="3"
          />
          
          {/* Low returns line */}
          <path
            d={createPath(data.low_values || [])}
            fill="none"
            stroke="#ef4444"
            strokeWidth="3"
          />
          
          {/* Own contributions line */}
          <path
            d={createPath(data.own_contributions || [])}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="3"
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
                fontSize="12"
                fill="#6b7280"
              >
                ${Math.round(value / 1000)}k
              </text>
            );
          })}
          
          {/* X-axis labels */}
          {(data.labels || []).filter((_, index) => 
            index === 0 || 
            index === Math.floor((data.labels?.length || 1) / 4) ||
            index === Math.floor((data.labels?.length || 1) / 2) ||
            index === Math.floor(3 * (data.labels?.length || 1) / 4) ||
            index === (data.labels?.length || 1) - 1
          ).map((age) => {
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
                fontSize="12"
                fill="#6b7280"
              >
                Age {age}
              </text>
            );
          })}
        </svg>
      </div>
      
      {/* Legend */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        gap: '24px',
        marginTop: '20px',
        fontSize: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '16px',
            height: '3px',
            backgroundColor: '#3b82f6'
          }} />
          <span style={{ color: '#1f2937' }}>Target Returns</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '16px',
            height: '3px',
            backgroundColor: '#ef4444'
          }} />
          <span style={{ color: '#1f2937' }}>Low Returns</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '16px',
            height: '3px',
            backgroundColor: '#f59e0b'
          }} />
          <span style={{ color: '#1f2937' }}>Own Contributions</span>
        </div>
      </div>
    </div>
  );
};

// Helper function to format number with commas for input display
const formatNumberWithCommas = (value: number | string): string => {
  if (value === '') return '';
  if (value === 0 || value === '0') return '0';
  const numValue = typeof value === 'string' ? parseFloat(value.replace(/,/g, '')) : value;
  if (isNaN(numValue)) return '';
  if (numValue === 0) return '0';
  return numValue.toLocaleString('en-NZ');
};

// Helper function to parse comma-formatted input back to number
const parseFormattedNumber = (value: string): number => {
  if (value === '') return 0;
  const cleaned = value.replace(/,/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
};

// Default form data structure - keep numeric values as strings for form inputs
const getDefaultFormData = (member?: MemberInfo, defaultRiskProfile?: string) => ({
  employment_income: formatNumberWithCommas(member?.annual_income || 0),
  bonus_or_other_income: '0',
  marginal_tax_rate: '30',
  voluntary_savings: '0',
  current_balance: '0',
  provider_name: '',
  risk_profile: defaultRiskProfile || '',  // Use first available risk profile
  already_in_kiwisaver: member?.kiwisaver_member || false,
  employed: member ? (member.employment_status === 'employed' || member.employment_status === 'self_employed') : true,
  contribution_rate: String(member?.kiwisaver_contribution_rate || 3),
  employer_contribution_rate: '3',
  maturity_age: '65'
});

export default function KiwiSaverPlanner({ clientId: propClientId }: KiwiSaverPlannerProps) {
  const { clientId: paramClientId } = useParams<{ clientId: string }>();
  const clientId = propClientId || parseInt(paramClientId || '0');
  const queryClient = useQueryClient();
  
  // Fetch risk profiles
  const { data: riskProfiles = [], isLoading: riskProfilesLoading } = useQuery({
    queryKey: ['risk-profiles'],
    queryFn: () => apiClient.get('/risk/profiles').then(res => res.data)
  });
  
  // Simplified state
  const [selectedMember, setSelectedMember] = useState<MemberInfo | null>(null);
  const [formData, setFormData] = useState(getDefaultFormData(undefined, riskProfiles?.[0]?.name));
  const [projectionData, setProjectionData] = useState<ProjectionData | null>(null);
  const [memberDataLoaded, setMemberDataLoaded] = useState(false);
  const [formModified, setFormModified] = useState(false);
  const [saveTimerRef, setSaveTimerRef] = useState<NodeJS.Timeout | null>(null);
  const [currentAccountId, setCurrentAccountId] = useState<number | null>(null);

  // Fetch client details for print
  const { data: clientDetails } = useQuery({
    queryKey: ['clients', clientId],
    queryFn: () => clientApi.getClient(clientId).then(res => res.data)
  });

  // Fetch family members who are KiwiSaver members
  const { data: familyMembers, isLoading: familyMembersLoading } = useQuery({
    queryKey: ['clients', clientId, 'family-members'],
    queryFn: () => clientApi.getFamilyMembers(clientId).then(res => res.data)
  });

  // Fetch KiwiSaver account for current member
  const { data: kiwiSaverAccount, refetch: refetchKiwiSaverAccount, isLoading: accountLoading } = useQuery({
    queryKey: ['clients', clientId, 'family-members', selectedMember?.id, 'kiwisaver-account'],
    queryFn: async () => {
      if (!selectedMember) return null;
      console.log('Fetching KiwiSaver account for member:', selectedMember.id);
      try {
        const response = await apiClient.get(
          `/clients/${clientId}/family-members/${selectedMember.id}/kiwisaver-account/`
        );
        console.log('Fetched account data:', response.data);
        return response.data;
      } catch (error: any) {
        if (error.response?.status === 404) {
          console.log('No account found for member:', selectedMember.id);
          return null; // Account doesn't exist yet
        }
        throw error;
      }
    },
    enabled: !!selectedMember,
    retry: false,
    staleTime: 0, // Always refetch
    cacheTime: 0 // Don't cache
  });

  // Auto-save mutation
  const saveAccountMutation = useMutation({
    mutationFn: async (accountData: KiwiSaverAccountData) => {
      if (accountData.id) {
        return await apiClient.put(
          `/clients/${clientId}/kiwisaver-accounts/${accountData.id}/`,
          accountData
        );
      } else {
        return await apiClient.post(
          `/clients/${clientId}/kiwisaver-accounts/`,
          accountData
        );
      }
    },
    onSuccess: async (response) => {
      console.log('Auto-save successful, response:', response.data);
      setFormModified(false); // Reset modified flag after successful save
      // Update the account ID if this was a new account
      if (response.data?.id && !currentAccountId) {
        setCurrentAccountId(response.data.id);
      }
      // Update the cache with the new data
      queryClient.setQueryData(
        ['clients', clientId, 'family-members', selectedMember?.id, 'kiwisaver-account'],
        response.data
      );
      // Invalidate the query to ensure fresh data on next load
      await queryClient.invalidateQueries(['clients', clientId, 'family-members', selectedMember?.id, 'kiwisaver-account']);
      // Trigger recalculation after successful save
      performCalculation();
    },
    onError: (error) => {
      console.error('Auto-save error:', error);
    }
  });

  // Calculate projection mutation
  const calculateProjection = useMutation({
    mutationFn: (params: { memberId: number; data: any }) => {
      return apiClient.post(`/clients/${clientId}/kiwisaver/${params.memberId}/calculate`, params.data)
        .then(res => res.data);
    },
    onSuccess: (data) => {
      console.log('Calculation successful:', data);
      if (data && data.chart_data) {
        setProjectionData(data);
      }
    },
    onError: (error: any) => {
      console.error('Calculation failed:', error);
      console.error('Error response:', error.response?.data);
    }
  });

  // Auto-select first KiwiSaver member
  useEffect(() => {
    if (familyMembers && !selectedMember) {
      const kiwiMembers = familyMembers.filter((member: MemberInfo) => member.kiwisaver_member);
      if (kiwiMembers.length > 0) {
        setSelectedMember(kiwiMembers[0]);
      }
    }
  }, [familyMembers, selectedMember]);
  
  // Set default risk profile when profiles are loaded
  useEffect(() => {
    if (riskProfiles && riskProfiles.length > 0 && !formData.risk_profile) {
      setFormData(prev => ({ ...prev, risk_profile: riskProfiles[0].name }));
    }
  }, [riskProfiles]);

  // Effect 1: Load member data when selected/changed
  useEffect(() => {
    if (selectedMember && !memberDataLoaded) {
      // Wait for account loading to complete
      if (accountLoading) {
        console.log('Waiting for account data to load...');
        return;
      }
      
      console.log('Loading data for member:', selectedMember.id);
      console.log('KiwiSaver account data:', kiwiSaverAccount);
      console.log('Account loading:', accountLoading);
      
      // If account data exists, use it; otherwise use member defaults
      if (kiwiSaverAccount) {
        console.log('Loading saved account data:', kiwiSaverAccount);
        console.log('Employment income from account:', kiwiSaverAccount.employment_income);
        console.log('Annual income from member:', selectedMember.annual_income);
        
        // Use the risk profile as-is from the backend
        
        // Start with defaults
        const baseData = getDefaultFormData(selectedMember, riskProfiles?.[0]?.name);
        
        // Check if employment_income exists in the saved account
        let employmentIncome: number;
        if (kiwiSaverAccount.employment_income !== undefined && kiwiSaverAccount.employment_income !== null) {
          console.log('Using saved custom employment_income:', kiwiSaverAccount.employment_income);
          employmentIncome = kiwiSaverAccount.employment_income;
        } else {
          console.log('Using default annual_income:', selectedMember.annual_income);
          employmentIncome = selectedMember.annual_income || 0;
        }
        
        // Map the old enum value to a risk profile name if needed
        let savedRiskProfile = '';
        if (kiwiSaverAccount.risk_profile && riskProfiles.length > 0) {
          // Try to find a matching risk profile by enum value
          const enumMapping: { [key: string]: string } = {
            'conservative': 'Conservative',
            'balanced': 'Balanced', 
            'growth': 'Growth',
            'aggressive': 'Aggressive'
          };
          const mappedName = enumMapping[kiwiSaverAccount.risk_profile] || '';
          // Find if this profile exists
          const matchingProfile = riskProfiles.find((p: any) => 
            p.name.toLowerCase() === kiwiSaverAccount.risk_profile.toLowerCase() ||
            p.name === mappedName
          );
          savedRiskProfile = matchingProfile?.name || riskProfiles[0]?.name || '';
        } else {
          savedRiskProfile = riskProfiles[0]?.name || '';
        }
        
        const loadedFormData = {
          ...baseData,
          employment_income: formatNumberWithCommas(employmentIncome),
          current_balance: kiwiSaverAccount.current_balance ? formatNumberWithCommas(kiwiSaverAccount.current_balance) : '0',
          provider_name: kiwiSaverAccount.provider_name || '',
          risk_profile: savedRiskProfile,
          contribution_rate: String(kiwiSaverAccount.contribution_rate || 3),
          employer_contribution_rate: String(kiwiSaverAccount.employer_contribution_rate || 3),
          voluntary_savings: kiwiSaverAccount.voluntary_contributions ? formatNumberWithCommas(kiwiSaverAccount.voluntary_contributions) : '0',
          maturity_age: String(kiwiSaverAccount.maturity_age || 65),
          already_in_kiwisaver: kiwiSaverAccount.already_in_kiwisaver
        };
        
        console.log('Setting form data to:', loadedFormData);
        setFormData(loadedFormData);
        setCurrentAccountId(kiwiSaverAccount.id || null);
      } else {
        console.log('No saved account data, using defaults');
        const baseData = getDefaultFormData(selectedMember, riskProfiles?.[0]?.name);
        setFormData(baseData);
        setCurrentAccountId(null);
      }
      
      setMemberDataLoaded(true);
      setFormModified(false); // Reset modified flag when loading
    }
  }, [selectedMember, kiwiSaverAccount, memberDataLoaded, accountLoading, riskProfiles]);

  // Effect to trigger initial calculation once data is loaded
  useEffect(() => {
    if (memberDataLoaded && selectedMember) {
      console.log('Data loaded, triggering initial calculation for member:', selectedMember.id);
      performCalculation();
    }
  }, [memberDataLoaded, selectedMember?.id]); // performCalculation is stable, no need in deps

  // Effect 2: Auto-save on form changes (debounced)
  useEffect(() => {
    if (!memberDataLoaded || !selectedMember) return;
    
    // Clear any existing timer
    if (saveTimerRef) {
      clearTimeout(saveTimerRef);
    }
    
    // Only save if the form has been modified
    if (formModified) {
      console.log('Form data changed and modified, scheduling auto-save');
      const timer = setTimeout(() => {
        console.log('Executing auto-save');
        saveFormData();
      }, 1000); // Reduced delay for better UX
      
      setSaveTimerRef(timer);
      
      return () => {
        clearTimeout(timer);
        setSaveTimerRef(null);
      };
    }
  }, [formData, memberDataLoaded, selectedMember, formModified]); // Include all dependencies

  // Effect 3: Reset loaded flag when member changes
  useEffect(() => {
    if (selectedMember) {
      console.log('Member changed to:', selectedMember.id, 'resetting loaded flag');
      setMemberDataLoaded(false);
      setProjectionData(null);
      // Force refetch the account data for the new member
      refetchKiwiSaverAccount();
    }
  }, [selectedMember?.id]);

  // Helper functions
  const prepareAccountData = (currentFormData?: typeof formData, currentMember?: MemberInfo): KiwiSaverAccountData => {
    const member = currentMember || selectedMember;
    const data = currentFormData || formData;
    
    if (!member) throw new Error('No member selected');

    // No need to map risk profiles - use as-is

    // Get the current account ID for this member
    const accountId = member.id === selectedMember?.id ? currentAccountId : undefined;

    // Include employment_income - backend will handle setting to null if it matches annual_income
    const employmentIncomeValue = parseFormattedNumber(data.employment_income);
    const annualIncomeValue = member.annual_income || 0;
    
    console.log('Preparing account data:', {
      employmentIncome: employmentIncomeValue,
      annualIncome: annualIncomeValue,
      matches: employmentIncomeValue === annualIncomeValue
    });

    return {
      ...(accountId && { id: accountId }),
      client_id: clientId,
      family_member_id: member.id,
      provider_name: data.provider_name,
      scheme_name: '',
      current_balance: parseFormattedNumber(data.current_balance),
      contribution_rate: Number(data.contribution_rate),
      employer_contribution_rate: Number(data.employer_contribution_rate),
      voluntary_contributions: parseFormattedNumber(data.voluntary_savings),
      employment_income: employmentIncomeValue,  // Always send it, let backend decide
      risk_profile: data.risk_profile || '',
      maturity_age: Number(data.maturity_age),
      already_in_kiwisaver: data.already_in_kiwisaver
    };
  };

  const saveFormData = async () => {
    if (!selectedMember) return;
    
    const accountData = prepareAccountData();
    saveAccountMutation.mutate(accountData);
  };

  const performCalculation = () => {
    console.log('performCalculation called');
    if (!selectedMember) {
      console.log('No member selected');
      return;
    }

    const totalIncome = formData.employed ? 
      parseFormattedNumber(formData.employment_income) + parseFormattedNumber(formData.bonus_or_other_income) : 0;

    console.log('Performing calculation for member:', selectedMember.id);
    console.log('Form data risk_profile:', formData.risk_profile);
    console.log('Available risk profiles:', riskProfiles);

    calculateProjection.mutate({
      memberId: selectedMember.id,
      data: {
        employment_income: totalIncome,
        marginal_tax_rate: Number(formData.marginal_tax_rate),
        voluntary_savings: parseFormattedNumber(formData.voluntary_savings),
        current_balance: parseFormattedNumber(formData.current_balance),
        provider_name: formData.provider_name,
        risk_profile: formData.risk_profile,
        contribution_rate: Number(formData.contribution_rate),
        employer_contribution_rate: formData.employed ? Number(formData.employer_contribution_rate) : 0,
        maturity_age: Number(formData.maturity_age),
        already_in_kiwisaver: formData.already_in_kiwisaver
      }
    });
  };

  const handleMemberChange = async (member: MemberInfo) => {
    console.log('Switching to member:', member.id);
    
    // Clear any pending auto-save timer
    if (saveTimerRef) {
      clearTimeout(saveTimerRef);
      setSaveTimerRef(null);
    }
    
    // Save current member's data if it's been modified
    if (memberDataLoaded && selectedMember && selectedMember.id !== member.id) {
      if (formModified) {
        console.log('Saving current member data before switch', {
          currentMember: selectedMember.id,
          newMember: member.id,
          formData
        });
        
        // Use mutateAsync to wait for the save to complete
        try {
          const accountData = prepareAccountData(formData, selectedMember);
          console.log('Saving account data before switch:', accountData);
          console.log('Employment income being saved:', accountData.employment_income);
          const response = await saveAccountMutation.mutateAsync(accountData);
          console.log('Save completed successfully', response.data);
          
          // Ensure the cache is updated before switching
          queryClient.setQueryData(
            ['clients', clientId, 'family-members', selectedMember.id, 'kiwisaver-account'],
            response.data
          );
          
          // Invalidate to ensure fresh data
          await queryClient.invalidateQueries(['clients', clientId, 'family-members']);
          
          // Small delay to ensure everything is synced
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          console.error('Error saving before switch:', error);
        }
      }
    }
    
    // Switch to new member - this will trigger the load effect
    setSelectedMember(member);
  };

  const updateFormData = (updates: Partial<typeof formData>) => {
    console.log('Updating form data:', updates);
    setFormData(prev => ({ ...prev, ...updates }));
    setFormModified(true); // Mark as modified when user changes data
  };
  
  // Handle formatted number input changes
  const handleFormattedNumberChange = (field: string, value: string) => {
    // Allow typing of numbers and commas
    const cleanedValue = value.replace(/[^0-9,]/g, '');
    updateFormData({ [field]: cleanedValue });
  };
  
  // Format number on blur
  const handleFormattedNumberBlur = (field: string) => {
    const value = formData[field as keyof typeof formData] as string;
    const numValue = parseFormattedNumber(value);
    const formattedValue = formatNumberWithCommas(numValue);
    if (value !== formattedValue) {
      updateFormData({ [field]: formattedValue });
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', { 
      style: 'currency', 
      currency: 'NZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  // Print handler
  const handlePrint = async () => {
    if (!selectedMember || !projectionData || !clientDetails) return;

    // Create a new window for printing
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow pop-ups to print the report');
      return;
    }

    // Fetch firm logo URL
    let firmLogoUrl = '';
    try {
      const response = await apiClient.get('/firm/');
      if (response.data.logo_url) {
        firmLogoUrl = `http://localhost:8002${response.data.logo_url}`;
      }
    } catch (error) {
      console.error('Error fetching firm logo:', error);
    }

    // Create the print document
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>KiwiSaver Projection - ${selectedMember.first_name} ${selectedMember.last_name}</title>
          <meta charset="utf-8">
          <style>
            @media print {
              @page {
                size: A4;
                margin: 0;
              }
            }
            body {
              margin: 0;
              padding: 0;
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            }
          </style>
        </head>
        <body>
          <div id="print-root"></div>
        </body>
      </html>
    `);
    printWindow.document.close();

    // Render the print component
    const printRoot = printWindow.document.getElementById('print-root');
    if (printRoot) {
      const root = createRoot(printRoot);
      root.render(
        <KiwiSaverPrint
          clientName={clientDetails.full_name}
          selectedMember={selectedMember}
          formData={formData}
          projectionData={projectionData}
          currentDate={new Date()}
          firmLogo={firmLogoUrl}
        />
      );

      // Wait for render and print
      setTimeout(() => {
        printWindow.print();
        // Close window after print dialog
        printWindow.onafterprint = () => {
          printWindow.close();
        };
      }, 500);
    }
  };

  // Loading states
  if (familyMembersLoading) {
    return <div>Loading KiwiSaver information...</div>;
  }

  const kiwiSaverMembers = familyMembers?.filter((member: MemberInfo) => member.kiwisaver_member) || [];

  if (kiwiSaverMembers.length === 0) {
    return (
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '48px',
        textAlign: 'center',
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
        border: '1px solid #f1f5f9'
      }}>
        <div style={{ fontSize: '64px', marginBottom: '24px' }}>🥝</div>
        <h3 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
          No KiwiSaver Members
        </h3>
        <p style={{ color: '#6b7280', fontSize: '16px' }}>
          Add family members with KiwiSaver accounts to use the planner.
        </p>
      </div>
    );
  }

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
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: '16px',
            fontSize: '24px'
          }}>
            🥝
          </div>
          <div>
            <h2 style={{
              fontSize: '24px',
              fontWeight: '700',
              marginBottom: '4px',
              color: '#1f2937'
            }}>
              KiwiSaver Planner
            </h2>
            <p style={{ color: '#6b7280', fontSize: '16px' }}>
              Plan and project KiwiSaver growth for your family
            </p>
          </div>
        </div>

        {/* Member Selection */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{
            display: 'block',
            fontSize: '14px',
            fontWeight: '600',
            color: '#374151',
            marginBottom: '8px'
          }}>
            Select Family Member
          </label>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            {kiwiSaverMembers.map((member: MemberInfo) => (
              <button
                key={member.id}
                onClick={() => handleMemberChange(member)}
                style={{
                  padding: '12px 20px',
                  borderRadius: '8px',
                  border: selectedMember?.id === member.id ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                  backgroundColor: selectedMember?.id === member.id ? '#eff6ff' : 'white',
                  color: selectedMember?.id === member.id ? '#1d4ed8' : '#374151',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                {member.first_name} {member.last_name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Form */}
      {selectedMember && memberDataLoaded && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
          border: '1px solid #f1f5f9'
        }}>
          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            marginBottom: '24px',
            color: '#1f2937'
          }}>
            {selectedMember.first_name}'s KiwiSaver Details
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
            <div>
              <FormField
                label="Employment Income"
                name="employment_income"
                type="text"
                value={formData.employment_income}
                onChange={(e) => handleFormattedNumberChange('employment_income', e.target.value)}
                onBlur={() => handleFormattedNumberBlur('employment_income')}
                icon="💼"
                helpText={parseFormattedNumber(formData.employment_income) !== (selectedMember?.annual_income || 0) ? 
                  `Custom value (default: $${(selectedMember?.annual_income || 0).toLocaleString()})` : 
                  'Using default from family member profile'}
              />
              {parseFormattedNumber(formData.employment_income) !== (selectedMember?.annual_income || 0) && (
                <button
                  onClick={() => updateFormData({ employment_income: formatNumberWithCommas(selectedMember?.annual_income || 0) })}
                  style={{
                    marginTop: '8px',
                    padding: '6px 12px',
                    fontSize: '12px',
                    color: '#3b82f6',
                    backgroundColor: 'transparent',
                    border: '1px solid #3b82f6',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.backgroundColor = '#eff6ff';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  Reset to default
                </button>
              )}
            </div>

            <FormField
              label="Initial / Current Balance"
              name="current_balance"
              type="text"
              value={formData.current_balance}
              onChange={(e) => handleFormattedNumberChange('current_balance', e.target.value)}
              onBlur={() => handleFormattedNumberBlur('current_balance')}
              icon="💰"
            />

            <FormField
              label="Contribution Rate (%)"
              name="contribution_rate"
              type="number"
              value={formData.contribution_rate}
              onChange={(e) => updateFormData({ contribution_rate: e.target.value })}
              icon="📈"
            />

            <FormField
              label="Employer Contribution Rate (%)"
              name="employer_contribution_rate"
              type="number"
              value={formData.employer_contribution_rate}
              onChange={(e) => updateFormData({ employer_contribution_rate: e.target.value })}
              disabled={!formData.employed}
              icon="🏢"
            />

            <FormField
              label="Voluntary Savings (Annual)"
              name="voluntary_savings"
              type="text"
              value={formData.voluntary_savings}
              onChange={(e) => handleFormattedNumberChange('voluntary_savings', e.target.value)}
              onBlur={() => handleFormattedNumberBlur('voluntary_savings')}
              icon="💸"
            />

            <FormField
              label="Risk Profile"
              name="risk_profile"
              type="select"
              value={formData.risk_profile}
              onChange={(e) => updateFormData({ risk_profile: e.target.value })}
              icon="⚖️"
              options={riskProfilesLoading ? 
                [{value: '', label: 'Loading...'}] : 
                riskProfiles.map((profile: any) => ({
                  value: profile.name,
                  label: profile.name
                }))
              }
            />

            <FormField
              label="Provider/Fund"
              name="provider_name"
              type="text"
              value={formData.provider_name}
              onChange={(e) => updateFormData({ provider_name: e.target.value })}
              placeholder="e.g. ANZ KiwiSaver"
              icon="🏦"
            />

            <FormField
              label="Maturity Age"
              name="maturity_age"
              type="number"
              value={formData.maturity_age}
              onChange={(e) => updateFormData({ maturity_age: e.target.value })}
              icon="🎂"
            />
          </div>

          <div style={{ marginTop: '20px', display: 'flex', gap: '16px', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={formData.already_in_kiwisaver}
                onChange={(e) => updateFormData({ already_in_kiwisaver: e.target.checked })}
                style={{ transform: 'scale(1.2)' }}
              />
              <span style={{ fontSize: '14px', color: '#374151' }}>Already in KiwiSaver</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={formData.employed}
                onChange={(e) => updateFormData({ employed: e.target.checked })}
                style={{ transform: 'scale(1.2)' }}
              />
              <span style={{ fontSize: '14px', color: '#374151' }}>Currently Employed</span>
            </label>
          </div>
        </div>
      )}

      {/* Results */}
      {projectionData ? (
        <>
          {/* Summary Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '16px',
            marginBottom: '24px'
          }}>
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
              border: '1px solid #f1f5f9',
              textAlign: 'center'
            }}>
              <h4 style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Target Projection</h4>
              <p style={{ fontSize: '24px', fontWeight: '700', color: '#3b82f6' }}>
                {formatCurrency(projectionData.projections.final_target)}
              </p>
              <p style={{ fontSize: '12px', color: '#6b7280' }}>Expected growth scenario</p>
            </div>

            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
              border: '1px solid #f1f5f9',
              textAlign: 'center'
            }}>
              <h4 style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Conservative Projection</h4>
              <p style={{ fontSize: '24px', fontWeight: '700', color: '#ef4444' }}>
                {formatCurrency(projectionData.projections.final_low)}
              </p>
              <p style={{ fontSize: '12px', color: '#6b7280' }}>Low returns scenario</p>
            </div>

            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
              border: '1px solid #f1f5f9',
              textAlign: 'center'
            }}>
              <h4 style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Total Contributions</h4>
              <p style={{ fontSize: '24px', fontWeight: '700', color: '#4f46e5' }}>
                {formatCurrency(projectionData.projections.total_member_contributions + projectionData.projections.total_employer_contributions)}
              </p>
              <p style={{ fontSize: '12px', color: '#6b7280' }}>You + Employer + Govt</p>
            </div>
          </div>

          {/* Chart */}
          <KiwiSaverChart data={projectionData.chart_data} />
          
          {/* Print Button */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            marginTop: '24px'
          }}>
            <button
              onClick={handlePrint}
              style={{
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '12px 24px',
                fontSize: '14px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 8px rgba(59, 130, 246, 0.3)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = '#2563eb';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.4)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#3b82f6';
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(59, 130, 246, 0.3)';
              }}
            >
              <span style={{ fontSize: '16px' }}>🖨️</span>
              Print Report
            </button>
          </div>
        </>
      ) : (
        !calculateProjection.isPending && memberDataLoaded && (
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '48px',
            textAlign: 'center',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
            border: '1px solid #f1f5f9'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
              No Projection Available
            </h3>
            <p style={{ color: '#6b7280', marginBottom: '16px' }}>
              Complete the form above to see your KiwiSaver projection
            </p>
            <button
              onClick={performCalculation}
              style={{
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '12px 24px',
                fontSize: '14px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Calculate Now
            </button>
          </div>
        )
      )}
      
      {calculateProjection.isPending && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '48px',
          textAlign: 'center',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
          border: '1px solid #f1f5f9'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
            Calculating Projection...
          </h3>
          <p style={{ color: '#6b7280' }}>
            Please wait while we calculate your KiwiSaver projection
          </p>
        </div>
      )}
    </div>
  );
}