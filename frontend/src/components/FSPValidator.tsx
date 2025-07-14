import React, { useState } from 'react';
import { Button } from './ui/Button';
import { CheckCircle, XCircle, Loader2, AlertTriangle, Search } from 'lucide-react';
import { apiClient } from '../api/client';

interface FSPValidationResult {
  fsp_number: string;
  is_valid: boolean;
  status?: string;
  provider_name?: string;
  registration_date?: string;
  last_checked?: string;
  error_message?: string;
}

interface FSPValidatorProps {
  value?: string;
  onChange?: (fspNumber: string, isValid: boolean) => void;
  required?: boolean;
  className?: string;
}

const FSPValidator: React.FC<FSPValidatorProps> = ({
  value = '',
  onChange,
  required = false,
  className = ''
}) => {
  const [fspNumber, setFspNumber] = useState(value);
  const [validationState, setValidationState] = useState<'idle' | 'validating' | 'valid' | 'invalid'>('idle');
  const [validationResult, setValidationResult] = useState<FSPValidationResult | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const validateFSP = async (number: string, onlineCheck: boolean = false) => {
    if (!number || number.length < 5) {
      setValidationState('invalid');
      setValidationResult({
        fsp_number: number,
        is_valid: false,
        error_message: 'FSP number must be 5-7 digits'
      });
      onChange?.(number, false);
      return;
    }

    setValidationState('validating');
    
    try {
      const response = await apiClient.post('/staff/validate-fsp', null, {
        params: {
          fsp_number: number,
          online_check: onlineCheck
        }
      });

      const result: FSPValidationResult = response.data;
      setValidationResult(result);
      setValidationState(result.is_valid ? 'valid' : 'invalid');
      onChange?.(number, result.is_valid);
      
      if (result.is_valid && onlineCheck) {
        setShowDetails(true);
      }
    } catch (error: any) {
      console.error('FSP validation error:', error);
      setValidationState('invalid');
      setValidationResult({
        fsp_number: number,
        is_valid: false,
        error_message: error.response?.data?.detail || 'Validation failed'
      });
      onChange?.(number, false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setFspNumber(newValue);
    
    // Reset validation state when user types
    if (validationState !== 'idle') {
      setValidationState('idle');
      setValidationResult(null);
      setShowDetails(false);
    }

    // Auto-validate on format completion (5-7 digits)
    if (newValue.length >= 5 && /^\d{5,7}$/.test(newValue)) {
      validateFSP(newValue, false);
    }
  };

  const handleFullValidation = () => {
    validateFSP(fspNumber, true);
  };

  const getValidationIcon = () => {
    switch (validationState) {
      case 'validating':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'valid':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'invalid':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'text-green-600 bg-green-100';
      case 'inactive':
      case 'cancelled':
        return 'text-red-600 bg-red-100';
      case 'suspended':
        return 'text-yellow-600 bg-yellow-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          FSP Number {required && <span className="text-red-500">*</span>}
        </label>
        <div className="relative">
          <input
            type="text"
            value={fspNumber}
            onChange={handleInputChange}
            placeholder="Enter 5-7 digit FSP number"
            className={`
              block w-full px-3 py-2 pr-10 border rounded-md shadow-sm 
              focus:outline-none focus:ring-purple-500 focus:border-purple-500
              ${validationState === 'valid' ? 'border-green-300' : ''}
              ${validationState === 'invalid' ? 'border-red-300' : ''}
              ${validationState === 'idle' ? 'border-gray-300' : ''}
            `}
            maxLength={7}
            pattern="[0-9]*"
          />
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
            {getValidationIcon()}
          </div>
        </div>
        
        {/* Format help text */}
        <p className="mt-1 text-xs text-gray-500">
          New Zealand FSP numbers are 5-7 digits (e.g., 12345)
        </p>
      </div>

      {/* Validation message */}
      {validationResult && (
        <div className={`
          p-3 rounded-md text-sm
          ${validationResult.is_valid ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}
        `}>
          {validationResult.is_valid ? (
            <div className="flex items-center justify-between">
              <span>✅ Valid FSP number</span>
              {!showDetails && validationResult.provider_name && (
                <button
                  onClick={() => setShowDetails(true)}
                  className="text-green-600 hover:text-green-800 underline text-xs"
                >
                  Show details
                </button>
              )}
            </div>
          ) : (
            <span>❌ {validationResult.error_message}</span>
          )}
        </div>
      )}

      {/* Online validation button */}
      {validationState === 'valid' && validationResult && !validationResult.provider_name && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleFullValidation}
          disabled={validationState === 'validating'}
        >
          <Search className="w-4 h-4 mr-2" />
          Verify with FSPR Database
        </Button>
      )}

      {/* Detailed validation results */}
      {showDetails && validationResult?.is_valid && validationResult.provider_name && (
        <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
          <h4 className="font-medium text-blue-900 mb-2">FSPR Details</h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Provider:</span>
              <span className="font-medium">{validationResult.provider_name}</span>
            </div>
            
            {validationResult.status && (
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Status:</span>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(validationResult.status)}`}>
                  {validationResult.status.charAt(0).toUpperCase() + validationResult.status.slice(1)}
                </span>
              </div>
            )}
            
            {validationResult.registration_date && (
              <div className="flex justify-between">
                <span className="text-gray-600">Registered:</span>
                <span>{new Date(validationResult.registration_date).toLocaleDateString()}</span>
              </div>
            )}
            
            {validationResult.last_checked && (
              <div className="flex justify-between">
                <span className="text-gray-600">Last Checked:</span>
                <span>{new Date(validationResult.last_checked).toLocaleString()}</span>
              </div>
            )}
          </div>
          
          <button
            onClick={() => setShowDetails(false)}
            className="mt-3 text-blue-600 hover:text-blue-800 text-xs underline"
          >
            Hide details
          </button>
        </div>
      )}

      {/* Warning for format-only validation */}
      {validationState === 'valid' && 
       validationResult?.error_message?.includes('format check only') && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
          <div className="flex items-center">
            <AlertTriangle className="w-4 h-4 text-yellow-600 mr-2" />
            <span className="text-yellow-800 text-sm">
              Format validated only. Click "Verify with FSPR Database" for full validation.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default FSPValidator;