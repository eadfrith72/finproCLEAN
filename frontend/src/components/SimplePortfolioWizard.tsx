import React, { useState } from 'react';
import { Plus, ArrowRight, Save } from 'lucide-react';

interface SimplePortfolioWizardProps {
  isOpen: boolean;
  onClose: () => void;
}

const SimplePortfolioWizard: React.FC<SimplePortfolioWizardProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-md w-full">
        <h2 className="text-xl font-bold mb-4">Create Portfolio - Step {step}</h2>
        
        {step === 1 && (
          <div>
            <label className="block text-sm font-medium mb-2">Portfolio Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border rounded-md"
              placeholder="Enter portfolio name"
            />
          </div>
        )}
        
        {step === 2 && (
          <div>
            <p>Asset allocation step - coming soon!</p>
          </div>
        )}
        
        {step === 3 && (
          <div>
            <p>Investment selection step - coming soon!</p>
          </div>
        )}
        
        <div className="flex justify-between mt-6">
          <button
            onClick={step === 1 ? onClose : () => setStep(step - 1)}
            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>
          
          <button
            onClick={() => {
              if (step < 3) {
                setStep(step + 1);
              } else {
                alert('Portfolio created!');
                onClose();
              }
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            {step < 3 ? 'Next' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SimplePortfolioWizard;