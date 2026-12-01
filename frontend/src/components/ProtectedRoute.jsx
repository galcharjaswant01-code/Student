import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';

export default function ProtectedRoute({ children, allowGuest = false }) {
  const { currentUser, isGuest, loading } = useAuth();

  if (loading && !currentUser) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-white dark:bg-slate-950">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (isGuest && !allowGuest) {
    return <Navigate to="/courses" replace state={{ guestNotice: 'Authenticating as a full student is required to access personal student dashboards, attendance, assignments, and AI features.' }} />;
  }

  return children ? children : <Outlet />;
}
