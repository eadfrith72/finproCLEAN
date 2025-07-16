import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { 
  Activity, 
  Clock, 
  User, 
  Users,
  TrendingUp,
  Calendar,
  Target,
  Eye,
  X,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { apiClient } from '../api/client';

interface RiskAssessment {
  id: number;
  family_member_id?: number;
  completed_at: string;
  calculated_risk_profile: string;
  total_score: number;
  risk_tolerance_score: number;
  risk_capacity_score: number;
  time_horizon_score: number;
  knowledge_score: number;
}

interface FamilyMember {
  id: number;
  first_name: string;
  last_name: string;
  relationship_type: string;
}

interface RiskAssessmentHistoryProps {
  clientId: number;
  familyMembers: FamilyMember[];
}

const getRiskProfileColor = (profile: string) => {
  switch (profile.toLowerCase()) {
    case 'conservative':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'moderate conservative':
      return 'bg-cyan-100 text-cyan-800 border-cyan-200';
    case 'balanced':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'moderate growth':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'growth':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'aggressive growth':
      return 'bg-red-100 text-red-800 border-red-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-NZ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export default function RiskAssessmentHistory({ clientId, familyMembers }: RiskAssessmentHistoryProps) {
  const [selectedAssessment, setSelectedAssessment] = useState<number | null>(null);

  const { data: assessments = [], isLoading } = useQuery({
    queryKey: ['riskAssessments', clientId],
    queryFn: async () => {
      const response = await apiClient.get(`/risk/assessments?client_id=${clientId}&limit=50`);
      return response.data;
    },
  });

  const { data: assessmentDetails } = useQuery({
    queryKey: ['riskAssessmentDetails', selectedAssessment],
    queryFn: async () => {
      const response = await apiClient.get(`/risk/assessments/${selectedAssessment}`);
      return response.data;
    },
    enabled: !!selectedAssessment,
  });

  const getFamilyMemberName = (memberId?: number) => {
    if (!memberId) return 'Household';
    const member = familyMembers.find(m => m.id === memberId);
    return member ? `${member.first_name} ${member.last_name}` : 'Unknown Member';
  };

  const getRiskFactorLabel = (factor: string) => {
    switch (factor) {
      case 'RISK_TOLERANCE': return 'Risk Tolerance';
      case 'RISK_CAPACITY': return 'Risk Capacity';
      case 'TIME_HORIZON': return 'Time Horizon';
      case 'KNOWLEDGE': return 'Investment Knowledge';
      case 'GOALS': return 'Financial Goals';
      case 'CIRCUMSTANCES': return 'Personal Circumstances';
      default: return factor;
    }
  };

  const getRiskFactorIcon = (factor: string) => {
    switch (factor) {
      case 'RISK_TOLERANCE': return <Activity className="w-4 h-4" />;
      case 'RISK_CAPACITY': return <Target className="w-4 h-4" />;
      case 'TIME_HORIZON': return <Clock className="w-4 h-4" />;
      case 'KNOWLEDGE': return <TrendingUp className="w-4 h-4" />;
      case 'GOALS': return <Target className="w-4 h-4" />;
      case 'CIRCUMSTANCES': return <User className="w-4 h-4" />;
      default: return <AlertCircle className="w-4 h-4" />;
    }
  };

  const AssessmentDetailModal = () => {
    if (!selectedAssessment || !assessmentDetails) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          {/* Modal Header */}
          <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Risk Assessment Details</h2>
              <p className="text-sm text-gray-600">
                {getFamilyMemberName(assessmentDetails.family_member_id)} • {formatDate(assessmentDetails.completed_at)}
              </p>
            </div>
            <button
              onClick={() => setSelectedAssessment(null)}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Content */}
          <div className="p-6">
            {/* Score Summary */}
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="font-medium text-gray-900 mb-3">Assessment Summary</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="text-center">
                  <div className="text-sm text-gray-600">Risk Profile</div>
                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium border ${getRiskProfileColor(assessmentDetails.calculated_risk_profile)}`}>
                    {assessmentDetails.calculated_risk_profile}
                  </span>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-600">Risk Tolerance</div>
                  <div className="font-semibold text-blue-600">{assessmentDetails.risk_tolerance_score?.toFixed(1)}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-600">Risk Capacity</div>
                  <div className="font-semibold text-green-600">{assessmentDetails.risk_capacity_score?.toFixed(1)}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-600">Time Horizon</div>
                  <div className="font-semibold text-purple-600">{assessmentDetails.time_horizon_score?.toFixed(1)}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-600">Total Score</div>
                  <div className="font-semibold text-gray-900">{assessmentDetails.total_score?.toFixed(1)}</div>
                </div>
              </div>
            </div>

            {/* Questions and Responses */}
            <div className="space-y-4">
              <h3 className="font-medium text-gray-900">Questions & Responses</h3>
              {assessmentDetails.responses?.map((response: any, index: number) => (
                <div key={response.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center space-x-2 text-blue-600">
                      {getRiskFactorIcon(response.question?.risk_factor)}
                      <span className="text-sm font-medium">{getRiskFactorLabel(response.question?.risk_factor)}</span>
                      {response.question?.weight > 1 && (
                        <span className="text-xs text-gray-500">Weight: {response.question.weight}x</span>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium text-gray-900">Score: {response.score?.toFixed(1)}</div>
                    </div>
                  </div>
                  
                  <h4 className="font-medium text-gray-900 mb-2">{response.question?.question_text}</h4>
                  
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="text-gray-700">{response.display_value}</span>
                  </div>
                  
                  {response.question?.help_text && (
                    <p className="text-xs text-gray-500 mt-2">{response.question.help_text}</p>
                  )}
                </div>
              ))}
            </div>

            {/* Asset Allocation */}
            {assessmentDetails.asset_allocation && (
              <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                <h3 className="font-medium text-gray-900 mb-3">Recommended Asset Allocation</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {Object.entries(assessmentDetails.asset_allocation).map(([asset, percentage]) => (
                    <div key={asset} className="text-center">
                      <div className="text-sm text-gray-600 capitalize">{asset}</div>
                      <div className="font-semibold text-blue-600">{percentage}%</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="border-t border-gray-200 px-6 py-4 flex justify-end">
            <button
              onClick={() => setSelectedAssessment(null)}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center space-x-2 mb-4">
          <Activity className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-900">Risk Assessment History</h3>
        </div>
        <div className="text-center py-8 text-gray-500">Loading assessments...</div>
      </div>
    );
  }

  if (assessments.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Activity className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900">Risk Assessment History</h3>
          </div>
          <Link
            to={`/clients/${clientId}/risk-assessment`}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
          >
            Start Assessment
          </Link>
        </div>
        <div className="text-center py-8 text-gray-500">
          <Activity className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p>No risk assessments completed yet.</p>
          <p className="text-sm mt-2">Complete an assessment to see risk profiles and recommendations.</p>
        </div>
      </div>
    );
  }

  // Group assessments by family member
  const groupedAssessments = assessments.reduce((groups: { [key: string]: RiskAssessment[] }, assessment: RiskAssessment) => {
    const key = assessment.family_member_id ? `member_${assessment.family_member_id}` : 'household';
    if (!groups[key]) groups[key] = [];
    groups[key].push(assessment);
    return groups;
  }, {});

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-2">
          <Activity className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-900">Risk Assessment History</h3>
        </div>
        <Link
          to={`/clients/${clientId}/risk-assessment`}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          New Assessment
        </Link>
      </div>

      <div className="space-y-6">
        {Object.entries(groupedAssessments).map(([key, memberAssessments]) => {
          const isHousehold = key === 'household';
          const memberId = isHousehold ? undefined : parseInt(key.replace('member_', ''));
          const memberName = getFamilyMemberName(memberId);
          const latestAssessment = memberAssessments[0]; // Assuming sorted by date desc

          return (
            <div key={key} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  {isHousehold ? (
                    <Users className="w-5 h-5 text-blue-600" />
                  ) : (
                    <User className="w-5 h-5 text-green-600" />
                  )}
                  <div>
                    <h4 className="font-medium text-gray-900">{memberName}</h4>
                    <p className="text-sm text-gray-500">
                      {memberAssessments.length} assessment{memberAssessments.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getRiskProfileColor(latestAssessment.calculated_risk_profile)}`}>
                    {latestAssessment.calculated_risk_profile}
                  </span>
                  <p className="text-xs text-gray-500 mt-1">
                    Latest: {formatDate(latestAssessment.completed_at)}
                  </p>
                  <button
                    onClick={() => setSelectedAssessment(latestAssessment.id)}
                    className="mt-2 inline-flex items-center px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
                  >
                    <Eye className="w-3 h-3 mr-1" />
                    View Details
                  </button>
                </div>
              </div>

              {/* Latest Assessment Summary */}
              <div className="grid grid-cols-4 gap-4 mb-4 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <div className="text-sm text-gray-600">Risk Tolerance</div>
                  <div className="font-semibold text-blue-600">{latestAssessment.risk_tolerance_score?.toFixed(1)}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-600">Risk Capacity</div>
                  <div className="font-semibold text-green-600">{latestAssessment.risk_capacity_score?.toFixed(1)}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-600">Time Horizon</div>
                  <div className="font-semibold text-purple-600">{latestAssessment.time_horizon_score?.toFixed(0)} yrs</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-600">Total Score</div>
                  <div className="font-semibold text-gray-900">{latestAssessment.total_score?.toFixed(1)}</div>
                </div>
              </div>

              {/* Assessment History */}
              {memberAssessments.length > 1 && (
                <div className="space-y-2">
                  <h5 className="text-sm font-medium text-gray-700 flex items-center">
                    <Clock className="w-4 h-4 mr-1" />
                    Previous Assessments
                  </h5>
                  <div className="space-y-1">
                    {memberAssessments.slice(1, 4).map((assessment) => (
                      <div 
                        key={assessment.id} 
                        className="flex items-center justify-between text-sm py-2 px-3 bg-gray-50 rounded hover:bg-gray-100 cursor-pointer"
                        onClick={() => setSelectedAssessment(assessment.id)}
                      >
                        <span className="text-gray-600">{formatDate(assessment.completed_at)}</span>
                        <span className={`px-2 py-1 rounded text-xs ${getRiskProfileColor(assessment.calculated_risk_profile)}`}>
                          {assessment.calculated_risk_profile}
                        </span>
                        <div className="flex items-center space-x-2">
                          <span className="text-gray-500">Score: {assessment.total_score?.toFixed(1)}</span>
                          <Eye className="w-3 h-3 text-blue-600" />
                        </div>
                      </div>
                    ))}
                    {memberAssessments.length > 4 && (
                      <div className="text-xs text-gray-500 text-center py-1">
                        +{memberAssessments.length - 4} more assessments
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {assessments.length > 0 && (
        <div className="mt-6 pt-4 border-t border-gray-200">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">
              Total assessments: {assessments.length}
            </span>
            <Link
              to={`/clients/${clientId}/risk-assessment`}
              className="text-blue-600 hover:text-blue-700 font-medium flex items-center"
            >
              <TrendingUp className="w-4 h-4 mr-1" />
              View Risk Analysis
            </Link>
          </div>
        </div>
      )}

      {/* Assessment Detail Modal */}
      <AssessmentDetailModal />
    </div>
  );
}