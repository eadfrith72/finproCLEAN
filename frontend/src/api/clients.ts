import apiClient from './client';
import type { Client } from '../types';

export type { Client } from '../types';

export const clientsApi = {
  getAll: () => apiClient.get<Client[]>('/clients'),
  getById: (id: number) => apiClient.get<Client>(`/clients/${id}`),
  create: (data: Omit<Client, 'id' | 'created_at' | 'updated_at'>) => 
    apiClient.post<Client>('/clients', data),
  update: (id: number, data: Partial<Client>) => 
    apiClient.put<Client>(`/clients/${id}`, data),
  delete: (id: number) => apiClient.delete(`/clients/${id}`),
};

// Helper functions
export async function getClients(): Promise<Client[]> {
  const response = await clientsApi.getAll();
  return response.data;
}