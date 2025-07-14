import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { 
  DocumentTextIcon,
  PlusIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  CloudArrowDownIcon,
  EyeIcon,
  PencilSquareIcon,
  UserIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { 
  getDocuments, 
  type Document, 
  DocumentStatus,
  getDocumentStatusColor,
  getDocumentStatusLabel,
  downloadDocument
} from '../../api/documents';
import { getClients, type Client } from '../../api/clients';
import { useAuth } from '../../contexts/AuthContext';

interface DocumentFilters {
  status?: DocumentStatus;
  client_id?: number;
  search?: string;
}

export default function DocumentList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [filters, setFilters] = useState<DocumentFilters>({});
  const [showFilters, setShowFilters] = useState(false);

  // Fetch documents
  const { data: documents = [], isLoading, error, refetch } = useQuery({
    queryKey: ['documents', filters],
    queryFn: () => getDocuments({
      status: filters.status,
      client_id: filters.client_id
    })
  });

  // Fetch clients for filter dropdown
  const { data: clients = [], error: clientsError } = useQuery({
    queryKey: ['clients'],
    queryFn: () => getClients()
  });

  // Filter documents by search term
  const filteredDocuments = documents.filter(doc => {
    if (!filters.search) return true;
    const searchTerm = filters.search.toLowerCase();
    return (
      doc.title.toLowerCase().includes(searchTerm) ||
      doc.client_name?.toLowerCase().includes(searchTerm) ||
      doc.document_type.toLowerCase().includes(searchTerm) ||
      doc.description?.toLowerCase().includes(searchTerm)
    );
  });

  const handleDownload = async (doc: Document) => {
    try {
      const blob = await downloadDocument(doc.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.title}.${doc.format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Failed to download document:', error);
    }
  };

  const clearFilters = () => {
    setFilters({});
  };

  // Debug information
  if (error) {
    return <div className="p-4 bg-red-100 text-red-700">Error loading documents: {error.message}</div>;
  }
  
  if (clientsError) {
    return <div className="p-4 bg-red-100 text-red-700">Error loading clients: {clientsError.message}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Debug Info */}
      <div className="p-2 bg-blue-100 text-blue-800 text-xs">
        Debug: Documents={documents?.length || 0}, Clients={clients?.length || 0}, Loading={isLoading ? 'Yes' : 'No'}
      </div>
      
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Documents</h2>
          <p className="mt-1 text-sm text-gray-600">
            Manage and generate client documents
          </p>
        </div>
        <div className="flex space-x-3">
          <Link
            to="/documents/templates"
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <DocumentTextIcon className="h-5 w-5 mr-2" />
            Templates
          </Link>
          <button
            onClick={() => navigate('/documents/generate')}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
          >
            <PlusIcon className="h-5 w-5 mr-2" />
            Generate Document
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search documents..."
                value={filters.search || ''}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <FunnelIcon className="h-5 w-5 mr-2" />
            Filters
          </button>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={filters.status || ''}
                  onChange={(e) => setFilters(prev => ({ 
                    ...prev, 
                    status: e.target.value as DocumentStatus || undefined 
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">All Statuses</option>
                  {Object.values(DocumentStatus).map(status => (
                    <option key={status} value={status}>
                      {getDocumentStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client
                </label>
                <select
                  value={filters.client_id || ''}
                  onChange={(e) => setFilters(prev => ({ 
                    ...prev, 
                    client_id: e.target.value ? parseInt(e.target.value) : undefined 
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">All Clients</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>
                      {client.first_name} {client.last_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={clearFilters}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {isLoading ? (
          <div className="text-center py-12">
            <div className="inline-flex items-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
              <span className="ml-2 text-gray-600">Loading documents...</span>
            </div>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="text-center py-12">
            <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No documents</h3>
            <p className="mt-1 text-sm text-gray-500">
              {Object.keys(filters).length > 0 
                ? 'No documents match your current filters.'
                : 'Get started by generating your first document.'
              }
            </p>
            {Object.keys(filters).length === 0 && (
              <div className="mt-6">
                <button
                  onClick={() => navigate('/documents/generate')}
                  className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                >
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Generate Document
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Document
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Client
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Modified
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredDocuments.map((document) => (
                  <tr key={document.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <DocumentTextIcon className="h-5 w-5 text-gray-400 mr-3" />
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {document.title}
                          </div>
                          {document.description && (
                            <div className="text-sm text-gray-500">
                              {document.description}
                            </div>
                          )}
                          <div className="text-xs text-gray-400 mt-1">
                            {document.document_type} • v{document.current_version}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <UserIcon className="h-4 w-4 text-gray-400 mr-2" />
                        <div className="text-sm text-gray-900">{document.client_name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        getDocumentStatusColor(document.status)
                      }`}>
                        {getDocumentStatusLabel(document.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex items-center">
                        <CalendarIcon className="h-4 w-4 mr-2" />
                        {format(new Date(document.updated_at), 'MMM d, yyyy')}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-3">
                        <Link
                          to={`/documents/${document.id}`}
                          className="text-indigo-600 hover:text-indigo-900"
                          title="View"
                        >
                          <EyeIcon className="h-5 w-5" />
                        </Link>
                        <Link
                          to={`/documents/${document.id}/edit`}
                          className="text-indigo-600 hover:text-indigo-900"
                          title="Edit"
                        >
                          <PencilSquareIcon className="h-5 w-5" />
                        </Link>
                        <button
                          onClick={() => handleDownload(document)}
                          className="text-gray-600 hover:text-gray-900"
                          title="Download"
                        >
                          <CloudArrowDownIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stats */}
      {filteredDocuments.length > 0 && (
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between text-sm text-gray-600">
            <div>
              Showing {filteredDocuments.length} of {documents.length} documents
            </div>
            <div className="flex space-x-4">
              {Object.values(DocumentStatus).map(status => {
                const count = documents.filter(doc => doc.status === status).length;
                if (count === 0) return null;
                return (
                  <div key={status} className="flex items-center space-x-1">
                    <div className={`w-2 h-2 rounded-full ${
                      getDocumentStatusColor(status).includes('bg-gray') ? 'bg-gray-400' :
                      getDocumentStatusColor(status).includes('bg-yellow') ? 'bg-yellow-400' :
                      getDocumentStatusColor(status).includes('bg-green') ? 'bg-green-400' :
                      getDocumentStatusColor(status).includes('bg-blue') ? 'bg-blue-400' :
                      getDocumentStatusColor(status).includes('bg-purple') ? 'bg-purple-400' :
                      'bg-gray-400'
                    }`} />
                    <span>{getDocumentStatusLabel(status)}: {count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}