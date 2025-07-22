import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
// import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import {
  Plus,
  Save,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Trash2,
  Edit2,
  GripVertical,
  Lock,
  Unlock,
  Eye,
  FileText,
  Settings,
  AlertCircle
} from 'lucide-react';
import {
  getSections,
  getSectionCategories,
  getTemplateSections,
  addSectionToTemplate,
  updateTemplateSection,
  removeSectionFromTemplate
} from '../../api/documentSections';
import type {
  DocumentSection,
  SectionCategory,
  TemplateSection
} from '../../api/documentSections';
import { updateTemplate } from '../../api/documents';
import type { DocumentTemplate } from '../../api/documents';
import { useToast } from '../../contexts/ToastContext';
import SectionPreview from './SectionPreview';

interface TemplateBuilderProps {
  template: DocumentTemplate;
  onClose: () => void;
  onSave: () => void;
}

interface TemplateSectionWithDetails extends TemplateSection {
  section: DocumentSection;
}

export default function TemplateBuilder({ template, onClose, onSave }: TemplateBuilderProps) {
  const { showToast } = useToast();
  const [selectedSections, setSelectedSections] = useState<TemplateSectionWithDetails[]>([]);
  const [availableSections, setAvailableSections] = useState<DocumentSection[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewSection, setPreviewSection] = useState<DocumentSection | null>(null);
  const [editingSection, setEditingSection] = useState<TemplateSectionWithDetails | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  
  const queryClient = useQueryClient();

  // Fetch categories
  const { data: categories = [] } = useQuery({
    queryKey: ['sectionCategories'],
    queryFn: () => getSectionCategories()
  });

  // Fetch all sections
  const { data: allSections = [] } = useQuery({
    queryKey: ['documentSections'],
    queryFn: () => getSections()
  });

  // Fetch template sections
  const { data: templateSections = [] } = useQuery({
    queryKey: ['templateSections', template.id],
    queryFn: () => getTemplateSections(template.id)
  });

  // Initialize selected sections when template sections load
  useEffect(() => {
    if (templateSections.length > 0 && allSections.length > 0) {
      const sectionsWithDetails = templateSections.map(ts => {
        const section = allSections.find(s => s.id === ts.id);
        return section ? {
          section_id: section.id,
          order_index: ts.order_index,
          is_default: ts.is_default,
          is_required: ts.is_required,
          custom_title: ts.custom_title,
          custom_variables: ts.custom_variables,
          condition_formula: ts.condition_formula,
          condition_description: ts.condition_description,
          section
        } : null;
      }).filter(Boolean) as TemplateSectionWithDetails[];
      
      setSelectedSections(sectionsWithDetails.sort((a, b) => a.order_index - b.order_index));
    }
  }, [templateSections, allSections]);

  // Filter available sections
  useEffect(() => {
    let filtered = allSections.filter(s => 
      !selectedSections.some(ss => ss.section_id === s.id)
    );
    
    if (selectedCategory) {
      filtered = filtered.filter(s => s.category_id === selectedCategory);
    }
    
    if (searchQuery) {
      filtered = filtered.filter(s => 
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    setAvailableSections(filtered);
  }, [allSections, selectedSections, selectedCategory, searchQuery]);

  // Mark template as modular
  const markModularMutation = useMutation({
    mutationFn: () => updateTemplate(template.id, { is_modular: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
    }
  });

  // Add section mutation
  const addSectionMutation = useMutation({
    mutationFn: (data: TemplateSection) => addSectionToTemplate(template.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templateSections', template.id] });
      showToast('Section added to template', 'success');
    }
  });

  // Update section mutation
  const updateSectionMutation = useMutation({
    mutationFn: ({ sectionId, data }: { sectionId: number; data: TemplateSection }) => 
      updateTemplateSection(template.id, sectionId, data),
    onSuccess: () => {
      showToast('Section updated', 'success');
    }
  });

  // Remove section mutation
  const removeSectionMutation = useMutation({
    mutationFn: (sectionId: number) => removeSectionFromTemplate(template.id, sectionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templateSections', template.id] });
      showToast('Section removed from template', 'success');
    }
  });

  const handleMoveSection = (index: number, direction: 'up' | 'down') => {
    const items = [...selectedSections];
    if (direction === 'up' && index > 0) {
      [items[index - 1], items[index]] = [items[index], items[index - 1]];
    } else if (direction === 'down' && index < items.length - 1) {
      [items[index], items[index + 1]] = [items[index + 1], items[index]];
    }
    
    // Update order indices
    const updatedItems = items.map((item, index) => ({
      ...item,
      order_index: index
    }));
    
    setSelectedSections(updatedItems);
  };

  const handleAddSection = async (section: DocumentSection) => {
    const newSection: TemplateSectionWithDetails = {
      section_id: section.id,
      order_index: selectedSections.length,
      is_default: true,
      is_required: false,
      section
    };
    
    setSelectedSections([...selectedSections, newSection]);
    
    // Save to backend
    await addSectionMutation.mutateAsync({
      section_id: section.id,
      order_index: selectedSections.length,
      is_default: true,
      is_required: false
    });

    // Mark template as modular if not already
    if (!template.is_modular) {
      markModularMutation.mutate();
    }
  };

  const handleRemoveSection = async (sectionId: number) => {
    const section = selectedSections.find(s => s.section_id === sectionId);
    if (section?.is_required) {
      showToast('Cannot remove required sections', 'error');
      return;
    }

    setSelectedSections(selectedSections.filter(s => s.section_id !== sectionId));
    await removeSectionMutation.mutateAsync(sectionId);
  };

  const handleUpdateSection = async (section: TemplateSectionWithDetails) => {
    const updated = selectedSections.map(s => 
      s.section_id === section.section_id ? section : s
    );
    setSelectedSections(updated);

    await updateSectionMutation.mutateAsync({
      sectionId: section.section_id,
      data: {
        section_id: section.section_id,
        order_index: section.order_index,
        is_default: section.is_default,
        is_required: section.is_required,
        custom_title: section.custom_title,
        custom_variables: section.custom_variables,
        condition_formula: section.condition_formula,
        condition_description: section.condition_description
      }
    });
  };

  const handleSaveOrder = async () => {
    // Update all order indices
    for (const section of selectedSections) {
      await updateSectionMutation.mutateAsync({
        sectionId: section.section_id,
        data: {
          ...section,
          section_id: section.section_id
        }
      });
    }
    showToast('Section order saved', 'success');
    onSave();
  };

  const totalVariables = Array.from(new Set(
    selectedSections.flatMap(s => s.section.variables_used)
  )).length;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-7xl h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Template Builder</h2>
            <p className="text-sm text-gray-600 mt-1">{template.name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Available Sections */}
          <div className="w-1/3 border-r border-gray-200 flex flex-col">
            <div className="p-4 border-b border-gray-200">
              <h3 className="font-medium text-gray-900 mb-3">Available Sections</h3>
              
              {/* Search */}
              <input
                type="text"
                placeholder="Search sections..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 mb-3"
              />
              
              {/* Category Filter */}
              <select
                value={selectedCategory || ''}
                onChange={(e) => setSelectedCategory(e.target.value ? Number(e.target.value) : null)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="">All Categories</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon} {cat.name}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {availableSections.map(section => (
                <div
                  key={section.id}
                  className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{section.name}</h4>
                      {section.description && (
                        <p className="text-sm text-gray-600 mt-1">{section.description}</p>
                      )}
                      <div className="mt-2 flex items-center space-x-2 text-xs text-gray-500">
                        <span>{section.category_name || 'Uncategorized'}</span>
                        {section.variables_used.length > 0 && (
                          <>
                            <span>•</span>
                            <span>{section.variables_used.length} variables</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 ml-2">
                      <button
                        onClick={() => setPreviewSection(section)}
                        className="p-1 text-gray-400 hover:text-gray-600"
                        title="Preview"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleAddSection(section)}
                        className="p-1 text-indigo-600 hover:text-indigo-700"
                        title="Add to template"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Selected Sections */}
          <div className="flex-1 flex flex-col">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">Template Sections</h3>
                <p className="text-sm text-gray-600 mt-1">
                  {selectedSections.length} sections • {totalVariables} variables
                </p>
              </div>
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-2 text-gray-400 hover:text-gray-600"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>

            {selectedSections.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No sections added yet</p>
                  <p className="text-sm text-gray-400 mt-1">
                    Add sections from the left panel to build your template
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {selectedSections.map((templateSection, index) => (
                  <div
                    key={templateSection.section_id}
                    className={`bg-white border rounded-lg p-4 shadow-sm ${
                      templateSection.is_required ? 'border-red-200' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex items-start">
                      <div className="mr-3 mt-1 flex flex-col space-y-1">
                        <button
                          onClick={() => handleMoveSection(index, 'up')}
                          className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                          disabled={index === 0 || templateSection.is_required}
                          title="Move up"
                        >
                          <ChevronUp className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleMoveSection(index, 'down')}
                          className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                          disabled={index === selectedSections.length - 1 || templateSection.is_required}
                          title="Move down"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </button>
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center">
                          <h4 className="font-medium text-gray-900">
                            {templateSection.custom_title || templateSection.section.name}
                          </h4>
                          {templateSection.is_required && (
                            <Lock className="h-4 w-4 text-red-500 ml-2" />
                          )}
                          {templateSection.is_default && (
                            <span className="ml-2 text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                              Default
                            </span>
                          )}
                        </div>
                        
                        {templateSection.section.description && (
                          <p className="text-sm text-gray-600 mt-1">
                            {templateSection.section.description}
                          </p>
                        )}
                        
                        {templateSection.condition_description && (
                          <div className="mt-2 p-2 bg-yellow-50 rounded text-sm text-yellow-800">
                            <AlertCircle className="h-4 w-4 inline mr-1" />
                            {templateSection.condition_description}
                          </div>
                        )}
                        
                        <div className="mt-2 flex items-center space-x-2 text-xs text-gray-500">
                          <span>{templateSection.section.category_name || 'Uncategorized'}</span>
                          {templateSection.section.variables_used.length > 0 && (
                            <>
                              <span>•</span>
                              <span>{templateSection.section.variables_used.length} variables</span>
                            </>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-1 ml-2">
                        <button
                          onClick={() => setEditingSection(templateSection)}
                          className="p-1 text-gray-400 hover:text-gray-600"
                          title="Settings"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleRemoveSection(templateSection.section_id)}
                          className="p-1 text-gray-400 hover:text-red-600"
                          title="Remove"
                          disabled={templateSection.is_required}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {!template.is_modular && (
              <span className="text-amber-600">
                <AlertCircle className="h-4 w-4 inline mr-1" />
                This template will be converted to modular format
              </span>
            )}
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveOrder}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center"
            >
              <Save className="h-5 w-5 mr-2" />
              Save Template
            </button>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {previewSection && (
        <SectionPreview
          section={previewSection}
          onClose={() => setPreviewSection(null)}
        />
      )}

      {/* Section Settings Modal */}
      {editingSection && (
        <SectionSettingsModal
          templateSection={editingSection}
          onSave={handleUpdateSection}
          onClose={() => setEditingSection(null)}
        />
      )}
    </div>
  );
}

// Section Settings Modal Component
interface SectionSettingsModalProps {
  templateSection: TemplateSectionWithDetails;
  onSave: (section: TemplateSectionWithDetails) => void;
  onClose: () => void;
}

function SectionSettingsModal({ templateSection, onSave, onClose }: SectionSettingsModalProps) {
  const [formData, setFormData] = useState({
    custom_title: templateSection.custom_title || '',
    is_default: templateSection.is_default,
    is_required: templateSection.is_required,
    condition_formula: templateSection.condition_formula || '',
    condition_description: templateSection.condition_description || ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...templateSection,
      ...formData
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-[60]">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Section Settings</h3>
            <p className="text-sm text-gray-600 mt-1">{templateSection.section.name}</p>
          </div>
          
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Custom Title (Optional)
              </label>
              <input
                type="text"
                value={formData.custom_title}
                onChange={(e) => setFormData({ ...formData, custom_title: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Override section title for this template"
              />
            </div>

            <div className="space-y-3">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={formData.is_default}
                  onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                  className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-sm text-gray-700">
                  Include by default when generating documents
                </span>
              </label>

              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={formData.is_required}
                  onChange={(e) => setFormData({ ...formData, is_required: e.target.checked })}
                  className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-sm text-gray-700">
                  Required section (cannot be removed)
                </span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Conditional Formula (Optional)
              </label>
              <input
                type="text"
                value={formData.condition_formula}
                onChange={(e) => setFormData({ ...formData, condition_formula: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="e.g., client.age > 65"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Condition Description (Optional)
              </label>
              <input
                type="text"
                value={formData.condition_description}
                onChange={(e) => setFormData({ ...formData, condition_description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Shown when this section is conditionally included"
              />
            </div>
          </div>

          <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}