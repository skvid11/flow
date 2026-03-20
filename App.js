import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FeedPage from './pages/FeedPage';
import ProfilePage from './pages/ProfilePage';
import NotificationsPage from './pages/NotificationsPage';
import FriendsPage from './pages/FriendsPage';
import MessengerPage from './pages/MessengerPage';
import SettingsPage from './pages/SettingsPage';
import AdminPage from './pages/AdminPage';
import Layout from './components/ui/Layout';
import './styles/global.css';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="splash"><div className="splash-logo">Flow</div></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const AdminRoute = ({ children }) => {
  const { user } = useAuth();
  if (!user?.isAdmin) return <Navigate to="/" replace />;
  return children;
};

const GuestRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="splash"><div className="splash-logo">Flow</div></div>;
  if (user) return <Navigate to="/" replace />;
  return children;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
    <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
    <Route path="/" element={<ProtectedRoute><SocketProvider><Layout /></SocketProvider></ProtectedRoute>}>
      <Route index element={<FeedPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="friends" element={<FriendsPage />} />
      <Route path="messages/:userId?" element={<MessengerPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="profile/:username" element={<ProfilePage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route path="admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
