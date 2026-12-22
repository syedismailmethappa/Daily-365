import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { loading, user, isAdmin } = useAuth();

  if (loading) {
    return (
      <main className="min-h-screen bg-[#060606] flex items-center justify-center p-6 [color-scheme:dark]">
        <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-300" role="status">
          <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
          <span>Loading your workspace...</span>
        </div>
      </main>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
