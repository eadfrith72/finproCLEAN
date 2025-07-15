import React from 'react';

const TestPage: React.FC = () => {
  return (
    <div style={{
      background: 'red',
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'white',
      fontSize: '48px',
      fontWeight: 'bold',
      textAlign: 'center'
    }}>
      <h1>🚨 TEST PAGE WORKS 🚨</h1>
    </div>
  );
};

export default TestPage;