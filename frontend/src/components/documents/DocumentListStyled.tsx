import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDocuments, type Document, DocumentStatus, getDocumentStatusLabel } from '../../api/documents';
import KiwiSaverSOAWizard from './KiwiSaverSOAWizard';

export default function DocumentListStyled() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | 'all'>('all');
  const [showKiwiSaverWizard, setShowKiwiSaverWizard] = useState(false);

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
      case 'draft': return { background: '#f3f4f6', color: '#374151', border: '1px solid #e5e7eb' };
      case 'under_review': return { background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' };
      case 'approved': return { background: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0' };
      case 'sent_to_client': return { background: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' };
      case 'signed': return { background: '#e9d5ff', color: '#6b21a8', border: '1px solid #d8b4fe' };
      default: return { background: '#f3f4f6', color: '#374151', border: '1px solid #e5e7eb' };
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '32px' }}>
        <div style={{ marginBottom: '32px' }}>
          <h1 style={{ fontSize: '36px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
            Documents
          </h1>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>
            Create, manage, and organize your client documents
          </p>
        </div>
        <div style={{ textAlign: 'center', padding: '80px' }}>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>Loading documents...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '32px' }}>
      {/* Header */}
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '36px', fontWeight: '700', color: '#1f2937', marginBottom: '8px' }}>
          Documents
        </h1>
        <p style={{ fontSize: '18px', color: '#6b7280' }}>
          Create, manage, and organize your client documents
        </p>
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        <div style={{
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>Total Documents</p>
              <p style={{ fontSize: '32px', fontWeight: '700', color: '#1f2937' }}>{documents.length}</p>
            </div>
            <span style={{ fontSize: '36px' }}>📑</span>
          </div>
        </div>

        <div style={{
          background: '#eff6ff',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          border: '1px solid #bfdbfe'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ color: '#1e40af', fontSize: '14px', marginBottom: '4px' }}>Drafts</p>
              <p style={{ fontSize: '32px', fontWeight: '700', color: '#1e40af' }}>
                {documents.filter(d => d.status === DocumentStatus.DRAFT).length}
              </p>
            </div>
            <span style={{ fontSize: '36px' }}>✏️</span>
          </div>
        </div>

        <div style={{
          background: '#d1fae5',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          border: '1px solid #a7f3d0'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ color: '#065f46', fontSize: '14px', marginBottom: '4px' }}>Approved</p>
              <p style={{ fontSize: '32px', fontWeight: '700', color: '#065f46' }}>
                {documents.filter(d => d.status === DocumentStatus.APPROVED).length}
              </p>
            </div>
            <span style={{ fontSize: '36px' }}>✅</span>
          </div>
        </div>

        <div style={{
          background: '#e9d5ff',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          border: '1px solid #d8b4fe'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ color: '#6b21a8', fontSize: '14px', marginBottom: '4px' }}>Signed</p>
              <p style={{ fontSize: '32px', fontWeight: '700', color: '#6b21a8' }}>
                {documents.filter(d => d.status === DocumentStatus.SIGNED).length}
              </p>
            </div>
            <span style={{ fontSize: '36px' }}>✍️</span>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div style={{
        background: 'white',
        borderRadius: '16px',
        padding: '20px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
        marginBottom: '24px',
        display: 'flex',
        gap: '16px',
        flexWrap: 'wrap'
      }}>
        <input
          type="text"
          placeholder="🔍 Search documents..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            flex: '1',
            minWidth: '200px',
            padding: '12px 16px',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            fontSize: '14px',
            outline: 'none'
          }}
        />
        
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as DocumentStatus | 'all')}
          style={{
            padding: '12px 16px',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            fontSize: '14px',
            background: 'white',
            cursor: 'pointer'
          }}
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
          style={{
            background: 'white',
            color: '#4b5563',
            border: '1px solid #e5e7eb',
            padding: '12px 24px',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'}
          onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
        >
          📋 Templates
        </button>

        <button
          onClick={() => setShowKiwiSaverWizard(true)}
          style={{
            background: '#10b981',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = '#059669'}
          onMouseLeave={(e) => e.currentTarget.style.background = '#10b981'}
        >
          🥝 KiwiSaver SOA
        </button>

        <button
          onClick={() => navigate('/documents/generate')}
          style={{
            background: '#4f46e5',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = '#3730a3'}
          onMouseLeave={(e) => e.currentTarget.style.background = '#4f46e5'}
        >
          ➕ New Document
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div style={{
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          padding: '16px',
          marginBottom: '24px',
          display: 'flex',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '20px', marginRight: '12px' }}>⚠️</span>
          <div style={{ flex: 1 }}>
            <p style={{ color: '#b91c1c', fontWeight: '500' }}>{error}</p>
            <button 
              onClick={loadDocuments} 
              style={{
                marginTop: '8px',
                color: '#b91c1c',
                textDecoration: 'underline',
                border: 'none',
                background: 'none',
                cursor: 'pointer'
              }}
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* Documents List */}
      {filteredDocuments.length === 0 ? (
        <div style={{
          background: 'white',
          borderRadius: '16px',
          padding: '80px 32px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          textAlign: 'center'
        }}>
          <span style={{ fontSize: '64px', display: 'block', marginBottom: '24px' }}>📄</span>
          <h3 style={{ fontSize: '24px', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
            {searchTerm || statusFilter !== 'all' ? 'No documents found' : 'No documents yet'}
          </h3>
          <p style={{ fontSize: '16px', color: '#6b7280', marginBottom: '32px', maxWidth: '500px', margin: '0 auto 32px' }}>
            {searchTerm || statusFilter !== 'all' 
              ? 'Try adjusting your search or filter criteria' 
              : 'Get started by creating your first document. You can use templates or start from scratch.'}
          </p>
          <button
            onClick={() => navigate('/documents/generate')}
            style={{
              background: '#4f46e5',
              color: 'white',
              border: 'none',
              padding: '14px 32px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: '500',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = '#3730a3'}
            onMouseLeave={(e) => e.currentTarget.style.background = '#4f46e5'}
          >
            Create Your First Document
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {filteredDocuments.map((document) => (
            <div 
              key={document.id}
              style={{
                background: 'white',
                borderRadius: '16px',
                padding: '24px',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                border: '1px solid transparent'
              }}
              onClick={() => navigate(`/documents/${document.id}`)}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 8px 30px rgba(0, 0, 0, 0.12)';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.08)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>{document.title}</h3>
                    <span style={{
                      padding: '4px 12px',
                      borderRadius: '9999px',
                      fontSize: '12px',
                      fontWeight: '500',
                      ...getStatusStyle(document.status)
                    }}>
                      {getDocumentStatusLabel(document.status)}
                    </span>
                  </div>
                  
                  {document.description && (
                    <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '12px' }}>{document.description}</p>
                  )}
                  
                  <div style={{ display: 'flex', gap: '20px', fontSize: '14px', color: '#6b7280' }}>
                    {document.client_name && (
                      <span>👤 {document.client_name}</span>
                    )}
                    {document.template_name && (
                      <span>📋 {document.template_name}</span>
                    )}
                    <span>📅 {new Date(document.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '8px', marginLeft: '16px' }}>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/documents/${document.id}/edit`);
                    }}
                    style={{
                      background: 'white',
                      color: '#4f46e5',
                      border: '1px solid #4f46e5',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '14px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#4f46e5';
                      e.currentTarget.style.color = 'white';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'white';
                      e.currentTarget.style.color = '#4f46e5';
                    }}
                  >
                    Edit
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      // TODO: Implement download
                    }}
                    style={{
                      background: 'white',
                      color: '#6b7280',
                      border: '1px solid #e5e7eb',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '14px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                  >
                    Download
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* KiwiSaver SOA Wizard */}
      {showKiwiSaverWizard && (
        <KiwiSaverSOAWizard onClose={() => setShowKiwiSaverWizard(false)} />
      )}
    </div>
  );
}