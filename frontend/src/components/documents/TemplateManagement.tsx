import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  DocumentTextIcon, 
  PlusIcon, 
  PencilSquareIcon, 
  TrashIcon, 
  CloudArrowDownIcon,
  EyeIcon,
  FolderIcon,
  CheckCircleIcon,
  XCircleIcon,
  CubeIcon,
  CogIcon,
  BeakerIcon
} from '@heroicons/react/24/outline';
import { useDropzone } from 'react-dropzone';
import { format } from 'date-fns';
import { 
  getTemplateCategories, 
  getTemplates, 
  createTemplate, 
  updateTemplate, 
  deleteTemplate,
  downloadTemplate,
  type DocumentTemplate,
  type TemplateCategory,
  DocumentTemplateType,
  getTemplateTypeLabel
} from '../../api/documents';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import TemplateBuilder from './TemplateBuilder';
import { extractSections } from '../../api/documentSections';

interface TemplateFormData {
  name: string;
  description: string;
  template_type: DocumentTemplateType;
  category_id?: number;
  file?: File;
}

export default function TemplateManagement() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | null>(null);
  const [buildingTemplate, setBuildingTemplate] = useState<DocumentTemplate | null>(null);
  const [formData, setFormData] = useState<TemplateFormData>({
    name: '',
    description: '',
    template_type: DocumentTemplateType.CUSTOM,
    category_id: undefined
  });

  // Check permissions
  const canManageTemplates = user?.role === 'firm_admin' || user?.role === 'super_admin';

  // Fetch categories
  const { data: categories = [] } = useQuery({
    queryKey: ['template-categories'],
    queryFn: () => getTemplateCategories()
  });

  // Fetch templates
  const { data: templates = [], isLoading: templatesLoading } = useQuery({
    queryKey: ['templates', selectedCategory],
    queryFn: () => getTemplates({ 
      category_id: selectedCategory || undefined,
      include_system: true 
    })
  });

  // Create template mutation
  const createMutation = useMutation({
    mutationFn: createTemplate,
    onSuccess: async (newTemplate) => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      
      // Templates are now automatically normalized and made modular
      showToast('Template created successfully! Content has been normalized for editing.', 'success');
      
      setShowUploadModal(false);
      resetForm();
    }
  });

  // Update template mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => updateTemplate(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      setEditingTemplate(null);
      resetForm();
    }
  });

  // Delete template mutation
  const deleteMutation = useMutation({
    mutationFn: deleteTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
    }
  });

  // File upload dropzone
  const { getRootProps, getInputProps, acceptedFiles } = useDropzone({
    accept: {
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/pdf': ['.pdf'],
      'text/html': ['.html', '.htm']
    },
    maxFiles: 1,
    onDrop: (files) => {
      if (files.length > 0) {
        setFormData(prev => ({ ...prev, file: files[0] }));
      }
    }
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      template_type: DocumentTemplateType.CUSTOM,
      category_id: undefined
    });
    setEditingTemplate(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingTemplate) {
      await updateMutation.mutateAsync({
        id: editingTemplate.id,
        data: {
          name: formData.name,
          description: formData.description,
          category_id: formData.category_id,
          file: formData.file
        }
      });
    } else {
      await createMutation.mutateAsync(formData);
    }
  };

  const handleEdit = (template: DocumentTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description || '',
      template_type: template.template_type as DocumentTemplateType,
      category_id: template.category_id
    });
    setShowUploadModal(true);
  };

  const handleDelete = async (template: DocumentTemplate) => {
    if (window.confirm(`Are you sure you want to delete "${template.name}"?`)) {
      await deleteMutation.mutateAsync(template.id);
    }
  };

  const handleDownload = async (template: DocumentTemplate) => {
    try {
      const blob = await downloadTemplate(template.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${template.name}.${template.format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Failed to download template:', error);
    }
  };

  const handleExtractSections = async (template: DocumentTemplate) => {
    try {
      const result = await extractSections(template.id, {
        auto_categorize: true,
        create_sections: true
      });
      
      if (result.sections_created && result.sections_created > 0) {
        showToast(`Extracted ${result.sections_created} sections from template`, 'success');
        queryClient.invalidateQueries({ queryKey: ['documentSections'] });
      } else {
        showToast('No sections could be extracted from this template', 'info');
      }
    } catch (error) {
      console.error('Failed to extract sections:', error);
      showToast('Failed to extract sections from template', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: '600', margin: 0, color: '#1f2937' }}>Document Templates</h1>
          <p style={{ color: '#6b7280', marginTop: '8px', fontSize: '16px' }}>
            Manage document templates for your firm
          </p>
        </div>
        {canManageTemplates && (
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={() => window.location.href = '/documents/sections'}
              style={{
                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '10px',
                fontSize: '15px',
                fontWeight: '500',
                color: 'white',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 12px rgba(5, 150, 105, 0.3)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(5, 150, 105, 0.4)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(5, 150, 105, 0.3)';
              }}
            >
              <CogIcon className="h-5 w-5" />
              Section Library
            </button>
            <button
              onClick={() => setShowUploadModal(true)}
              style={{
                background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '10px',
                fontSize: '15px',
                fontWeight: '500',
                color: 'white',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(79, 70, 229, 0.4)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(79, 70, 229, 0.3)';
              }}
            >
              <PlusIcon className="h-5 w-5" />
              Upload Template
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '24px' }}>
        {/* Categories Sidebar */}
        <div style={{
          width: '280px',
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
          border: '1px solid #f1f5f9',
          height: 'fit-content'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>Categories</h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            <li style={{ marginBottom: '4px' }}>
              <button
                onClick={() => setSelectedCategory(null)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 16px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '500',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  backgroundColor: selectedCategory === null ? '#e0e7ff' : 'transparent',
                  color: selectedCategory === null ? '#4f46e5' : '#4b5563'
                }}
                onMouseEnter={(e) => {
                  if (selectedCategory !== null) {
                    e.currentTarget.style.backgroundColor = '#f3f4f6';
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedCategory !== null) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                All Templates
              </button>
            </li>
            {categories.map((category) => (
              <li key={category.id} style={{ marginBottom: '4px' }}>
                <button
                  onClick={() => setSelectedCategory(category.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '500',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    backgroundColor: selectedCategory === category.id ? '#e0e7ff' : 'transparent',
                    color: selectedCategory === category.id ? '#4f46e5' : '#4b5563'
                  }}
                  onMouseEnter={(e) => {
                    if (selectedCategory !== category.id) {
                      e.currentTarget.style.backgroundColor = '#f3f4f6';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedCategory !== category.id) {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>{category.name}</span>
                    {category.template_count !== undefined && (
                      <span style={{
                        fontSize: '12px',
                        color: '#9ca3af',
                        backgroundColor: '#f3f4f6',
                        padding: '2px 8px',
                        borderRadius: '12px'
                      }}>
                        {category.template_count}
                      </span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Templates Grid */}
        <div style={{ flex: 1 }}>
          {templatesLoading ? (
            <div style={{ textAlign: 'center', padding: '80px 0' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                <span style={{ marginLeft: '12px', color: '#6b7280', fontSize: '16px' }}>Loading templates...</span>
              </div>
            </div>
          ) : templates.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '80px 40px',
              backgroundColor: 'white',
              borderRadius: '16px',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
              border: '1px solid #f1f5f9'
            }}>
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto'
              }}>
                <DocumentTextIcon className="h-8 w-8 text-gray-500" />
              </div>
              <h3 style={{ marginTop: '16px', fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>No templates</h3>
              <p style={{ marginTop: '8px', fontSize: '15px', color: '#6b7280' }}>
                {selectedCategory ? 'No templates in this category.' : 'Get started by uploading a template.'}
              </p>
              {canManageTemplates && !selectedCategory && (
                <div style={{ marginTop: '32px' }}>
                  <button
                    onClick={() => setShowUploadModal(true)}
                    style={{
                      background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                      border: 'none',
                      padding: '12px 24px',
                      borderRadius: '10px',
                      fontSize: '15px',
                      fontWeight: '500',
                      color: 'white',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 6px 20px rgba(79, 70, 229, 0.4)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(79, 70, 229, 0.3)';
                    }}
                  >
                    <PlusIcon className="h-5 w-5" />
                    Upload Template
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: '24px'
            }}>
              {templates.map((template) => (
                <div
                  key={template.id}
                  style={{
                    backgroundColor: 'white',
                    borderRadius: '16px',
                    padding: '28px',
                    boxShadow: '0 4px 24px rgba(0, 0, 0, 0.06)',
                    border: '1px solid #f1f5f9',
                    transition: 'all 0.3s ease',
                    position: 'relative'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.12)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 24px rgba(0, 0, 0, 0.06)';
                  }}
                >
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                      <div style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: '16px'
                      }}>
                        <DocumentTextIcon className="h-6 w-6 text-white" />
                      </div>
                      <div style={{ flex: 1 }}>
                        <h4 style={{
                          fontSize: '18px',
                          fontWeight: '600',
                          color: '#1f2937',
                          margin: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}>
                          {template.name}
                        </h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                          <span style={{
                            fontSize: '13px',
                            color: '#6b7280',
                            backgroundColor: '#f3f4f6',
                            padding: '3px 10px',
                            borderRadius: '12px',
                            fontWeight: '500'
                          }}>
                            {getTemplateTypeLabel(template.template_type as DocumentTemplateType)}
                          </span>
                          <span style={{ fontSize: '12px', color: '#9ca3af' }}>v{template.version}</span>
                        </div>
                      </div>
                    </div>
                    {template.description && (
                      <p style={{
                        fontSize: '14px',
                        color: '#6b7280',
                        lineHeight: '1.5',
                        marginBottom: '12px',
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical'
                      }}>
                        {template.description}
                      </p>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {template.is_system_template && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '4px 12px',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: '600',
                          backgroundColor: '#e5e7eb',
                          color: '#374151'
                        }}>
                          System
                        </span>
                      )}
                      {template.is_firm_default && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '4px 12px',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: '600',
                          backgroundColor: '#dcfce7',
                          color: '#166534'
                        }}>
                          Default
                        </span>
                      )}
                      {template.is_modular && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '4px 12px',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: '600',
                          backgroundColor: '#e0e7ff',
                          color: '#4338ca'
                        }}>
                          Modular
                        </span>
                      )}
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        marginLeft: 'auto',
                        color: template.is_active ? '#10b981' : '#9ca3af'
                      }}>
                        {template.is_active ? (
                          <CheckCircleIcon className="h-5 w-5" />
                        ) : (
                          <XCircleIcon className="h-5 w-5" />
                        )}
                      </span>
                    </div>
                  </div>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '8px',
                    paddingTop: '16px',
                    borderTop: '1px solid #f3f4f6'
                  }}>
                    <button
                      onClick={() => handleDownload(template)}
                      style={{
                        padding: '8px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: 'transparent',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        color: '#6b7280'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#f3f4f6';
                        e.currentTarget.style.color = '#4b5563';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'transparent';
                        e.currentTarget.style.color = '#6b7280';
                      }}
                      title="Download"
                    >
                      <CloudArrowDownIcon className="h-5 w-5" />
                    </button>
                    {canManageTemplates && (
                      <>
                        <button
                          onClick={() => setBuildingTemplate(template)}
                          style={{
                            padding: '8px',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: 'transparent',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            color: '#10b981'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#d1fae5';
                            e.currentTarget.style.color = '#059669';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = '#10b981';
                          }}
                          title="Edit Template Sections"
                        >
                          <CubeIcon className="h-5 w-5" />
                        </button>
                      </>
                    )}
                    {canManageTemplates && !template.is_system_template && (
                      <>
                        <button
                          onClick={() => handleEdit(template)}
                          style={{
                            padding: '8px',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: 'transparent',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            color: '#4f46e5'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#e0e7ff';
                            e.currentTarget.style.color = '#3730a3';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = '#4f46e5';
                          }}
                          title="Edit"
                        >
                          <PencilSquareIcon className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => handleDelete(template)}
                          style={{
                            padding: '8px',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: 'transparent',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            color: '#ef4444'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#fee2e2';
                            e.currentTarget.style.color = '#dc2626';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = '#ef4444';
                          }}
                          title="Delete"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upload/Edit Modal */}
      {showUploadModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div 
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              backdropFilter: 'blur(4px)'
            }}
            onClick={() => setShowUploadModal(false)} 
          />
          <div style={{
            position: 'relative',
            backgroundColor: 'white',
            borderRadius: '16px',
            maxWidth: '600px',
            width: '100%',
            padding: '32px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <h3 style={{
              fontSize: '24px',
              fontWeight: '600',
              color: '#1f2937',
              marginBottom: '24px'
            }}>
              {editingTemplate ? 'Edit Template' : 'Upload Template'}
            </h3>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                <div style={{ marginBottom: '24px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: '#374151',
                    marginBottom: '8px'
                  }}>
                    Template Name <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '16px',
                      transition: 'all 0.2s ease',
                      outline: 'none'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#4f46e5'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                    required
                  />
                </div>

                <div style={{ marginBottom: '24px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: '#374151',
                    marginBottom: '8px'
                  }}>
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    rows={3}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '16px',
                      transition: 'all 0.2s ease',
                      outline: 'none',
                      resize: 'vertical'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#4f46e5'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                  />
                </div>

                <div style={{ marginBottom: '24px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: '#374151',
                    marginBottom: '8px'
                  }}>
                    Template Type <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <select
                    value={formData.template_type}
                    onChange={(e) => setFormData(prev => ({ ...prev, template_type: e.target.value as DocumentTemplateType }))}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '16px',
                      transition: 'all 0.2s ease',
                      outline: 'none',
                      backgroundColor: 'white',
                      cursor: 'pointer'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#4f46e5'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                    required
                  >
                    {Object.values(DocumentTemplateType).map(type => (
                      <option key={type} value={type}>
                        {getTemplateTypeLabel(type)}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: '24px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: '#374151',
                    marginBottom: '8px'
                  }}>
                    Category
                  </label>
                  <select
                    value={formData.category_id || ''}
                    onChange={(e) => setFormData(prev => ({ 
                      ...prev, 
                      category_id: e.target.value ? parseInt(e.target.value) : undefined 
                    }))}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '16px',
                      transition: 'all 0.2s ease',
                      outline: 'none',
                      backgroundColor: 'white',
                      cursor: 'pointer'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#4f46e5'}
                    onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                  >
                    <option value="">Select a category</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: '24px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '14px',
                    fontWeight: '500',
                    color: '#374151',
                    marginBottom: '8px'
                  }}>
                    Template File
                  </label>
                  <div 
                    {...getRootProps()} 
                    style={{
                      border: '2px dashed #d1d5db',
                      borderRadius: '12px',
                      padding: '32px',
                      textAlign: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      backgroundColor: '#f9fafb'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = '#4f46e5';
                      e.currentTarget.style.backgroundColor = '#f5f3ff';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = '#d1d5db';
                      e.currentTarget.style.backgroundColor = '#f9fafb';
                    }}
                  >
                    <input {...getInputProps()} />
                    {formData.file ? (
                      <div>
                        <div style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '12px',
                          background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          margin: '0 auto 12px'
                        }}>
                          <DocumentTextIcon className="h-6 w-6 text-white" />
                        </div>
                        <p style={{ fontSize: '16px', color: '#1f2937', fontWeight: '500' }}>{formData.file.name}</p>
                        <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>Click or drag to replace</p>
                      </div>
                    ) : (
                      <div>
                        <div style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '12px',
                          backgroundColor: '#e5e7eb',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          margin: '0 auto 12px'
                        }}>
                          <CloudArrowDownIcon className="h-6 w-6 text-gray-600" />
                        </div>
                        <p style={{ fontSize: '16px', color: '#1f2937', fontWeight: '500' }}>Drag and drop a file here, or click to select</p>
                        <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>Supported: DOCX, PDF, HTML</p>
                      </div>
                    )}
                  </div>
                </div>

                {!editingTemplate && (
                  <div style={{
                    marginBottom: '24px',
                    padding: '16px',
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #bae6fd',
                    borderRadius: '8px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <svg className="h-5 w-5 text-blue-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                      <p style={{ fontSize: '14px', color: '#0369a1', margin: 0 }}>
                        All templates are automatically normalized into editable sections
                      </p>
                    </div>
                    <p style={{
                      marginTop: '8px',
                      marginLeft: '28px',
                      fontSize: '13px',
                      color: '#0c4a6e'
                    }}>
                      PDFs, Word documents, and HTML files are all converted to our modular format for easy editing
                    </p>
                  </div>
                )}

                <div style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '12px',
                  paddingTop: '24px',
                  borderTop: '1px solid #e5e7eb',
                  marginTop: '32px'
                }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUploadModal(false);
                      resetForm();
                    }}
                    style={{
                      padding: '12px 24px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '15px',
                      fontWeight: '500',
                      color: '#374151',
                      backgroundColor: 'white',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#f3f4f6';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'white';
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    style={{
                      padding: '12px 24px',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '15px',
                      fontWeight: '500',
                      color: 'white',
                      background: createMutation.isPending || updateMutation.isPending 
                        ? '#9ca3af' 
                        : 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                      cursor: createMutation.isPending || updateMutation.isPending ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)'
                    }}
                    onMouseEnter={(e) => {
                      if (!createMutation.isPending && !updateMutation.isPending) {
                        e.currentTarget.style.transform = 'translateY(-2px)';
                        e.currentTarget.style.boxShadow = '0 6px 20px rgba(79, 70, 229, 0.4)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(79, 70, 229, 0.3)';
                    }}
                  >
                    {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Template'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* Template Builder Modal */}
      {buildingTemplate && (
        <TemplateBuilder
          template={buildingTemplate}
          onClose={() => setBuildingTemplate(null)}
          onSave={() => {
            setBuildingTemplate(null);
            queryClient.invalidateQueries({ queryKey: ['templates'] });
          }}
        />
      )}
      </div>
  );
}