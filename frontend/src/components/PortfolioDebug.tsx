import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { investmentApi } from '../api/investments';

const PortfolioDebug: React.FC = () => {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  
  const { data: portfolio, error, isLoading } = useQuery({
    queryKey: ['portfolioWithSelections', portfolioId],
    queryFn: async () => {
      console.log('Fetching portfolio with ID:', portfolioId);
      const response = await investmentApi.getPortfolioWithSelections(Number(portfolioId));
      console.log('API Response:', response);
      return response.data;
    },
    enabled: !!portfolioId,
  });

  return (
    <div className="p-8">
      <h1>Portfolio Debug Info</h1>
      <div className="space-y-4">
        <div>
          <strong>Portfolio ID from URL:</strong> {portfolioId}
        </div>
        <div>
          <strong>Is Loading:</strong> {isLoading ? 'Yes' : 'No'}
        </div>
        <div>
          <strong>Error:</strong> {error ? JSON.stringify(error) : 'None'}
        </div>
        <div>
          <strong>Portfolio Data:</strong>
          <pre className="bg-gray-100 p-4 rounded">
            {JSON.stringify(portfolio, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
};

export default PortfolioDebug;