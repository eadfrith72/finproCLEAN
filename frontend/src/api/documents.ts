import { apiClient } from './client';

// Types
export interface TemplateCategory {
  id: number;
  name: string;
  description?: string;
  icon?: string;
  display_order: number;
  is_active: boolean;
  template_count?: number;
}

export interface DocumentTemplate {
  id: number;
  firm_id: number;
  category_id?: number;
  name: string;
  description?: string;
  template_type: string;
  format: string;
  is_active: boolean;
  is_firm_default: boolean;
  is_system_template: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  created_by: number;
  category?: TemplateCategory;
}

export interface Document {
  id: number;
  firm_id: number;
  client_id: number;
  template_id?: number;
  title: string;
  description?: string;
  document_type: string;
  status: DocumentStatus;
  format: string;
  file_size?: number;
  adviser_id: number;
  current_version: number;
  is_latest: boolean;
  created_at: string;
  updated_at: string;
  client_name?: string;
  adviser_name?: string;
  template_name?: string;
}

export interface DocumentVersion {
  id: number;
  document_id: number;
  version_number: number;
  file_size?: number;
  changes_summary?: string;
  comment?: string;
  created_at: string;
  created_by: number;
  creator_name?: string;
}

export interface DocumentVariable {
  id: number;
  category: string;
  path: string;
  display_name: string;
  description?: string;
  data_type: string;
  format_template?: string;
  default_value?: string;
  example_value?: string;
  is_array: boolean;
  is_computed: boolean;
  tags?: string[];
}

export const DocumentTemplateType = {
  STATEMENT_OF_ADVICE: 'statement_of_advice',
  RECORD_OF_ADVICE: 'record_of_advice',
  INVESTMENT_REVIEW: 'investment_review',
  INSURANCE_REVIEW: 'insurance_review',
  RETIREMENT_PLAN: 'retirement_plan',
  KIWISAVER_ADVICE: 'kiwisaver_advice',
  KIWISAVER_SOA: 'kiwisaver_soa',
  ESTATE_PLAN: 'estate_plan',
  TAX_PLANNING: 'tax_planning',
  CLIENT_AGREEMENT: 'client_agreement',
  DISCLOSURE_STATEMENT: 'disclosure_statement',
  CUSTOM: 'custom'
} as const;

export type DocumentTemplateType = typeof DocumentTemplateType[keyof typeof DocumentTemplateType];

export const DocumentStatus = {
  DRAFT: 'draft',
  UNDER_REVIEW: 'under_review',
  APPROVED: 'approved',
  SENT_TO_CLIENT: 'sent_to_client',
  SIGNED: 'signed',
  ARCHIVED: 'archived'
} as const;

export type DocumentStatus = typeof DocumentStatus[keyof typeof DocumentStatus];

export const DocumentFormat = {
  DOCX: 'docx',
  PDF: 'pdf',
  HTML: 'html'
} as const;

export type DocumentFormat = typeof DocumentFormat[keyof typeof DocumentFormat];

// API Functions

// Template Categories
export async function getTemplateCategories(isActive: boolean = true): Promise<TemplateCategory[]> {
  const response = await apiClient.get('/documents/templates/categories', {
    params: { is_active: isActive }
  });
  return response.data;
}

// Templates
export async function getTemplates(params?: {
  category_id?: number;
  template_type?: DocumentTemplateType;
  is_active?: boolean;
  include_system?: boolean;
}): Promise<DocumentTemplate[]> {
  const response = await apiClient.get('/documents/templates', {
    params
  });
  return response.data;
}

export async function getTemplate(templateId: number): Promise<DocumentTemplate> {
  const response = await apiClient.get(`/documents/templates/${templateId}`);
  return response.data;
}

