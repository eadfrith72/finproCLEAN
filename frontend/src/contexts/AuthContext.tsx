import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { apiClient } from '../api/client';

// Types for authentication
interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  preferred_name?: string;
  role: 'super_admin' | 'firm_admin' | 'adviser' | 'assistant' | 'client';
  is_active: boolean;
  is_verified: boolean;
  permissions: {
    can_create_clients: boolean;
    can_edit_firm_settings: boolean;
    can_manage_staff: boolean;
    can_view_all_clients: boolean;
    can_run_reports: boolean;
    can_access_assumptions: boolean;
  };
  phone?: string;
  job_title?: string;
}

interface Firm {
  id: number;
  name: string;
  trading_name?: string;
  status: string;
  features: {
    kiwisaver_enabled: boolean;
    retirement_planning_enabled: boolean;
    investment_tracking_enabled: boolean;
    client_portal_enabled: boolean;
  };
}

interface AuthContextType {
  user: User | null;
  firm: Firm | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (registerData: RegisterData) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  isRole: (role: string) => boolean;
  canAccessFirm: (firmId: number) => boolean;
}

interface RegisterData {
  firm_name: string;
  trading_name?: string;
  phone?: string;
  afsl_number?: string;
  fsp_number?: string;
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

// Token management utilities
const TOKEN_KEY = 'finpro_token';
const REFRESH_TOKEN_KEY = 'finpro_refresh_token';
const USER_KEY = 'finpro_user';
const FIRM_KEY = 'finpro_firm';

const getStoredToken = () => localStorage.getItem(TOKEN_KEY);
const getStoredRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY);
const getStoredUser = () => {
  const userStr = localStorage.getItem(USER_KEY);
  return userStr ? JSON.parse(userStr) : null;
};
const getStoredFirm = () => {
  const firmStr = localStorage.getItem(FIRM_KEY);
  return firmStr ? JSON.parse(firmStr) : null;
};

const setStoredAuth = (token: string, refreshToken: string, user: User, firm: Firm) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(FIRM_KEY, JSON.stringify(firm));
};

