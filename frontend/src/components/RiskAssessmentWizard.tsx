import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import FormField from './FormField';

interface QuestionOption {
  id: number;
  option_text: string;
  option_value?: string;
  score: number;
  order_index: number;
}

interface Question {
  id: number;
  question_text: string;
  question_type: 'multiple_choice' | 'scale' | 'yes_no' | 'numerical' | 'text';
  risk_factor: 'risk_tolerance' | 'risk_capacity' | 'time_horizon' | 'knowledge' | 'goals' | 'circumstances';
  order_index: number;
  section_name?: string;
  is_required: boolean;
  weight: number;
  help_text?: string;
  min_value?: number;
  max_value?: number;
  options: QuestionOption[];
}

interface Questionnaire {
  id: number;
  name: string;
  description?: string;
  version: string;
  instructions?: string;
  completion_message?: string;
  questions: Question[];
}

interface Assessment {
  id: number;
  client_id: number;
  questionnaire_id: number;
  is_completed: boolean;
  total_score: number;
  risk_tolerance_score: number;
  risk_capacity_score: number;
  time_horizon_score: number;
  knowledge_score: number;
  calculated_risk_profile?: string;
  final_risk_profile?: string;
  asset_allocation?: Record<string, number>;
  responses: AssessmentResponse[];
}

interface AssessmentResponse {
  question_id: number;
  selected_option_id?: number;
  numerical_value?: number;
  text_value?: string;
  boolean_value?: boolean;
  response_time_seconds?: number;
}

interface Client {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  date_of_birth?: string;
}

