import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';

// Basic version without complex imports
export default function DocumentListBasic() {
  console.log('DocumentListBasic rendering...');
  
  const navigate = useNavigate();
  const [showDebug, setShowDebug] = useState(true);

  return (
    <div className="space-y-6">
      {/* Debug Info */}
      {showDebug && (
        <div className="p-4 bg-yellow-100 border border-yellow-400 rounded">
          <h3 className="font-bold">Debug: DocumentListBasic Component</h3>
          <p>✅ Component is rendering successfully</p>
          <p>✅ React hooks are working</p>
          <p>✅ No import errors</p>
          <button 
            onClick={() => setShowDebug(false)}
            className="mt-2 px-3 py-1 bg-yellow-500 text-white rounded text-sm"
          >
            Hide Debug
          </button>
        </div>
      )}
      
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Documents</h2>
          <p className="mt-1 text-sm text-gray-600">
            Manage and generate client documents
          </p>
        </div>
        <div className="flex space-x-3">
          <Link
            to="/documents/templates"
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            📄 Templates
          </Link>
          <button
            onClick={() => navigate('/documents/generate')}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
          >
            ➕ Generate Document
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium mb-4">Basic Document Management</h3>
        <p className="text-gray-600 mb-4">
          This is a simplified version to test basic functionality before adding complex features.
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-gray-200 rounded-lg p-4">
            <h4 className="font-medium mb-2">📄 Templates</h4>
            <p className="text-sm text-gray-600 mb-3">Manage document templates</p>
            <Link 
              to="/documents/templates"
              className="text-indigo-600 hover:text-indigo-500 text-sm font-medium"
            >
              View Templates →
            </Link>
          </div>
          
          <div className="border border-gray-200 rounded-lg p-4">
            <h4 className="font-medium mb-2">✨ Generate</h4>
            <p className="text-sm text-gray-600 mb-3">Create new documents</p>
            <button 
              onClick={() => navigate('/documents/generate')}
              className="text-indigo-600 hover:text-indigo-500 text-sm font-medium"
            >
              Generate Document →
            </button>
          </div>
          
          <div className="border border-gray-200 rounded-lg p-4">
            <h4 className="font-medium mb-2">📋 All Documents</h4>
            <p className="text-sm text-gray-600 mb-3">View all documents</p>
            <span className="text-gray-400 text-sm">Coming soon...</span>
          </div>
        </div>
      </div>
    </div>
  );
}