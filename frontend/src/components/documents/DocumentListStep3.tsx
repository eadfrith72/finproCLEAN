import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { 
  DocumentTextIcon,
  PlusIcon
} from '@heroicons/react/24/outline';

export default function DocumentListStep3() {
  const navigate = useNavigate();
  
  // Test React Query
  const { data, isLoading, error } = useQuery({
    queryKey: ['test'],
    queryFn: () => Promise.resolve('React Query works!')
  });
  
  return (
    <div>
      <h1>STEP 3 TEST - React Query imports</h1>
      <div className="my-4 p-4 bg-blue-100 rounded">
        <p><strong>React Query Status:</strong></p>
        <p>Loading: {isLoading ? 'Yes' : 'No'}</p>
        <p>Error: {error ? 'Yes' : 'No'}</p>
        <p>Data: {data || 'Loading...'}</p>
      </div>
      <div className="flex items-center space-x-2 my-4">
        <DocumentTextIcon className="h-5 w-5" />
        <span>Document Icon</span>
      </div>
      <button 
        onClick={() => navigate('/documents/templates')}
        className="bg-blue-500 text-white px-4 py-2 rounded flex items-center space-x-2"
      >
        <PlusIcon className="h-4 w-4" />
        <span>Test Navigation</span>
      </button>
    </div>
  );
}