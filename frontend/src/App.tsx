import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import ClientList from './pages/ClientList';
import ClientListStyled from './pages/ClientListStyled';
import ClientDetail from './pages/ClientDetail';
import ClientProfile from './pages/ClientProfile';
import RetirementPlanner from './pages/RetirementPlanner';
import AddClient from './pages/AddClient';
import ClientWizard from './pages/ClientWizard';
import AdminDashboard from './pages/AdminDashboard';
import UserDashboard from './pages/UserDashboard';
import DashboardRouter from './pages/DashboardRouter';
import Layout from './components/Layout';
import Login from './components/Login';
import FirmRegistrationWizard from './components/FirmRegistrationWizard';
import RegistrationSuccess from './components/RegistrationSuccess';
import ProtectedRoute from './components/ProtectedRoute';
import StaffManagement from './components/StaffManagement';
import FirmSettings from './components/FirmSettings';
import RiskAssessmentWizard from './components/RiskAssessmentWizard';
import EnhancedRiskAssessment from './components/EnhancedRiskAssessment';
import CreateEnhancedQuestionnaire from './components/CreateEnhancedQuestionnaire';
import RiskProfileManagement from './pages/RiskProfileManagement';
import KiwiSaverPlanner from './components/KiwiSaverPlanner';
import TaxManagement from './components/TaxManagement';
import EmailVerification from './components/EmailVerification';
import AcceptInvitation from './components/AcceptInvitation';
import ResendVerification from './components/ResendVerification';
import Documents from './pages/Documents';
import AssetClassManagement from './pages/AssetClassManagement';
import ApprovedInvestments from './pages/ApprovedInvestments';
import ModelPortfolios from './pages/ModelPortfolios';
import ModelPortfolioBuilder from './pages/ModelPortfolioBuilder';
import PortfolioDebug from './components/PortfolioDebug';
import InvestmentImport from './components/InvestmentImport';
import InvestmentPlanner from './pages/InvestmentPlanner';
import TestPage from './pages/TestPage';

const queryClient = new QueryClient();

function AppRoutes() {
  const { isAuthenticated, hasPermission } = useAuth();

  return (
    <Routes>
      {/* Public Routes */}
      <Route 
        path="/login" 
        element={!isAuthenticated ? <Login /> : <Navigate to="/" replace />} 
      />
      <Route 
        path="/register" 
        element={!isAuthenticated ? <FirmRegistrationWizard /> : <Navigate to="/" replace />} 
      />
      <Route 
        path="/registration-success" 
        element={<RegistrationSuccess />} 
      />
      <Route 
        path="/verify-email" 
        element={<EmailVerification />} 
      />
      <Route 
        path="/accept-invitation" 
        element={<AcceptInvitation />} 
      />
      <Route 
        path="/resend-verification" 
        element={<ResendVerification />} 
      />
      <Route 
        path="/test" 
        element={<TestPage />} 
      />
      
      {/* Protected Routes */}
      <Route path="/dashboard" element={
        <ProtectedRoute>
          <Layout>
            <DashboardRouter />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients" element={
        <ProtectedRoute requiredPermission="can_view_all_clients">
          <Layout>
            <ClientListStyled />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/add" element={
        <ProtectedRoute requiredPermission="can_create_clients">
          <Layout>
            <AddClient />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/new" element={
        <ProtectedRoute requiredPermission="can_create_clients">
          <Layout>
            <ClientWizard />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/:id" element={
        <ProtectedRoute>
          <Layout>
            <ClientProfile />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/:id/detail" element={
        <ProtectedRoute>
          <Layout>
            <ClientDetail />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/:id/retirement" element={
        <ProtectedRoute>
          <Layout>
            <RetirementPlanner />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/:clientId/kiwisaver-planner" element={
        <ProtectedRoute>
          <Layout>
            <KiwiSaverPlanner />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/:clientId/investment-planner" element={
        <ProtectedRoute>
          <Layout>
            <InvestmentPlanner />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/staff" element={
        <ProtectedRoute requiredPermission="can_manage_staff">
          <Layout>
            <StaffManagement />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/settings" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <FirmSettings />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/clients/:clientId/risk-assessment" element={
        <ProtectedRoute>
          <Layout>
            <EnhancedRiskAssessment />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/risk-profiles" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <RiskProfileManagement />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/create-questionnaire" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <CreateEnhancedQuestionnaire />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/tax-rates" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <TaxManagement />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/documents/*" element={
        <ProtectedRoute>
          <Layout>
            <Documents />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/test" element={<TestPage />} />
      
      <Route path="/asset-classes" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <AssetClassManagement />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/approved-investments" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <ApprovedInvestments />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/model-portfolios" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <ModelPortfolios />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/model-portfolios/:portfolioId/builder" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <ModelPortfolioBuilder />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/model-portfolios/:portfolioId/debug" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <PortfolioDebug />
          </Layout>
        </ProtectedRoute>
      } />
      
      <Route path="/investment-import" element={
        <ProtectedRoute requiredPermission="can_edit_firm_settings">
          <Layout>
            <InvestmentImport />
          </Layout>
        </ProtectedRoute>
      } />
      
      {/* Default route - show appropriate dashboard based on user role */}
      <Route 
        path="/" 
        element={
          <ProtectedRoute>
            <Layout>
              <DashboardRouter />
            </Layout>
          </ProtectedRoute>
        } 
      />
      
      {/* Catch all route */}
      <Route 
        path="*" 
        element={
          isAuthenticated ? <Navigate to="/dashboard" replace /> : <Navigate to="/login" replace />
        } 
      />
    </Routes>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </Router>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

export default App;