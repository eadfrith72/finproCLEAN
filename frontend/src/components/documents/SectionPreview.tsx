import React from 'react';
import { X, Tag, Variable, Clock, User, Hash } from 'lucide-react';
import { format } from 'date-fns';
import type { DocumentSection } from '../../api/documentSections';

interface SectionPreviewProps {
  section: DocumentSection;
  onClose: () => void;
}

export default function SectionPreview({ section, onClose }: SectionPreviewProps) {
  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{section.name}</h2>
            {section.description && (
              <p className="text-sm text-gray-600 mt-1">{section.description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Metadata */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="flex items-center text-gray-600 mb-1">
                <Tag className="h-4 w-4 mr-1" />
                <span className="text-xs font-medium">Category</span>
              </div>
              <p className="text-sm">{section.category_name || 'Uncategorized'}</p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="flex items-center text-gray-600 mb-1">
                <Hash className="h-4 w-4 mr-1" />
                <span className="text-xs font-medium">Version</span>
              </div>
              <p className="text-sm">v{section.version}</p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="flex items-center text-gray-600 mb-1">
                <User className="h-4 w-4 mr-1" />
                <span className="text-xs font-medium">Usage</span>
              </div>
              <p className="text-sm">{section.usage_count} templates</p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="flex items-center text-gray-600 mb-1">
                <Clock className="h-4 w-4 mr-1" />
                <span className="text-xs font-medium">Updated</span>
              </div>
              <p className="text-sm">{format(new Date(section.updated_at), 'MMM d, yyyy')}</p>
            </div>
          </div>

          {/* Tags */}
          {section.tags.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {section.tags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-gray-100 text-gray-700"
                  >
                    <Tag className="h-3 w-3 mr-1" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Variables */}
          {section.variables_used.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-700 mb-2 flex items-center">
                <Variable className="h-4 w-4 mr-1" />
                Variables Used ({section.variables_used.length})
              </h3>
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex flex-wrap gap-2">
                  {section.variables_used.map(variable => (
                    <code
                      key={variable}
                      className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-sm font-mono"
                    >
                      {`{{ ${variable} }}`}
                    </code>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Content Preview */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">Content</h3>
            <div className="bg-gray-50 rounded-lg p-6">
              <div 
                className="prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: section.content }}
              />
            </div>
          </div>

          {/* Status Indicators */}
          <div className="mt-6 flex items-center space-x-4 text-sm">
            {section.is_locked && (
              <span className="inline-flex items-center text-amber-600">
                <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                </svg>
                Locked Section
              </span>
            )}
            {section.is_required && (
              <span className="inline-flex items-center text-red-600">
                <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Required Section
              </span>
            )}
            {!section.is_active && (
              <span className="inline-flex items-center text-gray-500">
                <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                Inactive
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}