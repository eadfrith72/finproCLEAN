import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Users, 
  ChevronRight, 
  ChevronLeft, 
  Save, 
  AlertCircle, 
  CheckCircle, 
  Activity,
  Target,
  TrendingUp,
  Clock,
  BookOpen,
  Briefcase
} from 'lucide-react';
import { clientApi } from '../api/client';
import { apiClient } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import FormField from './FormField';
import RiskProfileComparison from './RiskProfileComparison';
import RiskCapacityToleranceMatrix from './RiskCapacityToleranceMatrix';

interface FamilyMember {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  relationship_type: string;
  employment_status?: string;
  risk_assessments?: any[];
}

interface RiskAssessment {
  id: number;
  family_member_id?: number;
  is_completed: boolean;
  completed_at?: string;
  total_score: number;
  calculated_risk_profile?: string;
  final_risk_profile?: string;
}

interface Question {
  id: number;
  question_text: string;
  question_type: 'multiple_choice' | 'scale' | 'yes_no' | 'numerical' | 'text';
  risk_factor: string;
  order_index: number;
  section_name?: string;
  is_required: boolean;
  weight: number;
  help_text?: string;
  min_value?: number;
  max_value?: number;
  options: QuestionOption[];
}

interface QuestionOption {
  id: number;
  option_text: string;
  option_value?: string;
  score: number;
  order_index: number;
}

interface AssessmentResponse {
  question_id: number;
  selected_option_id?: number;
  numerical_value?: number;
  text_value?: string;
  boolean_value?: boolean;
  response_time_seconds?: number;
}

const getRiskFactorIcon = (factor: string) => {
  switch (factor) {
    case 'risk_tolerance': return <Activity className="w-5 h-5" />;
    case 'risk_capacity': return <Briefcase className="w-5 h-5" />;
    case 'time_horizon': return <Clock className="w-5 h-5" />;
    case 'knowledge': return <BookOpen className="w-5 h-5" />;
    case 'goals': return <Target className="w-5 h-5" />;
    case 'circumstances': return <TrendingUp className="w-5 h-5" />;
    default: return <AlertCircle className="w-5 h-5" />;
  }
};

const getRiskFactorLabel = (factor: string) => {
  switch (factor) {
    case 'risk_tolerance': return 'Risk Tolerance';
    case 'risk_capacity': return 'Risk Capacity';
    case 'time_horizon': return 'Time Horizon';
    case 'knowledge': return 'Investment Knowledge';
    case 'goals': return 'Financial Goals';
    case 'circumstances': return 'Personal Circumstances';
    default: return factor;
  }
};

