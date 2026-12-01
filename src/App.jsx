import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Toast from './components/Toast/Toast';
import Layout from './components/Layout/Layout';

import Account from './pages/Account/Account';
import Invite from './pages/Invite/Invite';
import DecksPage from './pages/DecksPage/DecksPage';
import ClassPage from './pages/ClassPage/ClassPage';
import Login from './pages/Login/Login';
import DashboardHome from './pages/DashboardHome/DashboardHome';
import GroupsPage from './pages/GroupsPage/GroupsPage';
import AssignmentsPage from './pages/AssignmentsPage/AssignmentsPage';
import ProfilePage from './pages/ProfilePage/ProfilePage';
import DeckEdit from './pages/DeckEdit/DeckEdit';
import Study from './pages/Study/Study';
import Reading from './pages/Study/Reading';
import ResourcesPage from './pages/ResourcesPage/ResourcesPage';

function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

  return (
    <BrowserRouter basename={basename}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Toast />
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const backgroundLocation = location.state?.backgroundLocation;
  return <>
            <Routes location={backgroundLocation || location}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Account />} />
              <Route path="/resend-email" element={<Account mode="resend" />} />
              <Route path="/verify-email/:key?" element={<Account mode="verify" />} />
              <Route path="/account-confirm-email/:key" element={<Account mode="verify" />} />
              <Route path="/invite/:token" element={<Invite />} />
              <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route path="/" element={<DashboardHome />} />
                <Route path="/decks" element={<DecksPage />} />
                <Route path="/groups/:id" element={<ClassPage />} />
                <Route path="/groups" element={<GroupsPage />} />
                <Route path="/resources" element={<ResourcesPage />} />
                <Route path="/assignments" element={<AssignmentsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
              <Route path="/deck/new" element={<ProtectedRoute><DeckEdit /></ProtectedRoute>} />
              <Route path="/deck/:code" element={<ProtectedRoute><Reading /></ProtectedRoute>} />
              <Route path="/deck/:code/reading" element={<ProtectedRoute><Reading /></ProtectedRoute>} />
              <Route path="/deck/:code/edit" element={<ProtectedRoute><DeckEdit /></ProtectedRoute>} />
              <Route path="/study/:code?" element={<ProtectedRoute><Study /></ProtectedRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            {backgroundLocation && <Routes><Route path="/deck/new" element={<ProtectedRoute><DeckEdit modal onClose={() => navigate(-1)} /></ProtectedRoute>} /></Routes>}
          </>;
}
export default App;
