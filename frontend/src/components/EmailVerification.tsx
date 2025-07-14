import React, { useEffect, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Loader2, AlertCircle } from 'lucide-react';
import { Button } from './ui/Button';
import { apiClient } from '../api/client';

const EmailVerification: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'invalid'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      setMessage('Invalid verification link. Please check your email for the correct link.');
      return;
    }

    verifyEmail(token);
  }, [token]);

  const verifyEmail = async (verificationToken: string) => {
    try {
      const response = await apiClient.post('/auth/verify-email', null, {
        params: { token: verificationToken }
      });
      
      setStatus('success');
      setMessage(response.data.message || 'Email verified successfully. You can now log in.');
      
      // Redirect to login after 3 seconds
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (error: any) {
      setStatus('error');
      setMessage(error.response?.data?.detail || 'Failed to verify email. The link may be expired or invalid.');
    }
  };

  const getIcon = () => {
    switch (status) {
      case 'loading':
        return <Loader2 className="w-16 h-16 text-blue-500 animate-spin" />;
      case 'success':
        return <CheckCircle className="w-16 h-16 text-green-500" />;
      case 'error':
      case 'invalid':
        return <XCircle className="w-16 h-16 text-red-500" />;
      default:
        return <AlertCircle className="w-16 h-16 text-gray-500" />;
    }
  };

  const getTitle = () => {
    switch (status) {
      case 'loading':
        return 'Verifying your email...';
      case 'success':
        return 'Email Verified!';
      case 'error':
        return 'Verification Failed';
      case 'invalid':
        return 'Invalid Link';
      default:
        return 'Email Verification';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <div className="flex flex-col items-center">
            {getIcon()}
            
            <h2 className="mt-6 text-center text-2xl font-bold text-gray-900">
              {getTitle()}
            </h2>
            
            <p className="mt-4 text-center text-sm text-gray-600">
              {message}
            </p>

            {status === 'success' && (
              <div className="mt-6 text-center">
                <p className="text-sm text-gray-500 mb-4">
                  Redirecting to login page...
                </p>
                <Link to="/login">
                  <Button>Go to Login</Button>
                </Link>
              </div>
            )}

            {(status === 'error' || status === 'invalid') && (
              <div className="mt-6 w-full space-y-4">
                <Link to="/login" className="block">
                  <Button variant="default" className="w-full">
                    Go to Login
                  </Button>
                </Link>
                <Link to="/resend-verification" className="block">
                  <Button variant="outline" className="w-full">
                    Resend Verification Email
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmailVerification;