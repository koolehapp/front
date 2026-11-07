import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from '../contexts/auth-context';
import Loader from './Loader/Loader';
import Button from './Button/Button';
export default function ProtectedRoute({ children }) {
  const { token, loading, error, retryProfile, logout } = useContext(AuthContext);
  if (!token) return <Navigate to="/login" replace />;
  if (loading) return <Loader />;
  if (error) return <main className="account-panel"><p role="alert">{error}</p><Button onClick={retryProfile}>تلاش دوباره</Button><Button variant="outline" onClick={logout}>خروج</Button></main>;
  return children;
}
