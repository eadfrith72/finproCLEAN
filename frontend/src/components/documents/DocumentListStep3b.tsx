import React from 'react';
import { useNavigate } from 'react-router-dom';
import { QueryClient } from '@tanstack/react-query'; // Import but don't use hooks
import { 
  DocumentTextIcon,
  PlusIcon
} from '@heroicons/react/24/outline';

export default function DocumentListStep3b() {
  const navigate = useNavigate();
  
  // Test if just importing QueryClient (not hooks) works
  const testClient = new QueryClient();
  
  return (
    <div>
      <h1>STEP 3B TEST - React Query import without hooks</h1>
      <div className="my-4 p-4 bg-blue-100 rounded">
        <p><strong>React Query Import Test:</strong></p>
        <p>QueryClient created: {testClient ? 'Yes' : 'No'}</p>
        <p>This tests if the import itself is the problem</p>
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