import { apiClient } from './client';

// Types
export interface SectionCategory {
  id: number;
  name: string;
  description?: string;
  icon?: string;
  typical_position?: number;
  is_active: boolean;
  is_system_category: boolean;
  section_count?: number;
}

export interface DocumentSection {
  id: number;
  name: string;
  description?: string;
  category_id?: number;
  category_name?: string;
  content: string;
  content_preview: string;
  variables_used: string[];
  format_metadata?: Record<string, any>;
  is_locked: boolean;
  is_active: boolean;
  is_required?: boolean;
  version: number;
  usage_count: number;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface TemplateSection {
  section_id: number;
  order_index: number;
  is_default: boolean;
  is_required: boolean;
  custom_title?: string;
  custom_variables?: Record<string, any>;
  condition_formula?: string;
  condition_description?: string;
}

export interface SectionVersion {
  version_number: number;
  changes_summary?: string;
  change_type: string;
  created_at: string;
  created_by?: string;
}

export interface ExtractedSection {
  name: string;
  content: string;
  level: number;
  format_metadata: Record<string, any>;
  variables_used: string[];
}

// API Functions

// Section Categories
export async function getSectionCategories(isActive: boolean = true): Promise<SectionCategory[]> {
  const response = await apiClient.get('/documents/sections/categories', {
    params: { is_active: isActive }
  });
  return response.data;
}

export async function createSectionCategory(data: {
  name: string;
  description?: string;
  icon?: string;
  typical_position?: number;
}): Promise<SectionCategory> {
  const formData = new FormData();
  formData.append('name', data.name);
  if (data.description) formData.append('description', data.description);
  if (data.icon) formData.append('icon', data.icon);
  if (data.typical_position !== undefined) formData.append('typical_position', data.typical_position.toString());
  
  const response = await apiClient.post('/documents/sections/categories', formData);
  return response.data;
}

// Document Sections
export async function getSections(params?: {
  category_id?: number;
  search?: string;
  tags?: string[];
  template_type?: string;
  skip?: number;
  limit?: number;
}): Promise<DocumentSection[]> {
  const queryParams: any = { ...params };
  if (params?.tags?.length) {
    queryParams.tags = params.tags.join(',');
  }
  
  const response = await apiClient.get('/documents/sections/sections', {
    params: queryParams
  });
  return response.data;
}

export async function getSection(sectionId: number): Promise<DocumentSection> {
  const response = await apiClient.get(`/documents/sections/sections/${sectionId}`);
  return response.data;
}

export async function createSection(data: {
  name: string;
  description?: string;
  category_id?: number;
  content: string;
  tags?: string[];
}): Promise<DocumentSection> {
  const response = await apiClient.post('/documents/sections/sections', data);
  return response.data;
}

export async function updateSection(sectionId: number, data: {
  name?: string;
  description?: string;
  category_id?: number;
  content?: string;
  tags?: string[];
  is_locked?: boolean;
  is_active?: boolean;
  changes_summary?: string;
}): Promise<DocumentSection> {
  const response = await apiClient.put(`/documents/sections/sections/${sectionId}`, data);
  return response.data;
}

export async function deleteSection(sectionId: number): Promise<void> {
  await apiClient.delete(`/documents/sections/sections/${sectionId}`);
}

// Section Extraction
export async function extractSections(templateId: number, options?: {
  auto_categorize?: boolean;
  create_sections?: boolean;
}): Promise<{
  sections_created?: number;
  template_updated?: boolean;
  sections_found?: number;
  sections: ExtractedSection[] | { id: number; name: string; category?: string }[];
}> {
  const formData = new FormData();
  formData.append('template_id', templateId.toString());
  if (options?.auto_categorize !== undefined) {
    formData.append('auto_categorize', options.auto_categorize.toString());
  }
  if (options?.create_sections !== undefined) {
    formData.append('create_sections', options.create_sections.toString());
  }
  
  const response = await apiClient.post('/documents/sections/extract', formData);
  return response.data;
}

// Template Section Management
export async function getTemplateSections(templateId: number): Promise<Array<{
  id: number;
  name: string;
  description?: string;
  category?: string;
  order_index: number;
  is_default: boolean;
  is_required: boolean;
  variables_used: string[];
  content_preview: string;
}>> {
  const response = await apiClient.get(`/documents/sections/templates/${templateId}/sections`);
  return response.data;
}

export async function addSectionToTemplate(templateId: number, data: TemplateSection): Promise<void> {
  await apiClient.post(`/documents/sections/templates/${templateId}/sections`, data);
}

export async function updateTemplateSection(
  templateId: number, 
  sectionId: number, 
  data: TemplateSection
): Promise<void> {
  await apiClient.put(`/documents/sections/templates/${templateId}/sections/${sectionId}`, data);
}

export async function removeSectionFromTemplate(
  templateId: number, 
  sectionId: number
): Promise<void> {
  await apiClient.delete(`/documents/sections/templates/${templateId}/sections/${sectionId}`);
}

// Section Versions
export async function getSectionVersions(sectionId: number): Promise<SectionVersion[]> {
  const response = await apiClient.get(`/documents/sections/sections/${sectionId}/versions`);
  return response.data;
}

// Helper functions
export function getVariableList(sections: DocumentSection[]): string[] {
  const variables = new Set<string>();
  sections.forEach(section => {
    section.variables_used.forEach(v => variables.add(v));
  });
  return Array.from(variables).sort();
}

export function categorizeSections(sections: DocumentSection[]): Map<string, DocumentSection[]> {
  const categorized = new Map<string, DocumentSection[]>();
  
  sections.forEach(section => {
    const category = section.category_name || 'Uncategorized';
    if (!categorized.has(category)) {
      categorized.set(category, []);
    }
    categorized.get(category)!.push(section);
  });
  
  return categorized;
}