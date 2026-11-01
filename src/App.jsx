import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Toast from './components/Toast/Toast';
import Layout from './components/Layout/Layout';

import Login from './pages/Login/Login';
import DashboardHome from './pages/DashboardHome/DashboardHome';
import GroupsPage from './pages/GroupsPage/GroupsPage';
import AssignmentsPage from './pages/AssignmentsPage/AssignmentsPage';
import ProfilePage from './pages/ProfilePage/ProfilePage';
import DeckEdit from './pages/DeckEdit/DeckEdit';
import Study from './pages/Study/Study';
import ResourcesPage from './pages/ResourcesPage/ResourcesPage';

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Toast />
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route path="/" element={<DashboardHome />} />
                <Route path="/groups" element={<GroupsPage />} />
                <Route path="/resources" element={<ResourcesPage />} />
                <Route path="/assignments" element={<AssignmentsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
              <Route path="/deck/new" element={<ProtectedRoute><DeckEdit /></ProtectedRoute>} />
              <Route path="/deck/:code" element={<ProtectedRoute><DeckEdit /></ProtectedRoute>} />
              <Route path="/deck/:code/edit" element={<ProtectedRoute><DeckEdit /></ProtectedRoute>} />
              <Route path="/study/:code?" element={<ProtectedRoute><Study /></ProtectedRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
export default App;
