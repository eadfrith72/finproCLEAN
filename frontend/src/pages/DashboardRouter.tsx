import { useAuth } from '../contexts/AuthContext';
import AdminDashboard from './AdminDashboard';
import UserDashboard from './UserDashboard';

export default function DashboardRouter() {
  const { user } = useAuth();
  
  // Show admin dashboard for firm_admin and super_admin roles
  const isAdmin = user?.role === 'firm_admin' || user?.role === 'super_admin';
  
  return isAdmin ? <AdminDashboard /> : <UserDashboard />;
}