export async function createTemplate(data: {
  name: string;
  description?: string;
  template_type: DocumentTemplateType;
  category_id?: number;
  file?: File;
}): Promise<DocumentTemplate> {
  const formData = new FormData();
  formData.append('name', data.name);
  if (data.description) formData.append('description', data.description);
  formData.append('template_type', data.template_type);
  if (data.category_id) formData.append('category_id', data.category_id.toString());
  if (data.file) formData.append('file', data.file);

  const response = await apiClient.post('/documents/templates', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return response.data;
}

export async function updateTemplate(templateId: number, data: {
  name?: string;
  description?: string;
  category_id?: number;
  is_active?: boolean;
  file?: File;
}): Promise<DocumentTemplate> {
  const formData = new FormData();
  if (data.name) formData.append('name', data.name);
  if (data.description) formData.append('description', data.description);
  if (data.category_id !== undefined) formData.append('category_id', data.category_id.toString());
  if (data.is_active !== undefined) formData.append('is_active', data.is_active.toString());
  if (data.file) formData.append('file', data.file);

  const response = await apiClient.put(`/documents/templates/${templateId}`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return response.data;
}

export async function deleteTemplate(templateId: number): Promise<void> {
  await apiClient.delete(`/documents/templates/${templateId}`);
}

export async function downloadTemplate(templateId: number): Promise<Blob> {
  const response = await apiClient.get(`/documents/templates/${templateId}/download`, {
    responseType: 'blob'
  });
  return response.data;
}

// Documents
export async function generateDocument(data: {
  template_id: number;
  client_id: number;
  title?: string;
  description?: string;
  custom_data?: Record<string, any>;
}): Promise<Document> {
  const response = await apiClient.post('/documents/documents/generate', data);
  return response.data;
}

export async function getDocuments(params?: {
  client_id?: number;
  document_type?: string;
  status?: DocumentStatus;
  adviser_id?: number;
  skip?: number;
  limit?: number;
}): Promise<Document[]> {
  const response = await apiClient.get('/documents/documents', {
    params
  });
  return response.data;
}

export async function getDocument(documentId: number): Promise<Document> {
  const response = await apiClient.get(`/documents/documents/${documentId}`);
  return response.data;
}

export async function updateDocument(documentId: number, data: {
  custom_content: Record<string, any>;
  changes_summary: string;
  comment?: string;
}): Promise<Document> {
  const response = await apiClient.put(`/documents/documents/${documentId}`, data);
  return response.data;
}

export async function updateDocumentStatus(documentId: number, status: DocumentStatus): Promise<void> {
  await apiClient.patch(`/documents/documents/${documentId}/status`, { status });
}

export async function downloadDocument(documentId: number, version?: number): Promise<Blob> {
  const url = version 
    ? `/documents/documents/${documentId}/download?version=${version}`
    : `/documents/documents/${documentId}/download`;
    
  const response = await apiClient.get(url, {
    responseType: 'blob'
  });
  return response.data;
}

export async function getDocumentUrl(documentId: number, version?: number): Promise<{ url: string; expires_in: number }> {
  const params = version ? { version } : {};
  const response = await apiClient.get(`/documents/documents/${documentId}/url`, {
    params
  });
  return response.data;
}

export async function getDocumentVersions(documentId: number): Promise<DocumentVersion[]> {
  const response = await apiClient.get(`/documents/documents/${documentId}/versions`);
  return response.data;
}

// Variables
export async function getDocumentVariables(params?: {
  category?: string;
  search?: string;
}): Promise<DocumentVariable[]> {
  const response = await apiClient.get('/documents/variables', {
    params
  });
  return response.data;
}

// KiwiSaver SOA specific endpoints
export async function getKiwiSaverSOATemplates(): Promise<any> {
  const response = await apiClient.get('/documents/kiwisaver-soa/templates');
  return response;
}

export async function getKiwiSaverCalculations(clientId: number, familyMemberId?: number): Promise<any> {
  const params = familyMemberId ? { family_member_id: familyMemberId } : {};
  const response = await apiClient.get(`/documents/kiwisaver-soa/calculations/${clientId}`, {
    params
  });
  return response;
}

export async function generateKiwiSaverSOA(data: {
  client_id: number;
  family_member_id?: number;
  template_id: number;
  title?: string;
  custom_data?: Record<string, any>;
}): Promise<any> {
  const response = await apiClient.post('/documents/kiwisaver-soa/generate', data);
  return response;
}

export async function getKiwiSaverSOAVariables(): Promise<any> {
  const response = await apiClient.get('/documents/kiwisaver-soa/variables');
  return response;
}

// Helper functions
export function getDocumentStatusColor(status: DocumentStatus): string {
  switch (status) {
    case DocumentStatus.DRAFT:
      return 'text-gray-600 bg-gray-100';
    case DocumentStatus.UNDER_REVIEW:
      return 'text-yellow-600 bg-yellow-100';
    case DocumentStatus.APPROVED:
      return 'text-green-600 bg-green-100';
    case DocumentStatus.SENT_TO_CLIENT:
      return 'text-blue-600 bg-blue-100';
    case DocumentStatus.SIGNED:
      return 'text-purple-600 bg-purple-100';
    case DocumentStatus.ARCHIVED:
      return 'text-gray-500 bg-gray-50';
    default:
      return 'text-gray-600 bg-gray-100';
  }
}

export function getDocumentStatusLabel(status: DocumentStatus): string {
  switch (status) {
    case DocumentStatus.DRAFT:
      return 'Draft';
    case DocumentStatus.UNDER_REVIEW:
      return 'Under Review';
    case DocumentStatus.APPROVED:
      return 'Approved';
    case DocumentStatus.SENT_TO_CLIENT:
      return 'Sent to Client';
    case DocumentStatus.SIGNED:
      return 'Signed';
    case DocumentStatus.ARCHIVED:
      return 'Archived';
    default:
      return status;
  }
}

export function getTemplateTypeLabel(type: DocumentTemplateType): string {
  switch (type) {
    case DocumentTemplateType.STATEMENT_OF_ADVICE:
      return 'Statement of Advice';
    case DocumentTemplateType.RECORD_OF_ADVICE:
      return 'Record of Advice';
    case DocumentTemplateType.INVESTMENT_REVIEW:
      return 'Investment Review';
    case DocumentTemplateType.INSURANCE_REVIEW:
      return 'Insurance Review';
    case DocumentTemplateType.RETIREMENT_PLAN:
      return 'Retirement Plan';
    case DocumentTemplateType.KIWISAVER_ADVICE:
      return 'KiwiSaver Advice';
    case DocumentTemplateType.KIWISAVER_SOA:
      return 'KiwiSaver Statement of Advice';
    case DocumentTemplateType.ESTATE_PLAN:
      return 'Estate Plan';
    case DocumentTemplateType.TAX_PLANNING:
      return 'Tax Planning';
    case DocumentTemplateType.CLIENT_AGREEMENT:
      return 'Client Agreement';
    case DocumentTemplateType.DISCLOSURE_STATEMENT:
      return 'Disclosure Statement';
    case DocumentTemplateType.CUSTOM:
      return 'Custom';
    default:
      return type;
  }
}