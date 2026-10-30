import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import Loader from './Loader/Loader';

export default function ProtectedRoute({ children }) {
  const { token, loading } = useContext(AuthContext);

  if (loading) {
    return <Loader />;
  }

  // اگر توکن نباشد، برو به صفحه لاگین
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // اگر توکن هست، صفحه را نمایش بده
  return children;
}
