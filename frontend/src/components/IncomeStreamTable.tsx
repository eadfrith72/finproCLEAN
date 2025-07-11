import { useState } from 'react';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { retirementApi } from '../api/retirement';
import type { IncomeStream, Frequency, IncomeType } from '../types';

interface IncomeStreamTableProps {
  clientId: number;
  incomeStreams: IncomeStream[];
}

export default function IncomeStreamTable({ clientId, incomeStreams }: IncomeStreamTableProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newStream, setNewStream] = useState({
    description: '',
    income_type: 'employment' as IncomeType,
    frequency: 'annually' as Frequency,
    current_amount: 0,
    future_amount: 0,
    retired_amount: 0,
    inflation_adjusted: 'yes'
  });

  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (data: typeof newStream) => retirementApi.createIncomeStream(clientId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['retirement-summary', clientId] });
      setIsAdding(false);
      setNewStream({
        description: '',
        income_type: 'employment' as IncomeType,
        frequency: 'annually' as Frequency,
        current_amount: 0,
        future_amount: 0,
        retired_amount: 0,
        inflation_adjusted: 'yes'
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (incomeId: number) => retirementApi.deleteIncomeStream(clientId, incomeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['retirement-summary', clientId] });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newStream.description.trim()) {
      createMutation.mutate(newStream);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NZ', {
      style: 'currency',
      currency: 'NZD'
    }).format(amount);
  };

  const inputStyle = {
    width: '100%',
    padding: '8px',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontSize: '14px'
  };

  const selectStyle = {
    width: '100%',
    padding: '8px',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontSize: '14px',
    backgroundColor: 'white'
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '600', margin: 0, color: '#1f2937' }}>
          Income Streams
        </h3>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className="btn btn-primary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          ➕ Add Income
        </button>
      </div>

      {isAdding && (
        <form onSubmit={handleSubmit} style={{
          marginBottom: '24px',
          padding: '16px',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          backgroundColor: '#f9fafb'
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px'
          }}>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                Description
              </label>
              <input
                type="text"
                value={newStream.description}
                onChange={(e) => setNewStream({ ...newStream, description: e.target.value })}
                style={inputStyle}
                placeholder="e.g., Salary, Investment income"
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                Type
              </label>
              <select
                value={newStream.income_type}
                onChange={(e) => setNewStream({ ...newStream, income_type: e.target.value as IncomeType })}
                style={selectStyle}
              >
                <option value="employment">Employment</option>
                <option value="investment">Investment</option>
                <option value="pension">Pension</option>
                <option value="business">Business</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                Frequency
              </label>
              <select
                value={newStream.frequency}
                onChange={(e) => setNewStream({ ...newStream, frequency: e.target.value as Frequency })}
                style={selectStyle}
              >
                <option value="weekly">Weekly</option>
                <option value="fortnightly">Fortnightly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="annually">Annually</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '4px' }}>
                Current Amount
              </label>
              <input
                type="number"
                value={newStream.current_amount}
                onChange={(e) => setNewStream({ ...newStream, current_amount: parseFloat(e.target.value) || 0 })}
                style={inputStyle}
                min="0"
                step="0.01"
              />
            </div>
          </div>
          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              style={{
                padding: '8px 16px',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                backgroundColor: 'white',
                color: '#374151',
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="btn btn-primary"
              style={{ fontSize: '14px' }}
            >
              {createMutation.isPending ? 'Adding...' : 'Add Income'}
            </button>
          </div>
        </form>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Type</th>
              <th>Frequency</th>
              <th>Current</th>
              <th>Future</th>
              <th>Retired</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {incomeStreams.map((stream) => (
              <tr key={stream.id}>
                <td style={{ fontWeight: '500' }}>
                  {stream.description}
                </td>
                <td style={{ textTransform: 'capitalize' }}>
                  {stream.income_type}
                </td>
                <td style={{ textTransform: 'capitalize' }}>
                  {stream.frequency}
                </td>
                <td>
                  {formatCurrency(stream.current_amount)}
                </td>
                <td>
                  {stream.future_amount ? formatCurrency(stream.future_amount) : '-'}
                </td>
                <td>
                  {stream.retired_amount ? formatCurrency(stream.retired_amount) : '-'}
                </td>
                <td>
                  <button
                    onClick={() => deleteMutation.mutate(stream.id)}
                    disabled={deleteMutation.isPending}
                    style={{
                      color: '#dc2626',
                      backgroundColor: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '16px',
                      padding: '4px'
                    }}
                    title="Delete income stream"
                  >
                    🗑️
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {incomeStreams.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No income streams added yet. Click "Add Income" to get started.
          </div>
        )}
      </div>
    </div>
  );
}