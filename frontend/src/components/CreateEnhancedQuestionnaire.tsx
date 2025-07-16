import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useNavigate } from 'react-router-dom';

export default function CreateEnhancedQuestionnaire() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const createQuestionnaireMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/risk/questionnaires/create-default');
      return response.data;
    },
    onSuccess: () => {
      showToast('Enhanced questionnaire created successfully!', 'success');
      navigate('/risk-profiles');
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to create questionnaire', 'error');
    },
  });

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Create Enhanced Risk Questionnaire</h1>
        <p className="text-gray-600 mb-6">
          This will create a comprehensive risk assessment questionnaire with:
        </p>
        <ul className="text-left max-w-md mx-auto mb-8 space-y-2">
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <span>Risk Tolerance questions (psychological willingness)</span>
          </li>
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <span>Risk Capacity questions (financial ability)</span>
          </li>
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <span>Behavioral finance scenarios</span>
          </li>
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <span>Time horizon and knowledge assessment</span>
          </li>
        </ul>
        <button
          onClick={() => createQuestionnaireMutation.mutate()}
          disabled={createQuestionnaireMutation.isPending}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {createQuestionnaireMutation.isPending ? 'Creating...' : 'Create Enhanced Questionnaire'}
        </button>
      </div>
    </div>
  );
}