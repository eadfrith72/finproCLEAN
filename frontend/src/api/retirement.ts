import apiClient from './client';
import type { IncomeStream, ExpenseCategory, LumpSum, RetirementProjection, RetirementSummary } from '../types';

export const retirementApi = {
  getSummary: (clientId: number) => 
    apiClient.get<RetirementSummary>(`/retirement/${clientId}/summary`),
  
  // Income Streams
  getIncomeStreams: (clientId: number) => 
    apiClient.get<IncomeStream[]>(`/retirement/${clientId}/income`),
  createIncomeStream: (clientId: number, data: Omit<IncomeStream, 'id' | 'client_id' | 'created_at' | 'updated_at'>) => 
    apiClient.post<IncomeStream>(`/retirement/${clientId}/income`, data),
  updateIncomeStream: (clientId: number, incomeId: number, data: Partial<IncomeStream>) => 
    apiClient.put<IncomeStream>(`/retirement/${clientId}/income/${incomeId}`, data),
  deleteIncomeStream: (clientId: number, incomeId: number) => 
    apiClient.delete(`/retirement/${clientId}/income/${incomeId}`),
  
  // Expense Categories
  getExpenseCategories: (clientId: number) => 
    apiClient.get<ExpenseCategory[]>(`/retirement/${clientId}/expenses`),
  createExpenseCategory: (clientId: number, data: Omit<ExpenseCategory, 'id' | 'client_id' | 'created_at' | 'updated_at'>) => 
    apiClient.post<ExpenseCategory>(`/retirement/${clientId}/expenses`, data),
  updateExpenseCategory: (clientId: number, expenseId: number, data: Partial<ExpenseCategory>) => 
    apiClient.put<ExpenseCategory>(`/retirement/${clientId}/expenses/${expenseId}`, data),
  deleteExpenseCategory: (clientId: number, expenseId: number) => 
    apiClient.delete(`/retirement/${clientId}/expenses/${expenseId}`),
  
  // Lump Sums
  getLumpSums: (clientId: number) => 
    apiClient.get<LumpSum[]>(`/retirement/${clientId}/lump-sums`),
  createLumpSum: (clientId: number, data: Omit<LumpSum, 'id' | 'client_id' | 'created_at' | 'updated_at'>) => 
    apiClient.post<LumpSum>(`/retirement/${clientId}/lump-sums`, data),
  
  // Projections
  getProjections: (clientId: number) => 
    apiClient.get<RetirementProjection[]>(`/retirement/${clientId}/projections`),
  createProjection: (clientId: number, data: Omit<RetirementProjection, 'id' | 'client_id' | 'created_at' | 'updated_at'>) => 
    apiClient.post<RetirementProjection>(`/retirement/${clientId}/projections`, data),
  
  // Calculate
  calculate: (clientId: number) => 
    apiClient.post(`/retirement/${clientId}/calculate`),
};