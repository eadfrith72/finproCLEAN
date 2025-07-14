import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function DocumentListStep1() {
  const navigate = useNavigate();
  
  return (
    <div>
      <h1>STEP 1 TEST - React Router imports working</h1>
      <button 
        onClick={() => navigate('/documents/templates')}
        className="bg-blue-500 text-white px-4 py-2 rounded"
      >
        Test Navigation
      </button>
    </div>
  );
}