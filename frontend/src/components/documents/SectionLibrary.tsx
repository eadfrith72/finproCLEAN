import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Filter,
  Plus,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  Tag,
  FileText,
  ChevronRight,
  Eye,
  Copy
} from 'lucide-react';
import { 
  getSections,
  getSection, 
  getSectionCategories,
  deleteSection,
  categorizeSections
} from '../../api/documentSections';
import type {
  DocumentSection,
  SectionCategory
} from '../../api/documentSections';
import { useToast } from '../../contexts/ToastContext';
import SectionEditor from './SectionEditor';
import SectionPreview from './SectionPreview';

export default function SectionLibrary() {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showEditor, setShowEditor] = useState(false);
  const [editingSection, setEditingSection] = useState<DocumentSection | null>(null);
  const [previewSection, setPreviewSection] = useState<DocumentSection | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  
  const queryClient = useQueryClient();

  // Fetch categories
  const { data: categories = [] } = useQuery({
    queryKey: ['sectionCategories'],
    queryFn: () => getSectionCategories()
  });

  // Fetch sections
  const { data: sections = [], isLoading } = useQuery({
    queryKey: ['documentSections', searchQuery, selectedCategory, selectedTags],
    queryFn: () => getSections({
      search: searchQuery || undefined,
      category_id: selectedCategory || undefined,
      tags: selectedTags.length > 0 ? selectedTags : undefined
    })
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: deleteSection,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documentSections'] });
      showToast('Section deleted successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.response?.data?.detail || 'Failed to delete section', 'error');
    }
  });

  // Get all unique tags from sections
  const allTags = Array.from(new Set(sections.flatMap(s => s.tags))).sort();

  // Categorize sections for display
  const categorizedSections = categorizeSections(sections);

  const handleCreateSection = () => {
    setEditingSection(null);
    setShowEditor(true);
  };

  const handleEditSection = async (section: DocumentSection) => {
    try {
      // Fetch the full section with content
      const fullSection = await getSection(section.id);
      setEditingSection(fullSection);
      setShowEditor(true);
    } catch (error) {
      showToast('Failed to load section for editing', 'error');
    }
  };

  const handleDeleteSection = async (section: DocumentSection) => {
    if (section.is_locked) {
      showToast('Cannot delete locked sections', 'error');
      return;
    }

    if (window.confirm(`Are you sure you want to delete "${section.name}"?`)) {
      await deleteMutation.mutateAsync(section.id);
    }
  };

  const handleDuplicateSection = (section: DocumentSection) => {
    const duplicated = {
      ...section,
      id: 0,
      name: `${section.name} (Copy)`,
      usage_count: 0
    };
    setEditingSection(duplicated);
    setShowEditor(true);
  };

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Section Library</h2>
          <p className="text-gray-600 mt-1">
            Manage reusable document sections for modular templates
          </p>
        </div>
        <button
          onClick={handleCreateSection}
          className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus className="h-5 w-5 mr-2" />
          New Section
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-6 space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search sections..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap gap-4">
          {/* Category Filter */}
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Category
            </label>
            <select
              value={selectedCategory || ''}
              onChange={(e) => setSelectedCategory(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.icon} {cat.name} ({cat.section_count})
                </option>
              ))}
            </select>
          </div>

          {/* Tag Filter */}
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tags
            </label>
            <div className="flex flex-wrap gap-2">
              {allTags.map(tag => (
                <button
                  key={tag}
                  onClick={() => {
                    if (selectedTags.includes(tag)) {
                      setSelectedTags(selectedTags.filter(t => t !== tag));
                    } else {
                      setSelectedTags([...selectedTags, tag]);
                    }
                  }}
                  className={`inline-flex items-center px-3 py-1 rounded-full text-sm ${
                    selectedTags.includes(tag)
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  } transition-colors`}
                >
                  <Tag className="h-3 w-3 mr-1" />
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sections List */}
      <div className="bg-white rounded-lg shadow-sm">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">
            Loading sections...
          </div>
        ) : sections.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">No sections found</p>
            <button
              onClick={handleCreateSection}
              className="mt-4 text-indigo-600 hover:text-indigo-700"
            >
              Create your first section
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {Array.from(categorizedSections.entries()).map(([category, categorySections]) => (
              <div key={category}>
                <button
                  onClick={() => toggleCategory(category)}
                  className="w-full px-6 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center">
                    <ChevronRight
                      className={`h-5 w-5 text-gray-400 mr-2 transition-transform ${
                        expandedCategories.has(category) ? 'rotate-90' : ''
                      }`}
                    />
                    <span className="font-medium text-gray-900">{category}</span>
                    <span className="ml-2 text-sm text-gray-500">
                      ({categorySections.length})
                    </span>
                  </div>
                </button>

                {expandedCategories.has(category) && (
                  <div className="divide-y divide-gray-100">
                    {categorySections.map(section => (
                      <div
                        key={section.id}
                        className="px-6 py-4 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center">
                              <h3 className="text-lg font-medium text-gray-900">
                                {section.name}
                              </h3>
                              {section.is_locked && (
                                <Lock className="h-4 w-4 text-gray-400 ml-2" />
                              )}
                              {section.usage_count > 0 && (
                                <span className="ml-2 text-sm text-gray-500">
                                  Used in {section.usage_count} template{section.usage_count !== 1 ? 's' : ''}
                                </span>
                              )}
                            </div>
                            {section.description && (
                              <p className="text-sm text-gray-600 mt-1">
                                {section.description}
                              </p>
                            )}
                            <div className="mt-2 flex items-center flex-wrap gap-2">
                              {section.tags.map(tag => (
                                <span
                                  key={tag}
                                  className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-700"
                                >
                                  <Tag className="h-3 w-3 mr-1" />
                                  {tag}
                                </span>
                              ))}
                              {section.variables_used.length > 0 && (
                                <span className="text-xs text-gray-500">
                                  {section.variables_used.length} variable{section.variables_used.length !== 1 ? 's' : ''}
                                </span>
                              )}
                              <span className="text-xs text-gray-500">
                                v{section.version}
                              </span>
                            </div>
                            <p className="mt-2 text-sm text-gray-600 line-clamp-2">
                              {section.content_preview}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2 ml-4">
                            <button
                              onClick={() => setPreviewSection(section)}
                              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                              title="Preview"
                            >
                              <Eye className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleDuplicateSection(section)}
                              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                              title="Duplicate"
                            >
                              <Copy className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleEditSection(section)}
                              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                              title="Edit"
                              disabled={section.is_locked}
                            >
                              <Edit2 className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSection(section)}
                              className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                              title="Delete"
                              disabled={section.is_locked || section.usage_count > 0}
                            >
                              <Trash2 className="h-5 w-5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section Editor Modal */}
      {showEditor && (
        <SectionEditor
          section={editingSection}
          categories={categories}
          onClose={() => {
            setShowEditor(false);
            setEditingSection(null);
          }}
          onSave={() => {
            setShowEditor(false);
            setEditingSection(null);
            queryClient.invalidateQueries({ queryKey: ['documentSections'] });
          }}
        />
      )}

      {/* Section Preview Modal */}
      {previewSection && (
        <SectionPreview
          section={previewSection}
          onClose={() => setPreviewSection(null)}
        />
      )}
    </div>
  );
}