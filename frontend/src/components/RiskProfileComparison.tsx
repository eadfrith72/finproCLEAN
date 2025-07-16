import React from 'react';
import { 
  Users, 
  TrendingUp, 
  Shield, 
  AlertTriangle,
  CheckCircle,
  XCircle,
  Activity
} from 'lucide-react';

interface FamilyMemberProfile {
  id: number;
  name: string;
  risk_profile: string;
  risk_tolerance_score: number;
  risk_capacity_score: number;
  time_horizon_score: number;
  knowledge_score: number;
  total_score: number;
}

interface RiskProfileComparisonProps {
  familyProfiles: FamilyMemberProfile[];
  householdProfile?: FamilyMemberProfile;
}

const getRiskProfileColor = (profile: string) => {
  switch (profile.toLowerCase()) {
    case 'conservative':
      return 'bg-blue-500';
    case 'moderately_conservative':
      return 'bg-cyan-500';
    case 'balanced':
      return 'bg-green-500';
    case 'moderately_aggressive':
      return 'bg-yellow-500';
    case 'aggressive':
      return 'bg-orange-500';
    case 'very_aggressive':
      return 'bg-red-500';
    default:
      return 'bg-gray-500';
  }
};

const getRiskProfileLabel = (profile: string) => {
  return profile.replace(/_/g, ' ').split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

export default function RiskProfileComparison({ 
  familyProfiles, 
  householdProfile 
}: RiskProfileComparisonProps) {
  
  // Calculate alignment score
  const calculateAlignment = () => {
    if (familyProfiles.length < 2) return 100;
    
    const profiles = familyProfiles.map(p => p.risk_profile);
    const uniqueProfiles = new Set(profiles);
    
    if (uniqueProfiles.size === 1) return 100;
    if (uniqueProfiles.size === profiles.length) return 0;
    
    return Math.round(((profiles.length - uniqueProfiles.size) / (profiles.length - 1)) * 100);
  };

  const alignment = calculateAlignment();
  const maxScore = Math.max(...familyProfiles.map(p => p.total_score));

  return (
    <div className="space-y-6">
      {/* Household Summary */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-2 flex items-center">
              <Users className="w-5 h-5 mr-2 text-blue-600" />
              Household Risk Profile
            </h3>
            <p className="text-gray-600">
              Overall household alignment: 
              <span className={`ml-2 font-bold ${
                alignment >= 75 ? 'text-green-600' : 
                alignment >= 50 ? 'text-yellow-600' : 
                'text-red-600'
              }`}>
                {alignment}%
              </span>
            </p>
          </div>
          
          {alignment < 75 && (
            <div className="flex items-center space-x-2 bg-yellow-100 px-3 py-1 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-yellow-600" />
              <span className="text-sm font-medium text-yellow-800">
                Misaligned Profiles
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Individual Profiles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {familyProfiles.map((profile) => (
          <div key={profile.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="mb-4">
              <h4 className="text-lg font-semibold text-gray-900">{profile.name}</h4>
              <div className="flex items-center mt-2">
                <div className={`w-3 h-3 rounded-full ${getRiskProfileColor(profile.risk_profile)} mr-2`} />
                <span className="font-medium">{getRiskProfileLabel(profile.risk_profile)}</span>
              </div>
            </div>

            {/* Score breakdown */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Risk Tolerance</span>
                <div className="flex items-center">
                  <div className="w-32 bg-gray-200 rounded-full h-2 mr-2">
                    <div 
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${(profile.risk_tolerance_score / 100) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {profile.risk_tolerance_score?.toFixed(1)}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Risk Capacity</span>
                <div className="flex items-center">
                  <div className="w-32 bg-gray-200 rounded-full h-2 mr-2">
                    <div 
                      className="bg-green-500 h-2 rounded-full"
                      style={{ width: `${(profile.risk_capacity_score / 100) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {profile.risk_capacity_score?.toFixed(1)}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Time Horizon</span>
                <div className="flex items-center">
                  <div className="w-32 bg-gray-200 rounded-full h-2 mr-2">
                    <div 
                      className="bg-purple-500 h-2 rounded-full"
                      style={{ width: `${(profile.time_horizon_score / 100) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {profile.time_horizon_score?.toFixed(1)}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Knowledge</span>
                <div className="flex items-center">
                  <div className="w-32 bg-gray-200 rounded-full h-2 mr-2">
                    <div 
                      className="bg-orange-500 h-2 rounded-full"
                      style={{ width: `${(profile.knowledge_score / 100) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {profile.knowledge_score?.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex justify-between items-center">
                <span className="font-medium text-gray-700">Total Score</span>
                <span className="text-xl font-bold text-gray-900">{profile.total_score?.toFixed(2)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Risk Profile Summary */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Profile Summary</h3>
        
        {/* Simple bar chart showing each family member's risk profile */}
        <div className="space-y-4">
          {familyProfiles.map((profile, index) => {
            const riskProfiles = ['Conservative', 'Moderately Conservative', 'Balanced', 'Moderately Aggressive', 'Aggressive', 'Very Aggressive'];
            const profileIndex = riskProfiles.findIndex(p => 
              p.toLowerCase().replace(/\s+/g, '_') === profile.risk_profile.toLowerCase()
            );
            const percentage = profileIndex >= 0 ? ((profileIndex + 1) / riskProfiles.length) * 100 : 50;
            
            return (
              <div key={profile.id} className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-gray-900">{profile.name}</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRiskProfileColor(profile.risk_profile)} text-white`}>
                    {getRiskProfileLabel(profile.risk_profile)}
                  </span>
                </div>
                
                <div className="relative">
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div 
                      className={`h-3 rounded-full ${getRiskProfileColor(profile.risk_profile)}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>Conservative</span>
                    <span>Aggressive</span>
                  </div>
                </div>
                
                <div className="text-sm text-gray-600">
                  Total Score: <span className="font-medium">{profile.total_score?.toFixed(2)}</span>
                </div>
              </div>
            );
          })}
        </div>
        
        {familyProfiles.length > 1 && (
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">Household Analysis</h4>
            <p className="text-sm text-blue-800">
              {alignment >= 75 
                ? "✅ Family members have well-aligned risk profiles. Consider a unified investment strategy."
                : alignment >= 50
                ? "⚠️ Some differences in risk profiles. Consider separate strategies for different members."
                : "❌ Significant differences in risk profiles. Individual strategies recommended for each member."
              }
            </p>
          </div>
        )}
      </div>

      {/* Recommendations */}
      {alignment < 75 && (
        <div className="bg-yellow-50 rounded-xl p-6 border border-yellow-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
            <AlertTriangle className="w-5 h-5 mr-2 text-yellow-600" />
            Recommendations for Misaligned Profiles
          </h3>
          <ul className="space-y-2 text-sm text-gray-700">
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 mt-0.5 mr-2 text-green-500 flex-shrink-0" />
              Consider separate investment strategies for each family member
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 mt-0.5 mr-2 text-green-500 flex-shrink-0" />
              Discuss risk tolerance differences and find common ground
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 mt-0.5 mr-2 text-green-500 flex-shrink-0" />
              Review financial goals to ensure alignment
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 mt-0.5 mr-2 text-green-500 flex-shrink-0" />
              Consider a balanced approach that accommodates both risk profiles
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}