export default function RiskAssessmentWizard() {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  // State management
  const [client, setClient] = useState<Client | null>(null);
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
  const [responses, setResponses] = useState<Map<number, AssessmentResponse>>(new Map());
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [startTime, setStartTime] = useState<Date>(new Date());
  const [questionStartTime, setQuestionStartTime] = useState<Date>(new Date());

  // Fetch client and questionnaire data
  useEffect(() => {
    if (clientId) {
      Promise.all([
        fetchClient(parseInt(clientId)),
        fetchDefaultQuestionnaire()
      ]).then(() => {
        setLoading(false);
      }).catch(error => {
        console.error('Error loading data:', error);
        setError('Failed to load assessment data');
        setLoading(false);
      });
    }
  }, [clientId]);

  const fetchClient = async (id: number) => {
    const token = localStorage.getItem('token');
    const response = await fetch(`http://localhost:8002/api/clients/${id}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) throw new Error('Failed to fetch client');
    
    const data = await response.json();
    setClient(data);
  };

  const fetchDefaultQuestionnaire = async () => {
    const token = localStorage.getItem('token');
    const response = await fetch('http://localhost:8002/api/risk/questionnaires', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) throw new Error('Failed to fetch questionnaire');
    
    const data = await response.json();
    if (data.length > 0) {
      // Find default questionnaire or use first one
      const defaultQuestionnaire = data.find((q: Questionnaire) => q.name.includes('Standard')) || data[0];
      setQuestionnaire(defaultQuestionnaire);
    } else {
      // Create default questionnaire
      await createDefaultQuestionnaire();
    }
  };

  const createDefaultQuestionnaire = async () => {
    const token = localStorage.getItem('token');
    const response = await fetch('http://localhost:8002/api/risk/questionnaires/create-default', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) throw new Error('Failed to create default questionnaire');
    
    const result = await response.json();
    // Fetch the created questionnaire
    await fetchDefaultQuestionnaire();
  };

  const handleResponseChange = (questionId: number, response: Partial<AssessmentResponse>) => {
    const responseTime = Math.floor((new Date().getTime() - questionStartTime.getTime()) / 1000);
    
    setResponses(prev => {
      const newResponses = new Map(prev);
      newResponses.set(questionId, {
        question_id: questionId,
        response_time_seconds: responseTime,
        ...response
      });
      return newResponses;
    });

    // Reset question start time for next response
    setQuestionStartTime(new Date());
  };

  const nextStep = () => {
    if (questionnaire && currentStep < questionnaire.questions.length - 1) {
      setCurrentStep(currentStep + 1);
      setQuestionStartTime(new Date());
    } else {
      // Complete assessment
      completeAssessment();
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      setQuestionStartTime(new Date());
    }
  };

  const completeAssessment = async () => {
    if (!questionnaire || !client) return;

    setSaving(true);
    setError(null);

    try {
      const token = localStorage.getItem('token');
      const assessmentData = {
        client_id: client.id,
        questionnaire_id: questionnaire.id,
        responses: Array.from(responses.values())
      };

      const response = await fetch('http://localhost:8002/api/risk/assessments', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(assessmentData)
      });

      if (!response.ok) throw new Error('Failed to save assessment');

      const result = await response.json();
      setAssessment(result);
      setShowResults(true);

    } catch (error) {
      console.error('Error saving assessment:', error);
      setError('Failed to save assessment');
    } finally {
      setSaving(false);
    }
  };

  const getRiskFactorIcon = (factor: string) => {
    switch (factor) {
      case 'risk_tolerance': return '❤️';
      case 'risk_capacity': return '🛡️';
      case 'time_horizon': return '⏰';
      case 'knowledge': return '🧠';
      case 'goals': return '📊';
      case 'circumstances': return '📈';
      default: return '📄';
    }
  };

  const getRiskFactorColor = (factor: string) => {
    switch (factor) {
      case 'risk_tolerance': return 'text-red-600 bg-red-100';
      case 'risk_capacity': return 'text-blue-600 bg-blue-100';
      case 'time_horizon': return 'text-green-600 bg-green-100';
      case 'knowledge': return 'text-purple-600 bg-purple-100';
      case 'goals': return 'text-orange-600 bg-orange-100';
      case 'circumstances': return 'text-cyan-600 bg-cyan-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const formatRiskFactor = (factor: string) => {
    return factor.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const renderQuestion = (question: Question) => {
    const currentResponse = responses.get(question.id);

    switch (question.question_type) {
      case 'multiple_choice':
        return (
          <div className="space-y-4">
            {question.options
              .sort((a, b) => a.order_index - b.order_index)
              .map(option => (
                <label 
                  key={option.id} 
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '16px 20px',
                    border: '2px solid',
                    borderColor: currentResponse?.selected_option_id === option.id ? '#3b82f6' : '#f1f5f9',
                    borderRadius: '12px',
                    backgroundColor: currentResponse?.selected_option_id === option.id ? '#eff6ff' : '#fafbfc',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                  }}
                  onMouseEnter={(e) => {
                    if (currentResponse?.selected_option_id !== option.id) {
                      e.currentTarget.style.borderColor = '#e0e7ff';
                      e.currentTarget.style.backgroundColor = '#f8fafc';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (currentResponse?.selected_option_id !== option.id) {
                      e.currentTarget.style.borderColor = '#f1f5f9';
                      e.currentTarget.style.backgroundColor = '#fafbfc';
                    }
                  }}
                >
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    value={option.id}
                    checked={currentResponse?.selected_option_id === option.id}
                    onChange={() => handleResponseChange(question.id, { selected_option_id: option.id })}
                    style={{
                      width: '20px',
                      height: '20px',
                      cursor: 'pointer'
                    }}
                  />
                  <span style={{ flex: 1, fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
                    {option.option_text}
                  </span>
                  <span style={{
                    fontSize: '14px',
                    padding: '4px 12px',
                    borderRadius: '16px',
                    backgroundColor: currentResponse?.selected_option_id === option.id ? '#3b82f6' : '#e5e7eb',
                    color: currentResponse?.selected_option_id === option.id ? 'white' : '#6b7280',
                    fontWeight: '600'
                  }}>
                    {option.score} pts
                  </span>
                </label>
              ))}
          </div>
        );

      case 'scale':
        const minValue = question.min_value || 1;
        const maxValue = question.max_value || 10;
        const currentValue = currentResponse?.numerical_value || minValue;
        
        return (
          <div className="space-y-6">
            <div className="px-4">
              <input
                type="range"
                min={minValue}
                max={maxValue}
                step={1}
                value={currentValue}
                onChange={(e) => handleResponseChange(question.id, { numerical_value: parseInt(e.target.value) })}
                className="w-full"
                style={{
                  height: '8px',
                  borderRadius: '4px',
                  outline: 'none',
                  WebkitAppearance: 'none',
                  background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${((currentValue - minValue) / (maxValue - minValue)) * 100}%, #e5e7eb ${((currentValue - minValue) / (maxValue - minValue)) * 100}%, #e5e7eb 100%)`
                }}
              />
              <div className="flex justify-between text-sm text-gray-600 mt-2">
                <span>{minValue}</span>
                <span className="font-semibold text-lg text-blue-600">{currentValue}</span>
                <span>{maxValue}</span>
              </div>
            </div>
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-sm text-gray-600">Current Score</div>
              <div className="text-2xl font-bold text-blue-600">{currentValue} / {maxValue}</div>
            </div>
          </div>
        );

      case 'yes_no':
        return (
          <div className="space-y-4">
            <label 
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '16px 20px',
                border: '2px solid',
                borderColor: currentResponse?.boolean_value === true ? '#3b82f6' : '#f1f5f9',
                borderRadius: '12px',
                backgroundColor: currentResponse?.boolean_value === true ? '#eff6ff' : '#fafbfc',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
              }}
              onMouseEnter={(e) => {
                if (currentResponse?.boolean_value !== true) {
                  e.currentTarget.style.borderColor = '#e0e7ff';
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                }
              }}
              onMouseLeave={(e) => {
                if (currentResponse?.boolean_value !== true) {
                  e.currentTarget.style.borderColor = '#f1f5f9';
                  e.currentTarget.style.backgroundColor = '#fafbfc';
                }
              }}
            >
              <input
                type="radio"
                name={`question-${question.id}-bool`}
                checked={currentResponse?.boolean_value === true}
                onChange={() => handleResponseChange(question.id, { boolean_value: true })}
                style={{ width: '20px', height: '20px', cursor: 'pointer' }}
              />
              <span style={{ flex: 1, fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>Yes</span>
              <span style={{
                fontSize: '14px',
                padding: '4px 12px',
                borderRadius: '16px',
                backgroundColor: currentResponse?.boolean_value === true ? '#10b981' : '#e5e7eb',
                color: currentResponse?.boolean_value === true ? 'white' : '#6b7280',
                fontWeight: '600'
              }}>10 pts</span>
            </label>
            <label 
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '16px 20px',
                border: '2px solid',
                borderColor: currentResponse?.boolean_value === false ? '#3b82f6' : '#f1f5f9',
                borderRadius: '12px',
                backgroundColor: currentResponse?.boolean_value === false ? '#eff6ff' : '#fafbfc',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
              }}
              onMouseEnter={(e) => {
                if (currentResponse?.boolean_value !== false) {
                  e.currentTarget.style.borderColor = '#e0e7ff';
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                }
              }}
              onMouseLeave={(e) => {
                if (currentResponse?.boolean_value !== false) {
                  e.currentTarget.style.borderColor = '#f1f5f9';
                  e.currentTarget.style.backgroundColor = '#fafbfc';
                }
              }}
            >
              <input
                type="radio"
                name={`question-${question.id}-bool`}
                checked={currentResponse?.boolean_value === false}
                onChange={() => handleResponseChange(question.id, { boolean_value: false })}
                style={{ width: '20px', height: '20px', cursor: 'pointer' }}
              />
              <span style={{ flex: 1, fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>No</span>
              <span style={{
                fontSize: '14px',
                padding: '4px 12px',
                borderRadius: '16px',
                backgroundColor: currentResponse?.boolean_value === false ? '#ef4444' : '#e5e7eb',
                color: currentResponse?.boolean_value === false ? 'white' : '#6b7280',
                fontWeight: '600'
              }}>0 pts</span>
            </label>
          </div>
        );

      case 'numerical':
        return (
          <div className="space-y-4">
            <FormField
              label=""
              name={`question-${question.id}-numerical`}
              type="number"
              value={currentResponse?.numerical_value || ''}
              onChange={(e) => 
                handleResponseChange(question.id, { 
                  numerical_value: parseFloat(e.target.value) || 0 
                })
              }
              placeholder="Enter a number"
              min={question.min_value}
              max={question.max_value}
              icon="🔢"
              helpText={(() => {
                if (question.min_value !== undefined || question.max_value !== undefined) {
                  const parts = [];
                  if (question.min_value !== undefined) parts.push(`Min: ${question.min_value}`);
                  if (question.max_value !== undefined) parts.push(`Max: ${question.max_value}`);
                  return parts.join(' • ');
                }
                return undefined;
              })()}
            />
          </div>
        );

      case 'text':
        return (
          <div className="space-y-4">
            <FormField
              label=""
              name={`question-${question.id}-text`}
              type="textarea"
              value={currentResponse?.text_value || ''}
              onChange={(e) => 
                handleResponseChange(question.id, { text_value: e.target.value })
              }
              placeholder="Enter your response..."
              rows={3}
              icon="📝"
              style={{ resize: 'vertical' }}
            />
          </div>
        );

      default:
        return <div>Unsupported question type</div>;
    }
  };

  const renderResults = () => {
    if (!assessment) return null;

    const assetAllocation = assessment.asset_allocation || {};
    const totalAllocation = Object.values(assetAllocation).reduce((sum, value) => sum + value, 0);

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center space-x-2">
            <span style={{ fontSize: '32px' }}>🏆</span>
            <h2 className="text-2xl font-bold">Risk Assessment Complete</h2>
          </div>
          <p className="text-gray-600">
            Assessment completed for {client?.full_name}
          </p>
        </div>

        {/* Risk Profile Result */}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '20px',
          padding: '32px',
          boxShadow: '0 12px 48px rgba(0, 0, 0, 0.12)',
          border: '1px solid #f1f5f9',
          marginBottom: '24px'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px', color: '#1f2937', display: 'flex', alignItems: 'center', gap: '8px' }}>
            📊 Risk Profile
          </h3>
          <div className="text-center space-y-4">
            <div className="text-4xl font-bold text-blue-600">
              {assessment.final_risk_profile}
            </div>
            <div className="text-lg text-gray-600">
              Total Score: {assessment.total_score.toFixed(1)} / 100
            </div>
            <div style={{ width: '100%', height: '8px', backgroundColor: '#e5e7eb', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${assessment.total_score}%`, height: '100%', backgroundColor: '#3b82f6', transition: 'width 0.3s ease' }} />
            </div>
          </div>
        </div>

        {/* Factor Scores */}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '20px',
          padding: '32px',
          boxShadow: '0 12px 48px rgba(0, 0, 0, 0.12)',
          border: '1px solid #f1f5f9',
          marginBottom: '24px'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px', color: '#1f2937' }}>Risk Factor Breakdown</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span>❤️</span>
                  <span className="text-sm">Risk Tolerance</span>
                </div>
                <span className="font-semibold">{assessment.risk_tolerance_score.toFixed(1)}</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${assessment.risk_tolerance_score}%`, height: '100%', backgroundColor: '#ef4444' }} />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span>🛡️</span>
                  <span className="text-sm">Risk Capacity</span>
                </div>
                <span className="font-semibold">{assessment.risk_capacity_score.toFixed(1)}</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${assessment.risk_capacity_score}%`, height: '100%', backgroundColor: '#3b82f6' }} />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span>⏰</span>
                  <span className="text-sm">Time Horizon</span>
                </div>
                <span className="font-semibold">{assessment.time_horizon_score.toFixed(1)}</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${assessment.time_horizon_score}%`, height: '100%', backgroundColor: '#10b981' }} />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span>🧠</span>
                  <span className="text-sm">Knowledge</span>
                </div>
                <span className="font-semibold">{assessment.knowledge_score.toFixed(1)}</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${assessment.knowledge_score}%`, height: '100%', backgroundColor: '#8b5cf6' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Asset Allocation */}
        {totalAllocation > 0 && (
          <div style={{
            backgroundColor: 'white',
            borderRadius: '20px',
            padding: '32px',
            boxShadow: '0 12px 48px rgba(0, 0, 0, 0.12)',
            border: '1px solid #f1f5f9',
            marginBottom: '24px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px', color: '#1f2937', display: 'flex', alignItems: 'center', gap: '8px' }}>
              📊 Recommended Asset Allocation
            </h3>
            <div className="grid grid-cols-2 gap-4">
              {Object.entries(assetAllocation).map(([asset, percentage]) => (
                <div key={asset} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm capitalize">{asset}</span>
                    <span className="font-semibold">{percentage.toFixed(1)}%</span>
                  </div>
                  <div style={{ width: '100%', height: '6px', backgroundColor: '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${percentage}%`, height: '100%', backgroundColor: '#10b981' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex space-x-4">
          <button 
            onClick={() => navigate(`/clients/${client?.id}`)}
            className="btn btn-primary flex-1"
          >
            ✓ Return to Client
          </button>
          <button 
            onClick={() => window.print()}
            className="btn btn-secondary"
          >
            📄 Print Results
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto" style={{
        padding: '16px',
        backgroundColor: '#fee2e2',
        borderRadius: '8px',
        color: '#991b1b',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        ⚠️ {error}
      </div>
    );
  }

  if (!questionnaire || !client) {
    return (
      <div className="max-w-2xl mx-auto" style={{
        padding: '16px',
        backgroundColor: '#fef3c7',
        borderRadius: '8px',
        color: '#92400e',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        ⚠️ Unable to load assessment data
      </div>
    );
  }

  if (showResults) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        {renderResults()}
      </div>
    );
  }

  const currentQuestion = questionnaire.questions[currentStep];
  const progress = ((currentStep + 1) / questionnaire.questions.length) * 100;
  const isLastQuestion = currentStep === questionnaire.questions.length - 1;
  const currentResponse = responses.get(currentQuestion.id);
  const isAnswered = currentResponse && (
    currentResponse.selected_option_id ||
    currentResponse.numerical_value !== undefined ||
    currentResponse.text_value ||
    currentResponse.boolean_value !== undefined
  );

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">Risk Assessment</h1>
            <p className="text-gray-600">for {client.full_name}</p>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-600">
              Question {currentStep + 1} of {questionnaire.questions.length}
            </div>
            <div className="text-xs text-gray-500">
              {questionnaire.name} v{questionnaire.version}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div style={{ width: '100%', height: '8px', backgroundColor: '#e5e7eb', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${progress}%`, height: '100%', backgroundColor: '#3b82f6', transition: 'width 0.3s ease' }} />
          </div>
          <div className="flex justify-between text-xs text-gray-600">
            <span>Progress</span>
            <span>{Math.round(progress)}% complete</span>
          </div>
        </div>
      </div>

      {/* Question Card */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '20px',
        padding: '32px',
        boxShadow: '0 12px 48px rgba(0, 0, 0, 0.12)',
        border: '1px solid #f1f5f9',
        marginBottom: '32px'
      }}>
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center space-x-2">
              <div className={`p-2 rounded-lg ${getRiskFactorColor(currentQuestion.risk_factor)}`}>
                {getRiskFactorIcon(currentQuestion.risk_factor)}
              </div>
              <span className="text-sm text-gray-600 border border-gray-300 rounded px-2 py-1">
                {formatRiskFactor(currentQuestion.risk_factor)}
              </span>
              {currentQuestion.is_required && (
                <span className="text-xs text-red-600 border border-red-300 bg-red-50 rounded px-2 py-1">Required</span>
              )}
            </div>
            <h3 className="text-xl leading-relaxed font-semibold">
              {currentQuestion.question_text}
            </h3>
            {currentQuestion.help_text && (
              <p className="text-gray-600">
                {currentQuestion.help_text}
              </p>
            )}
          </div>
          <div className="text-right text-sm text-gray-500">
            Weight: {currentQuestion.weight}x
          </div>
        </div>
        {renderQuestion(currentQuestion)}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={prevStep}
          disabled={currentStep === 0}
          className="btn btn-secondary"
          style={{
            opacity: currentStep === 0 ? 0.5 : 1,
            cursor: currentStep === 0 ? 'not-allowed' : 'pointer'
          }}
        >
          ← Previous
        </button>

        <div className="flex items-center space-x-2">
          {!isAnswered && currentQuestion.is_required && (
            <div className="text-sm text-orange-600 flex items-center space-x-1">
              ⚠️ <span>Please answer this required question</span>
            </div>
          )}
        </div>

        <button
          onClick={nextStep}
          disabled={currentQuestion.is_required && !isAnswered}
          className="btn btn-primary"
          style={{
            opacity: (currentQuestion.is_required && !isAnswered) || saving ? 0.5 : 1,
            cursor: (currentQuestion.is_required && !isAnswered) || saving ? 'not-allowed' : 'pointer'
          }}
        >
          {saving ? (
            <>⏳ Saving...</>
          ) : isLastQuestion ? (
            <>Complete Assessment ✓</>
          ) : (
            <>Next →</>
          )}
        </button>
      </div>

      {/* Instructions */}
      {currentStep === 0 && questionnaire.instructions && (
        <div className="mt-6" style={{
          padding: '16px',
          backgroundColor: '#dbeafe',
          borderRadius: '8px',
          color: '#1e40af',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px'
        }}>
          <span>📄</span>
          <div>{questionnaire.instructions}</div>
        </div>
      )}
    </div>
  );
}