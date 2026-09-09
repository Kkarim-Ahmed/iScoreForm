import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';

/**
 * Gates the admin app behind the shared login. The backend enforces this for
 * real on every admin API route — this just keeps a logged-out visitor from
 * seeing the app's screens in the first place.
 */
export default function ProtectedRoute({ children }) {
  const token = useAuthStore((state) => state.token);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
}
