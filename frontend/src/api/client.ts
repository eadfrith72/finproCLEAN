import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : 'http://localhost:8002/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Log PUT requests for debugging
    if (config.method === 'put' && config.url?.includes('sections')) {
      console.log('PUT Request:', config.url);
      console.log('Request data:', config.data);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle auth errors
apiClient.interceptors.response.use(
  (response) => {
    // console.log('API Response:', response.config.url, response.status);
    return response;
  },
  (error) => {
    // Log detailed error info for 422 errors
    if (error.response?.status === 422 && error.config?.url?.includes('sections')) {
      console.error('Validation error details:', error.response.data);
      if (error.response.data.detail && Array.isArray(error.response.data.detail)) {
        error.response.data.detail.forEach((err: any, index: number) => {
          console.error(`Validation error ${index + 1}:`, err);
          if (err.loc) {
            console.error(`  Field: ${err.loc.join(' -> ')}`);
          }
        });
      }
    }
    
    if (error.response?.status === 401) {
      // Only redirect to login if we're not already on the login page
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register') {
        console.error('Authentication failed, redirecting to login...');
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user');
        localStorage.removeItem('firm');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Client API endpoints
export const clientApi = {
  // Get all clients
  getClients: () => apiClient.get('/clients/'),
  
  // Get single client with all related data
  getClient: (id: number) => apiClient.get(`/clients/${id}`),
  
  // Create new client
  createClient: (data: any) => apiClient.post('/clients/', data),
  
  // Update client
  updateClient: (id: number, data: any) => apiClient.put(`/clients/${id}`, data),
  
  // Delete client
  deleteClient: (id: number) => apiClient.delete(`/clients/${id}`),

  // Family members
  getFamilyMembers: (clientId: number) => apiClient.get(`/clients/${clientId}/family-members`),
  createFamilyMember: (clientId: number, data: any) => apiClient.post(`/clients/${clientId}/family-members`, data),
  updateFamilyMember: (clientId: number, memberId: number, data: any) => apiClient.put(`/clients/${clientId}/family-members/${memberId}`, data),
  deleteFamilyMember: (clientId: number, memberId: number) => apiClient.delete(`/clients/${clientId}/family-members/${memberId}`),

  // Income streams (using retirement API endpoints)
  getIncomeStreams: (clientId: number) => apiClient.get(`/retirement/${clientId}/income`),
  createIncomeStream: (clientId: number, data: any) => apiClient.post(`/retirement/${clientId}/income`, data),
  updateIncomeStream: (clientId: number, streamId: number, data: any) => apiClient.put(`/retirement/${clientId}/income/${streamId}`, data),
  deleteIncomeStream: (clientId: number, streamId: number) => apiClient.delete(`/retirement/${clientId}/income/${streamId}`),

  // Expense categories (using retirement API endpoints)
  getExpenseCategories: (clientId: number) => apiClient.get(`/retirement/${clientId}/expenses`),
  createExpenseCategory: (clientId: number, data: any) => apiClient.post(`/retirement/${clientId}/expenses`, data),
  updateExpenseCategory: (clientId: number, categoryId: number, data: any) => apiClient.put(`/retirement/${clientId}/expenses/${categoryId}`, data),
  deleteExpenseCategory: (clientId: number, categoryId: number) => apiClient.delete(`/retirement/${clientId}/expenses/${categoryId}`),

  // KiwiSaver accounts
  getKiwiSaverAccounts: (clientId: number) => apiClient.get(`/clients/${clientId}/kiwisaver-accounts`),
  createKiwiSaverAccount: (clientId: number, data: any) => apiClient.post(`/clients/${clientId}/kiwisaver-accounts`, data),
  updateKiwiSaverAccount: (clientId: number, accountId: number, data: any) => apiClient.put(`/clients/${clientId}/kiwisaver-accounts/${accountId}`, data),
  deleteKiwiSaverAccount: (clientId: number, accountId: number) => apiClient.delete(`/clients/${clientId}/kiwisaver-accounts/${accountId}`),

  // Financial goals
  getFinancialGoals: (clientId: number) => apiClient.get(`/clients/${clientId}/financial-goals`),
  createFinancialGoal: (clientId: number, data: any) => apiClient.post(`/clients/${clientId}/financial-goals`, data),
  updateFinancialGoal: (clientId: number, goalId: number, data: any) => apiClient.put(`/clients/${clientId}/financial-goals/${goalId}`, data),
  deleteFinancialGoal: (clientId: number, goalId: number) => apiClient.delete(`/clients/${clientId}/financial-goals/${goalId}`),

  // Financial summary
  getFinancialSummary: (clientId: number) => apiClient.get(`/clients/${clientId}/financial-summary`)
};

export default apiClient;