const clearStoredAuth = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(FIRM_KEY);
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [firm, setFirm] = useState<Firm | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize auth state from localStorage
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedToken = getStoredToken();
        const storedUser = getStoredUser();
        const storedFirm = getStoredFirm();

        if (storedToken && storedUser && storedFirm) {
          setToken(storedToken);
          setUser(storedUser);
          setFirm(storedFirm);
          
          // Set token in API client
          apiClient.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
          
          // Verify token is still valid
          try {
            await apiClient.get('/auth/me');
          } catch (error) {
            // Token invalid, try to refresh
            await refreshToken();
          }
        }
      } catch (error) {
        console.error('Failed to initialize auth:', error);
        clearStoredAuth();
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Auto-refresh token when it's about to expire
  useEffect(() => {
    if (!token) return;

    // Set up token refresh interval (refresh every 23 hours if token expires in 24 hours)
    const refreshInterval = setInterval(async () => {
      try {
        await refreshToken();
      } catch (error) {
        console.error('Auto token refresh failed:', error);
        logout();
      }
    }, 23 * 60 * 60 * 1000); // 23 hours

    return () => clearInterval(refreshInterval);
  }, [token]);

  const login = async (email: string, password: string, rememberMe: boolean = false): Promise<void> => {
    try {
      setIsLoading(true);
      
      const response = await apiClient.post('/auth/login', {
        email,
        password,
        remember_me: rememberMe
      });

      const { access_token, refresh_token, user: userData, firm: firmData } = response.data;

      // Update state
      setToken(access_token);
      setUser(userData);
      setFirm(firmData);

      // Store in localStorage
      setStoredAuth(access_token, refresh_token, userData, firmData);

      // Set token in API client for future requests
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;

    } catch (error: any) {
      const message = error.response?.data?.detail || 'Login failed';
      throw new Error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (registerData: RegisterData): Promise<void> => {
    try {
      setIsLoading(true);
      
      console.log('Sending registration data:', registerData);
      const response = await apiClient.post('/auth/register', registerData);
      console.log('Registration response:', response.data);
      
      // Registration successful - user needs to verify email
      // Don't automatically log in, redirect to verification page
      
    } catch (error: any) {
      console.error('Registration error:', error);
      const message = error.response?.data?.detail || 'Registration failed';
      throw new Error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshToken = async (): Promise<void> => {
    try {
      const storedRefreshToken = getStoredRefreshToken();
      if (!storedRefreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await apiClient.post('/auth/refresh', {
        refresh_token: storedRefreshToken
      });

      const { access_token, refresh_token, user: userData, firm: firmData } = response.data;

      // Update state
      setToken(access_token);
      setUser(userData);
      setFirm(firmData);

      // Store in localStorage
      setStoredAuth(access_token, refresh_token, userData, firmData);

      // Set token in API client
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;

    } catch (error) {
      // Refresh failed, logout user
      logout();
      throw error;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      const sessionToken = token;
      
      if (sessionToken) {
        // Attempt to logout on server (don't wait for response)
        apiClient.post('/auth/logout', { session_token: sessionToken }).catch(() => {
          // Ignore errors, we're logging out anyway
        });
      }
    } catch (error) {
      // Ignore logout errors
    } finally {
      // Clear local state
      setToken(null);
      setUser(null);
      setFirm(null);
      
      // Clear localStorage
      clearStoredAuth();
      
      // Remove token from API client
      delete apiClient.defaults.headers.common['Authorization'];
    }
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    
    // Super admins have all permissions
    if (user.role === 'super_admin') return true;
    
    // Check specific permission
    return user.permissions[permission as keyof typeof user.permissions] || false;
  };

  const isRole = (role: string): boolean => {
    return user?.role === role;
  };

  const canAccessFirm = (firmId: number): boolean => {
    if (!user || !firm) return false;
    
    // Super admins can access any firm
    if (user.role === 'super_admin') return true;
    
    // Regular users can only access their own firm
    return firm.id === firmId;
  };

  const value: AuthContextType = {
    user,
    firm,
    token,
    isAuthenticated: !!user && !!token,
    isLoading,
    login,
    register,
    logout,
    refreshToken,
    hasPermission,
    isRole,
    canAccessFirm
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Higher-order component for protected routes
export const withAuth = <P extends object>(
  Component: React.ComponentType<P>,
  requiredRole?: string,
  requiredPermission?: string
) => {
  return (props: P) => {
    const { isAuthenticated, user, hasPermission, isRole } = useAuth();

    if (!isAuthenticated) {
      return (
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100vh',
          flexDirection: 'column',
          gap: '16px'
        }}>
          <div style={{ fontSize: '24px', color: '#6b7280' }}>🔐</div>
          <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
            Authentication Required
          </div>
          <div style={{ fontSize: '14px', color: '#6b7280' }}>
            Please log in to access this page
          </div>
        </div>
      );
    }

    if (requiredRole && !isRole(requiredRole)) {
      return (
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100vh',
          flexDirection: 'column',
          gap: '16px'
        }}>
          <div style={{ fontSize: '24px', color: '#ef4444' }}>⛔</div>
          <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
            Access Denied
          </div>
          <div style={{ fontSize: '14px', color: '#6b7280' }}>
            You don't have permission to access this page
          </div>
        </div>
      );
    }

    if (requiredPermission && !hasPermission(requiredPermission)) {
      return (
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100vh',
          flexDirection: 'column',
          gap: '16px'
        }}>
          <div style={{ fontSize: '24px', color: '#ef4444' }}>⛔</div>
          <div style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
            Insufficient Permissions
          </div>
          <div style={{ fontSize: '14px', color: '#6b7280' }}>
            You don't have the required permissions to access this page
          </div>
        </div>
      );
    }

    return <Component {...props} />;
  };
};

export default AuthContext;