import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { getDocuments, type Document, DocumentStatus, getDocumentStatusLabel } from '../../api/documents';

export default function DocumentListModern() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | 'all'>('all');

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getDocuments();
      setDocuments(data || []);
    } catch (err) {
      setError('Failed to load documents');
      console.error('Error loading documents:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doc.client_name && doc.client_name.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || doc.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusStyle = (status: string) => {
    switch (status.toLowerCase()) {
      case 'draft': return 'bg-gray-100 text-gray-700 border-gray-200';
      case 'under_review': return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      case 'approved': return 'bg-green-50 text-green-700 border-green-200';
      case 'sent_to_client': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'signed': return 'bg-purple-50 text-purple-700 border-purple-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">📄 Documents</h1>
          <p className="mt-2 text-gray-600">Create, manage, and organize your client documents</p>
        </div>
        <div className="flex justify-center items-center py-24">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading documents...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">📄 Documents</h1>
        <p className="mt-2 text-gray-600">Create, manage, and organize your client documents</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Documents</p>
              <p className="text-2xl font-bold text-gray-900">{documents.length}</p>
            </div>
            <div className="text-3xl">📑</div>
          </div>
        </div>
        
        <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-600">Drafts</p>
              <p className="text-2xl font-bold text-blue-700">
                {documents.filter(d => d.status === DocumentStatus.DRAFT).length}
              </p>
            </div>
            <div className="text-3xl">✏️</div>
          </div>
        </div>
        
        <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-green-600">Approved</p>
              <p className="text-2xl font-bold text-green-700">
                {documents.filter(d => d.status === DocumentStatus.APPROVED).length}
              </p>
            </div>
            <div className="text-3xl">✅</div>
          </div>
        </div>
        
        <div className="bg-purple-50 rounded-xl shadow-sm border border-purple-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-purple-600">Signed</p>
              <p className="text-2xl font-bold text-purple-700">
                {documents.filter(d => d.status === DocumentStatus.SIGNED).length}
              </p>
            </div>
            <div className="text-3xl">✍️</div>
          </div>
        </div>
      </div>

      {/* Actions Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="🔍 Search documents..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as DocumentStatus | 'all')}
            className="px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Status</option>
            {Object.values(DocumentStatus).map(status => (
              <option key={status} value={status}>
                {getDocumentStatusLabel(status)}
              </option>
            ))}
          </select>

          <button
            onClick={() => navigate('/documents/templates')}
            className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium transition-colors"
          >
            📋 Templates
          </button>

          <button
            onClick={() => navigate('/documents/generate')}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors"
          >
            ➕ New Document
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
          <div className="flex items-center">
            <span className="text-2xl mr-3">⚠️</span>
            <div className="flex-1">
              <p className="text-red-800 font-medium">{error}</p>
              <button onClick={loadDocuments} className="mt-2 text-red-600 underline text-sm">
                Try again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Documents Grid */}
      {filteredDocuments.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12">
          <div className="text-center">
            <div className="text-6xl mb-4">📄</div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              {searchTerm || statusFilter !== 'all' ? 'No documents found' : 'No documents yet'}
            </h3>
            <p className="text-gray-600 mb-8 max-w-md mx-auto">
              {searchTerm || statusFilter !== 'all' 
                ? 'Try adjusting your search or filter criteria' 
                : 'Get started by creating your first document. You can use templates or start from scratch.'}
            </p>
            <button
              onClick={() => navigate('/documents/generate')}
              className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors"
            >
              Create Your First Document
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredDocuments.map((document) => (
            <div 
              key={document.id} 
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate(`/documents/${document.id}`)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">{document.title}</h3>
                    <span className={`px-3 py-1 text-xs font-medium rounded-full border ${getStatusStyle(document.status)}`}>
                      {getDocumentStatusLabel(document.status)}
                    </span>
                  </div>
                  
                  {document.description && (
                    <p className="text-gray-600 text-sm mb-3">{document.description}</p>
                  )}
                  
                  <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                    {document.client_name && (
                      <div className="flex items-center">
                        <span className="mr-1">👤</span>
                        <span>{document.client_name}</span>
                      </div>
                    )}
                    
                    {document.template_name && (
                      <div className="flex items-center">
                        <span className="mr-1">📋</span>
                        <span>{document.template_name}</span>
                      </div>
                    )}
                    
                    <div className="flex items-center">
                      <span className="mr-1">📅</span>
                      <span>{format(new Date(document.created_at), 'dd MMM yyyy')}</span>
                    </div>
                    
                    {document.updated_at !== document.created_at && (
                      <div className="flex items-center">
                        <span className="mr-1">🔄</span>
                        <span>Updated {format(new Date(document.updated_at), 'dd MMM yyyy')}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center space-x-2 ml-4">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/documents/${document.id}/edit`);
                    }}
                    className="px-4 py-2 text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 font-medium transition-colors"
                  >
                    Edit
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      // TODO: Implement download
                    }}
                    className="px-4 py-2 text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                  >
                    Download
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}