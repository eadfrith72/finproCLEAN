import React, { useState } from 'react';
import { Upload, Download, AlertCircle, CheckCircle, Info } from 'lucide-react';
import { apiClient } from '../api/client';

interface ImportPreviewItem {
  row_number: number;
  original_data: any;
  mapped_data: any;
  validation_errors: string[];
  is_valid: boolean;
}

interface ImportPreviewResponse {
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  parsing_errors: number;
  preview_data: ImportPreviewItem[];
  errors: any[];
  asset_classes_available: Array<{ id: number; code: string; name: string }>;
}

interface ImportResponse {
  success: boolean;
  imported: number;
  updated: number;
  skipped: number;
  errors: number;
  details: {
    imported_investments: any[];
    updated_investments: any[];
    skipped_rows: any[];
    error_rows: any[];
  };
}

const InvestmentImport: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [importResult, setImportResult] = useState<ImportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'upload' | 'preview' | 'results'>('upload');
  const [skipInvalid, setSkipInvalid] = useState(true);
  const [updateExisting, setUpdateExisting] = useState(false);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreview(null);
      setImportResult(null);
      setActiveTab('upload');
    }
  };

  const handlePreview = async () => {
    if (!file) return;

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.post('/investments/approved-investments/import/preview', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setPreview(response.data);
      setActiveTab('preview');
    } catch (error: any) {
      console.error('Preview error:', error);
      alert('Error previewing import: ' + (error.response?.data?.detail || error.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!file) return;

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.post('/investments/approved-investments/import', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        params: {
          skip_invalid: skipInvalid,
          update_existing: updateExisting,
        },
      });

      setImportResult(response.data);
      setActiveTab('results');
    } catch (error: any) {
      console.error('Import error:', error);
      alert('Error importing investments: ' + (error.response?.data?.detail || error.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const downloadSampleCSV = () => {
    const sampleData = [
      ['Code', 'Name', 'Type', 'Tax Treatment', 'Currency', 'Asset Class code', 'Asset Class name', 'Sub-category', 'Website', 'Description', 'Fund size', 'Management fee', 'Other fees', 'Buy Spread', 'Sell Spread'],
      ['ACNZC', 'AMP Capital NZ Cash (W)', 'Wholesale', 'PIE', 'NZD', 'CASH', 'Cash and Cash Equivalents', 'Cash fund', 'http://example.com', 'A cash fund description', '4,480m', '0.63%', '0.10%', '0.00%', '0.00%']
    ];

    const csv = sampleData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'investment_import_sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
          Import Approved Investments
        </h1>
        <p className="text-gray-600">
          Upload a CSV file to import approved investments from your legacy system
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex space-x-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('upload')}
          className={`py-2 px-4 font-medium ${
            activeTab === 'upload'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Upload File
        </button>
        <button
          onClick={() => setActiveTab('preview')}
          disabled={!preview}
          className={`py-2 px-4 font-medium ${
            activeTab === 'preview' && preview
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          } ${!preview ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          Preview ({preview?.total_rows || 0} rows)
        </button>
        <button
          onClick={() => setActiveTab('results')}
          disabled={!importResult}
          className={`py-2 px-4 font-medium ${
            activeTab === 'results' && importResult
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          } ${!importResult ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          Results
        </button>
      </div>

      {/* Upload Tab */}
      {activeTab === 'upload' && (
        <div className="space-y-6">
          {/* File Upload */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Select CSV File</h3>
            
            <div className="space-y-4">
              <div className="flex items-center justify-center w-full">
                <label className="flex flex-col items-center justify-center w-full h-64 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 mb-4 text-gray-500" />
                    <p className="mb-2 text-sm text-gray-500">
                      <span className="font-semibold">Click to upload</span> or drag and drop
                    </p>
                    <p className="text-xs text-gray-500">CSV files only</p>
                    {file && (
                      <p className="mt-2 text-sm text-blue-600 font-medium">
                        Selected: {file.name}
                      </p>
                    )}
                  </div>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={downloadSampleCSV}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Sample CSV
                </button>
                <span className="text-sm text-gray-500">
                  Use this template to format your data correctly
                </span>
              </div>
            </div>
          </div>

          {/* Import Options */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Import Options</h3>
            
            <div className="space-y-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={skipInvalid}
                  onChange={(e) => setSkipInvalid(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-3 text-sm text-gray-700">
                  Skip invalid rows (import only valid investments)
                </span>
              </label>
              
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={updateExisting}
                  onChange={(e) => setUpdateExisting(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-3 text-sm text-gray-700">
                  Update existing investments with same product code
                </span>
              </label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-center space-x-4">
            <button
              onClick={handlePreview}
              disabled={!file || loading}
              className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Processing...' : 'Preview Import'}
            </button>
          </div>
        </div>
      )}

      {/* Preview Tab */}
      {activeTab === 'preview' && preview && (
        <div className="space-y-6">
          {/* Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-blue-600">{preview.total_rows}</div>
              <div className="text-sm text-blue-600">Total Rows</div>
            </div>
            <div className="bg-green-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-green-600">{preview.valid_rows}</div>
              <div className="text-sm text-green-600">Valid Rows</div>
            </div>
            <div className="bg-yellow-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-yellow-600">{preview.invalid_rows}</div>
              <div className="text-sm text-yellow-600">Invalid Rows</div>
            </div>
            <div className="bg-red-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-red-600">{preview.parsing_errors}</div>
              <div className="text-sm text-red-600">Parsing Errors</div>
            </div>
          </div>

          {/* Asset Classes Info */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Available Asset Classes</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {preview.asset_classes_available.map((ac) => (
                <div key={ac.id} className="flex items-center space-x-2">
                  <code className="px-2 py-1 bg-gray-100 rounded text-sm font-mono">{ac.code}</code>
                  <span className="text-sm text-gray-600">{ac.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Preview Data */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold">Preview Data (First 10 rows)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Row
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Product Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Provider
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Asset Class
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Errors
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {preview.preview_data.slice(0, 10).map((item) => (
                    <tr key={item.row_number}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.row_number}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {item.is_valid ? (
                          <div className="flex items-center text-green-600">
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Valid
                          </div>
                        ) : (
                          <div className="flex items-center text-red-600">
                            <AlertCircle className="w-4 h-4 mr-1" />
                            Invalid
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.mapped_data.product_name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.mapped_data.provider || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.mapped_data.asset_class_id ? 'Mapped' : 'Not mapped'}
                      </td>
                      <td className="px-6 py-4 text-sm text-red-600">
                        {item.validation_errors.length > 0 ? (
                          <div className="space-y-1">
                            {item.validation_errors.map((error, idx) => (
                              <div key={idx} className="text-xs">{error}</div>
                            ))}
                          </div>
                        ) : (
                          'None'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-center space-x-4">
            <button
              onClick={() => setActiveTab('upload')}
              className="inline-flex items-center px-6 py-3 border border-gray-300 text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
            >
              Back to Upload
            </button>
            <button
              onClick={handleImport}
              disabled={loading || (preview.valid_rows === 0 && !skipInvalid)}
              className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Importing...' : 'Import Investments'}
            </button>
          </div>
        </div>
      )}

      {/* Results Tab */}
      {activeTab === 'results' && importResult && (
        <div className="space-y-6">
          {/* Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-green-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-green-600">{importResult.imported}</div>
              <div className="text-sm text-green-600">Imported</div>
            </div>
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-blue-600">{importResult.updated}</div>
              <div className="text-sm text-blue-600">Updated</div>
            </div>
            <div className="bg-yellow-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-yellow-600">{importResult.skipped}</div>
              <div className="text-sm text-yellow-600">Skipped</div>
            </div>
            <div className="bg-red-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-red-600">{importResult.errors}</div>
              <div className="text-sm text-red-600">Errors</div>
            </div>
          </div>

          {/* Success Message */}
          {importResult.success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center">
                <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                <h3 className="text-lg font-semibold text-green-800">Import Completed Successfully!</h3>
              </div>
              <p className="mt-2 text-sm text-green-700">
                {importResult.imported} investments imported, {importResult.updated} updated, {importResult.skipped} skipped
              </p>
            </div>
          )}

          {/* Details */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Import Details</h3>
            
            {/* Imported */}
            {importResult.details.imported_investments.length > 0 && (
              <div className="mb-6">
                <h4 className="font-medium text-green-600 mb-2">Imported Investments</h4>
                <div className="space-y-2">
                  {importResult.details.imported_investments.map((inv, idx) => (
                    <div key={idx} className="text-sm text-gray-600">
                      Row {inv.row_number}: {inv.product_name} ({inv.product_code})
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Skipped */}
            {importResult.details.skipped_rows.length > 0 && (
              <div className="mb-6">
                <h4 className="font-medium text-yellow-600 mb-2">Skipped Rows</h4>
                <div className="space-y-2">
                  {importResult.details.skipped_rows.map((row, idx) => (
                    <div key={idx} className="text-sm">
                      <span className="text-gray-600">Row {row.row_number}: {row.product_name}</span>
                      <div className="text-red-600 text-xs ml-4">
                        {row.errors.join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-center space-x-4">
            <button
              onClick={() => {
                setFile(null);
                setPreview(null);
                setImportResult(null);
                setActiveTab('upload');
              }}
              className="inline-flex items-center px-6 py-3 border border-gray-300 text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
            >
              Import Another File
            </button>
            <button
              onClick={() => window.location.href = '/approved-investments'}
              className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
            >
              View Approved Investments
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default InvestmentImport;