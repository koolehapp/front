import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import FloatingButtons from './components/FloatingButtons';
import Toast from './components/Toast/Toast';

import Login from './pages/Login/Login';
import Dashboard from './pages/Dashboard/Dashboard';
import DeckEdit from './pages/DeckEdit/DeckEdit';
import Study from './pages/Study/Study';

import Groups from './pages/Groups/Groups';
import CreateGroup from './pages/CreateGroup/CreateGroup';
import GroupDetail from './pages/GroupDetail/GroupDetail';
import Assignments from './pages/Assignments/Assignments';

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Toast />
            <FloatingButtons />

            <Routes>
              <Route path="/login" element={<Login />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/groups"
                element={
                  <ProtectedRoute>
                    <Groups />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/groups/new"
                element={
                  <ProtectedRoute>
                    <CreateGroup />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/groups/:id"
                element={
                  <ProtectedRoute>
                    <GroupDetail />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/assignments"
                element={
                  <ProtectedRoute>
                    <Assignments />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/deck/new"
                element={
                  <ProtectedRoute>
                    <DeckEdit />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/deck/:code/edit"
                element={
                  <ProtectedRoute>
                    <DeckEdit />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/study"
                element={
                  <ProtectedRoute>
                    <Study />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/study/:code"
                element={
                  <ProtectedRoute>
                    <Study />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;