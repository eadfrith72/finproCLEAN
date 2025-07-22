import React, { useState, useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X, Save, FileText, Tag, Variable, AlertCircle } from 'lucide-react';
import { createSection, updateSection } from '../../api/documentSections';
import type { DocumentSection, SectionCategory } from '../../api/documentSections';
import { getDocumentVariables } from '../../api/documents';
import { useToast } from '../../contexts/ToastContext';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import { VariableHighlight } from './VariableHighlight';

interface SectionEditorProps {
  section?: DocumentSection | null;
  categories: SectionCategory[];
  onClose: () => void;
  onSave: () => void;
}

export default function SectionEditor({ section, categories, onClose, onSave }: SectionEditorProps) {
  const { showToast } = useToast();
  const [formData, setFormData] = useState({
    name: section?.name || '',
    description: section?.description || '',
    category_id: section?.category_id || null,
    content: section?.content || '',
    tags: section?.tags || [],
    changes_summary: ''
  });
  
  const [tagInput, setTagInput] = useState('');
  const [showVariables, setShowVariables] = useState(false);
  const [availableVariables, setAvailableVariables] = useState<string[]>([]);

  // Initialize TipTap editor
  const editor = useEditor({
    extensions: [
      StarterKit,
      Highlight,
      Placeholder.configure({
        placeholder: 'Enter section content...'
      }),
      VariableHighlight
    ],
    content: formData.content,
    onUpdate: ({ editor }) => {
      setFormData({ ...formData, content: editor.getHTML() });
    }
  });

  // Update form data when section changes
  useEffect(() => {
    if (section) {
      console.log('Section content:', section.content);
      const newFormData = {
        name: section.name || '',
        description: section.description || '',
        category_id: section.category_id || null,
        content: section.content || '',
        tags: section.tags || [],
        changes_summary: ''
      };
      setFormData(newFormData);
      
      // Update editor content
      if (editor && section.content) {
        console.log('Setting editor content:', section.content);
        editor.commands.setContent(section.content);
      }
    }
  }, [section, editor]);

  // Load available variables (with fallback)
  useEffect(() => {
    getDocumentVariables().then(vars => {
      setAvailableVariables(vars.map(v => v.path));
    }).catch(error => {
      console.error('Failed to load variables:', error);
      // Use fallback variables for now
      setAvailableVariables([
        'client.name',
        'client.age', 
        'client.spouse_name',
        'client.spouse_age',
        'client.retirement_goal',
        'client.current_balance',
        'client.risk_profile',
        'client.occupation',
        'assessment_date',
        'retirement_date'
      ]);
    });
  }, []);

  // Extract variables from content
  const extractVariables = (content: string): string[] => {
    const pattern = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_\.\[\]]*)\s*\}\}/g;
    const matches = content.match(pattern) || [];
    return [...new Set(matches.map(m => m.replace(/\{\{\s*|\s*\}\}/g, '')))];
  };

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (section && section.id) {
        // Build update data, excluding undefined values
        const updateData: any = {
          name: data.name,
          content: data.content,
          changes_summary: data.changes_summary || 'Updated section content'
        };
        
        // Only include fields that have values
        if (data.description) updateData.description = data.description;
        if (data.category_id) updateData.category_id = data.category_id;
        if (data.tags && data.tags.length > 0) {
          // Ensure tags are strings and filter out any empty values
          updateData.tags = data.tags.filter(tag => tag && typeof tag === 'string');
        }
        
        console.log('Updating section with data:', updateData);
        return updateSection(section.id, updateData);
      } else {
        // Build create data, excluding undefined values
        const createData: any = {
          name: data.name,
          content: data.content
        };
        
        // Only include fields that have values
        if (data.description) createData.description = data.description;
        if (data.category_id) createData.category_id = data.category_id;
        if (data.tags.length > 0) createData.tags = data.tags;
        
        console.log('Creating section with data:', createData);
        return createSection(createData);
      }
    },
    onSuccess: () => {
      showToast(section ? 'Section updated successfully' : 'Section created successfully', 'success');
      onSave();
    },
    onError: (error: any) => {
      console.error('Failed to save section:', error);
      console.error('Error response:', error.response?.data);
      const errorMessage = error.response?.data?.detail || error.message || 'Failed to save section';
      showToast(typeof errorMessage === 'string' ? errorMessage : 'Failed to save section', 'error');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      showToast('Section name is required', 'error');
      return;
    }
    
    if (!formData.content.trim()) {
      showToast('Section content is required', 'error');
      return;
    }
    
    // Prepare data with auto-generated changes summary if needed
    const dataToSave = {
      ...formData,
      changes_summary: formData.changes_summary || 'Updated section content'
    };
    
    saveMutation.mutate(dataToSave);
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData({
        ...formData,
        tags: [...formData.tags, tagInput.trim()]
      });
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter(t => t !== tag)
    });
  };

  const insertVariable = (variable: string) => {
    if (editor) {
      editor.chain().focus().insertContent(`{{ ${variable} }}`).run();
    }
  };

  const usedVariables = extractVariables(formData.content);

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">
            {section ? 'Edit Section' : 'Create New Section'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Section Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., Executive Summary"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category
                </label>
                <select
                  value={formData.category_id || ''}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    category_id: e.target.value ? Number(e.target.value) : null 
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">Select a category</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.icon} {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Brief description of this section..."
              />
            </div>

            {/* Tags */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tags
              </label>
              <div className="flex items-center space-x-2 mb-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Add a tag..."
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {formData.tags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-gray-100 text-gray-700"
                  >
                    <Tag className="h-3 w-3 mr-1" />
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="ml-2 text-gray-500 hover:text-gray-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Content Editor */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Content *
                </label>
                <button
                  type="button"
                  onClick={() => setShowVariables(!showVariables)}
                  className="text-sm text-indigo-600 hover:text-indigo-700 flex items-center"
                >
                  <Variable className="h-4 w-4 mr-1" />
                  {showVariables ? 'Hide' : 'Show'} Variables
                </button>
              </div>
              
              {showVariables && (
                <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Available Variables</h4>
                  <div className="flex flex-wrap gap-2">
                    {availableVariables.map(variable => (
                      <button
                        key={variable}
                        type="button"
                        onClick={() => insertVariable(variable)}
                        className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
                      >
                        {`{{ ${variable} }}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="border border-gray-300 rounded-lg">
                <div className="flex items-center border-b border-gray-200 p-2 space-x-2">
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleBold().run()}
                    className={`p-2 rounded ${editor?.isActive('bold') ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
                  >
                    <strong>B</strong>
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleItalic().run()}
                    className={`p-2 rounded ${editor?.isActive('italic') ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
                  >
                    <em>I</em>
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleHighlight().run()}
                    className={`p-2 rounded ${editor?.isActive('highlight') ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
                  >
                    H
                  </button>
                  <div className="w-px h-6 bg-gray-300" />
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleBulletList().run()}
                    className={`p-2 rounded ${editor?.isActive('bulletList') ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
                  >
                    • List
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                    className={`p-2 rounded ${editor?.isActive('orderedList') ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
                  >
                    1. List
                  </button>
                </div>
                <EditorContent 
                  editor={editor} 
                  className="p-4 min-h-[400px] max-h-[600px] overflow-y-auto prose prose-sm max-w-none"
                />
              </div>

              {usedVariables.length > 0 && (
                <div className="mt-2 p-3 bg-blue-50 rounded-lg">
                  <div className="flex items-start">
                    <AlertCircle className="h-5 w-5 text-blue-600 mr-2 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-blue-800 font-medium">Variables Used</p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {usedVariables.map(v => (
                          <span key={v} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                            {`{{ ${v} }}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Change Summary (for updates) */}
            {section && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Summary of Changes *
                </label>
                <textarea
                  value={formData.changes_summary}
                  onChange={(e) => setFormData({ ...formData, changes_summary: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Describe what changed in this version..."
                />
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saveMutation.isPending}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
          >
            <Save className="h-5 w-5 mr-2" />
            {saveMutation.isPending ? 'Saving...' : (section ? 'Update Section' : 'Create Section')}
          </button>
        </div>
      </div>
    </div>
  );
}