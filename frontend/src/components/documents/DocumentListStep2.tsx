import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  DocumentTextIcon,
  PlusIcon
} from '@heroicons/react/24/outline';

export default function DocumentListStep2() {
  const navigate = useNavigate();
  
  return (
    <div>
      <h1>STEP 2 TEST - HeroIcons imports</h1>
      <div className="flex items-center space-x-2 my-4">
        <DocumentTextIcon className="h-5 w-5" />
        <span>Document Icon</span>
      </div>
      <div className="flex items-center space-x-2 my-4">
        <PlusIcon className="h-5 w-5" />
        <span>Plus Icon</span>
      </div>
      <button 
        onClick={() => navigate('/documents/templates')}
        className="bg-blue-500 text-white px-4 py-2 rounded flex items-center space-x-2"
      >
        <PlusIcon className="h-4 w-4" />
        <span>Test with Icon</span>
      </button>
    </div>
  );
}