export default function EnhancedRiskAssessment() {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // State management
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);
  const [currentMemberIndex, setCurrentMemberIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Map<string, AssessmentResponse>>(new Map());
  const [showComparison, setShowComparison] = useState(false);
  const [questionnaire, setQuestionnaire] = useState<any>(null);
  const [completedAssessments, setCompletedAssessments] = useState<any[]>([]);

  // Fetch client and family members
  const { data: client } = useQuery({
    queryKey: ['client', clientId],
    queryFn: () => clientApi.getById(Number(clientId)).then(res => res.data),
    enabled: !!clientId,
  });

  const { data: familyMembers = [] } = useQuery({
    queryKey: ['familyMembers', clientId],
    queryFn: () => clientApi.getFamilyMembers(Number(clientId)).then(res => res.data),
    enabled: !!clientId,
  });

  // Fetch questionnaire
  const { data: questionnaires } = useQuery({
    queryKey: ['questionnaires'],
    queryFn: async () => {
      const response = await apiClient.get('/risk/questionnaires');
      return response.data;
    },
  });

  // Create assessment mutation
  const createAssessmentMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post('/risk/assessments', data);
      return response.data;
    },
    onSuccess: (data, variables) => {
      showToast(`Assessment completed for ${getFamilyMemberName(variables.family_member_id)}`, 'success');
      queryClient.invalidateQueries({ queryKey: ['assessments', clientId] });
      
      // Add to completed assessments
      setCompletedAssessments([...completedAssessments, data]);
      
      // Move to next member or show comparison
      if (currentMemberIndex < selectedMembers.length - 1) {
        setCurrentMemberIndex(currentMemberIndex + 1);
        setCurrentQuestionIndex(0);
        // Clear responses for next member
        const memberId = selectedMembers[currentMemberIndex + 1];
        const newResponses = new Map(responses);
        questionnaire?.questions.forEach((q: Question) => {
          newResponses.delete(`${memberId}-${q.id}`);
        });
        setResponses(newResponses);
      } else {
        setShowComparison(true);
      }
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to save assessment', 'error');
    },
  });

  useEffect(() => {
    if (questionnaires && questionnaires.length > 0) {
      setQuestionnaire(questionnaires.find((q: any) => q.is_default) || questionnaires[0]);
    }
  }, [questionnaires]);

  const eligibleMembers = familyMembers.filter((member: FamilyMember) => {
    // Include all family members - age restriction removed for flexibility
    // In practice, advisors may want to assess minors for education planning
    return true;
  });

  const getFamilyMemberName = (memberId?: number | null) => {
    if (!memberId || memberId === 0) return 'Household';
    const member = familyMembers.find((m: FamilyMember) => m.id === memberId);
    return member ? `${member.first_name} ${member.last_name}` : 'Unknown';
  };

  const handleMemberSelection = (memberId: number) => {
    if (selectedMembers.includes(memberId)) {
      setSelectedMembers(selectedMembers.filter(id => id !== memberId));
    } else {
      setSelectedMembers([...selectedMembers, memberId]);
    }
  };

  const handleResponseChange = (questionId: number, response: Partial<AssessmentResponse>) => {
    const memberId = selectedMembers[currentMemberIndex];
    const key = `${memberId}-${questionId}`;
    const currentResponse = responses.get(key) || { question_id: questionId };
    
    responses.set(key, {
      ...currentResponse,
      ...response,
      question_id: questionId
    });
    
    setResponses(new Map(responses));
  };

  const handleNext = () => {
    if (!questionnaire) return;
    
    if (currentQuestionIndex < questionnaire.questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      // Submit assessment for current member
      submitAssessment();
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const submitAssessment = () => {
    const memberId = selectedMembers[currentMemberIndex];
    const memberResponses: AssessmentResponse[] = [];
    
    questionnaire?.questions.forEach((q: Question) => {
      const response = responses.get(`${memberId}-${q.id}`);
      if (response) {
        memberResponses.push(response);
      }
    });

    createAssessmentMutation.mutate({
      client_id: Number(clientId),
      family_member_id: memberId === 0 ? null : memberId,
      questionnaire_id: questionnaire.id,
      responses: memberResponses
    });
  };

  const renderQuestionInput = (question: Question) => {
    const memberId = selectedMembers[currentMemberIndex];
    const key = `${memberId}-${question.id}`;
    const currentResponse = responses.get(key);

    switch (question.question_type) {
      case 'multiple_choice':
        return (
          <div className="space-y-3">
            {question.options.map((option) => (
              <label
                key={option.id}
                className={`flex items-center space-x-3 p-4 border-2 rounded-lg cursor-pointer transition-all ${
                  currentResponse?.selected_option_id === option.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name={`question-${question.id}`}
                  checked={currentResponse?.selected_option_id === option.id}
                  onChange={() => handleResponseChange(question.id, { selected_option_id: option.id })}
                  className="w-4 h-4"
                />
                <span className="flex-1">{option.option_text}</span>
                <span className="text-sm text-gray-500">{option.score} pts</span>
              </label>
            ))}
          </div>
        );

      case 'scale':
        const scaleValue = currentResponse?.numerical_value || question.min_value || 1;
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Strongly Disagree</span>
              <span className="text-2xl font-bold text-blue-600">{scaleValue}</span>
              <span className="text-sm text-gray-600">Strongly Agree</span>
            </div>
            <input
              type="range"
              min={question.min_value || 1}
              max={question.max_value || 10}
              value={scaleValue}
              onChange={(e) => handleResponseChange(question.id, { numerical_value: Number(e.target.value) })}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-gray-400">
              {Array.from({ length: (question.max_value || 10) - (question.min_value || 1) + 1 }, (_, i) => (
                <span key={i}>{(question.min_value || 1) + i}</span>
              ))}
            </div>
          </div>
        );

      case 'yes_no':
        return (
          <div className="flex space-x-4">
            <button
              type="button"
              onClick={() => handleResponseChange(question.id, { boolean_value: true })}
              className={`flex-1 px-6 py-3 rounded-lg font-medium transition-all ${
                currentResponse?.boolean_value === true
                  ? 'bg-green-500 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => handleResponseChange(question.id, { boolean_value: false })}
              className={`flex-1 px-6 py-3 rounded-lg font-medium transition-all ${
                currentResponse?.boolean_value === false
                  ? 'bg-red-500 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              No
            </button>
          </div>
        );

      case 'numerical':
        return (
          <FormField
            label=""
            name={`question-${question.id}`}
            type="number"
            value={currentResponse?.numerical_value || ''}
            onChange={(e) => handleResponseChange(question.id, { numerical_value: Number(e.target.value) })}
            placeholder="Enter a number"
            min={question.min_value}
            max={question.max_value}
          />
        );

      case 'text':
        return (
          <textarea
            value={currentResponse?.text_value || ''}
            onChange={(e) => handleResponseChange(question.id, { text_value: e.target.value })}
            placeholder="Enter your response..."
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={4}
          />
        );

      default:
        return null;
    }
  };

  if (!questionnaire) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No risk questionnaire available</p>
        </div>
      </div>
    );
  }

  // Member selection screen
  if (selectedMembers.length === 0) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Risk Assessment</h1>
          <p className="text-gray-600">Select family members to assess their risk profiles</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <Users className="w-5 h-5 mr-2 text-blue-600" />
            Select Family Members
          </h2>

          <div className="space-y-3 mb-6">
            {/* Debug info */}
            {process.env.NODE_ENV === 'development' && (
              <div className="bg-gray-100 p-3 rounded text-sm">
                <strong>Debug:</strong> Found {familyMembers.length} family members, {eligibleMembers.length} eligible
              </div>
            )}
            
            {/* Household option */}
            <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:bg-gray-50">
              <input
                type="checkbox"
                checked={selectedMembers.includes(0)}
                onChange={() => handleMemberSelection(0)}
                className="w-5 h-5 text-blue-600"
              />
              <div className="ml-4">
                <div className="font-medium">Entire Household</div>
                <div className="text-sm text-gray-500">Combined assessment for the family</div>
              </div>
            </label>

            {/* Individual members */}
            {eligibleMembers.length > 0 ? (
              eligibleMembers.map((member: FamilyMember) => (
                <label key={member.id} className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={selectedMembers.includes(member.id)}
                    onChange={() => handleMemberSelection(member.id)}
                    className="w-5 h-5 text-blue-600"
                  />
                  <div className="ml-4">
                    <div className="font-medium">{member.first_name} {member.last_name}</div>
                    <div className="text-sm text-gray-500">{member.relationship_type}</div>
                  </div>
                  {member.risk_assessments && member.risk_assessments.length > 0 && (
                    <CheckCircle className="w-5 h-5 text-green-500 ml-auto" />
                  )}
                </label>
              ))
            ) : (
              <div className="text-center py-8 text-gray-500">
                <p>No family members found.</p>
                <p className="text-sm mt-2">
                  Add family members to the client first, then return to complete risk assessments.
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-between items-center">
            <button
              onClick={() => navigate(`/clients/${clientId}`)}
              className="px-4 py-2 text-gray-600 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={() => setCurrentQuestionIndex(0)}
              disabled={selectedMembers.length === 0}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Start Assessment
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Comparison view
  if (showComparison) {
    // Transform completed assessments for the comparison component
    const familyProfiles = completedAssessments.map(assessment => ({
      id: assessment.family_member_id || 0,
      name: getFamilyMemberName(assessment.family_member_id),
      risk_profile: assessment.calculated_risk_profile || 'balanced',
      risk_tolerance_score: assessment.risk_tolerance_score || 0,
      risk_capacity_score: assessment.risk_capacity_score || 0,
      time_horizon_score: assessment.time_horizon_score || 0,
      knowledge_score: assessment.knowledge_score || 0,
      total_score: assessment.total_score || 0,
    }));

    const householdProfile = familyProfiles.find(p => p.id === 0);
    const individualProfiles = familyProfiles.filter(p => p.id !== 0);

    // Prepare data for the capacity vs tolerance matrix
    const matrixProfiles = completedAssessments.map(assessment => {
      // The scores appear to be already calculated as averages (0-10 scale typically)
      // Map them to 0-100 for the matrix visualization based on a 0-10 scale
      const tolerance = Math.min(100, Math.max(0, (assessment.risk_tolerance_score || 0) * 10));
      const capacity = Math.min(100, Math.max(0, (assessment.risk_capacity_score || 0) * 10));
      
      return {
        id: assessment.family_member_id || 0,
        name: getFamilyMemberName(assessment.family_member_id),
        risk_tolerance: tolerance,
        risk_capacity: capacity,
        recommended_profile: assessment.calculated_risk_profile || 'balanced'
      };
    });

    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Risk Assessment Complete</h1>
          <p className="text-gray-600">Comprehensive risk analysis for your household</p>
        </div>

        {/* Risk Capacity vs Tolerance Matrix */}
        <div className="mb-8">
          <RiskCapacityToleranceMatrix 
            profiles={matrixProfiles}
            showRecommendations={true}
            interactive={true}
            onProfileClick={(profile) => {
              console.log('Profile clicked:', profile);
            }}
          />
        </div>

        {/* Risk Profile Comparison */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Detailed Profile Comparison</h2>
          <RiskProfileComparison 
            familyProfiles={individualProfiles.length > 0 ? individualProfiles : familyProfiles}
            householdProfile={householdProfile}
          />
        </div>

        <div className="flex justify-end mt-6">
          <button
            onClick={() => navigate(`/clients/${clientId}`)}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Return to Client Profile
          </button>
        </div>
      </div>
    );
  }

  // Question screen
  const currentQuestion = questionnaire.questions[currentQuestionIndex];
  const currentMemberId = selectedMembers[currentMemberIndex];
  const progress = ((currentQuestionIndex + 1) / questionnaire.questions.length) * 100;

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Risk Assessment</h1>
        <p className="text-gray-600">
          Assessing: <span className="font-medium">{getFamilyMemberName(currentMemberId)}</span>
          {selectedMembers.length > 1 && (
            <span className="ml-2 text-sm">({currentMemberIndex + 1} of {selectedMembers.length})</span>
          )}
        </p>
      </div>

      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex justify-between text-sm text-gray-600 mb-2">
          <span>Question {currentQuestionIndex + 1} of {questionnaire.questions.length}</span>
          <span>{Math.round(progress)}% Complete</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        {/* Question header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2 text-blue-600">
              {getRiskFactorIcon(currentQuestion.risk_factor)}
              <span className="font-medium">{getRiskFactorLabel(currentQuestion.risk_factor)}</span>
            </div>
            {currentQuestion.weight > 1 && (
              <span className="text-sm text-gray-500">Weight: {currentQuestion.weight}x</span>
            )}
          </div>
          
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {currentQuestion.question_text}
          </h3>
          
          {currentQuestion.help_text && (
            <p className="text-sm text-gray-600 mt-2">{currentQuestion.help_text}</p>
          )}
        </div>

        {/* Question input */}
        <div className="mb-8">
          {renderQuestionInput(currentQuestion)}
        </div>

        {/* Navigation */}
        <div className="flex justify-between items-center">
          <button
            onClick={handlePrevious}
            disabled={currentQuestionIndex === 0}
            className="flex items-center px-4 py-2 text-gray-600 hover:text-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-5 h-5 mr-1" />
            Previous
          </button>

          <button
            onClick={handleNext}
            className="flex items-center px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            {currentQuestionIndex === questionnaire.questions.length - 1 ? (
              <>
                <Save className="w-5 h-5 mr-2" />
                Submit Assessment
              </>
            ) : (
              <>
                Next
                <ChevronRight className="w-5 h-5 ml-1" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}