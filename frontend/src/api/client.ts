import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : 'http://localhost:8002/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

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

  // Income streams
  getIncomeStreams: (clientId: number) => apiClient.get(`/clients/${clientId}/income-streams`),
  createIncomeStream: (clientId: number, data: any) => apiClient.post(`/clients/${clientId}/income-streams`, data),
  updateIncomeStream: (clientId: number, streamId: number, data: any) => apiClient.put(`/clients/${clientId}/income-streams/${streamId}`, data),
  deleteIncomeStream: (clientId: number, streamId: number) => apiClient.delete(`/clients/${clientId}/income-streams/${streamId}`),

  // Expense categories
  getExpenseCategories: (clientId: number) => apiClient.get(`/clients/${clientId}/expense-categories`),
  createExpenseCategory: (clientId: number, data: any) => apiClient.post(`/clients/${clientId}/expense-categories`, data),
  updateExpenseCategory: (clientId: number, categoryId: number, data: any) => apiClient.put(`/clients/${clientId}/expense-categories/${categoryId}`, data),
  deleteExpenseCategory: (clientId: number, categoryId: number) => apiClient.delete(`/clients/${clientId}/expense-categories/${categoryId}`),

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