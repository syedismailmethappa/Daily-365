import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import WelcomeOffice from './pages/WelcomeOffice';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import ThankYou from './pages/ThankYou';
import AttendancePage from './pages/AttendancePage';
import LeavePage from './pages/LeavePage';
import NotificationsPage from './pages/NotificationsPage';
import SettingsPage from './pages/SettingsPage';
import EmployeesPage from './pages/admin/EmployeesPage';
import SchedulesPage from './pages/admin/SchedulesPage';
import ReportsPage from './pages/admin/ReportsPage';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';

function RecoveryRedirect() {
  const { recoverySession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname === '/reset-password') return;

    const search = new URLSearchParams(location.search || window.location.search);
    const hashRaw = location.hash || window.location.hash;
    const hash = new URLSearchParams(hashRaw.startsWith('#') ? hashRaw.slice(1) : hashRaw);

    const isRecoveryUrl = hash.get('type') === 'recovery' || search.get('type') === 'recovery';
    const hasRecoveryError = hash.get('error_code') === 'otp_expired'
      || search.get('error_code') === 'otp_expired'
      || hash.get('error') === 'access_denied'
      || search.get('error') === 'access_denied';

    if (recoverySession || isRecoveryUrl || hasRecoveryError) {
      navigate(
        {
          pathname: '/reset-password',
          search: location.search || window.location.search,
          hash: hashRaw,
        },
        { replace: true },
      );
    }
  }, [recoverySession, location.pathname, location.search, location.hash, navigate]);

  return null;
}

export default function App() {
  return (
    <>
      <RecoveryRedirect />
      <Routes>
        <Route path="/" element={<WelcomeOffice />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/thank-you" element={<ProtectedRoute><ThankYou /></ProtectedRoute>} />

        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/attendance" element={<ProtectedRoute><AttendancePage /></ProtectedRoute>} />
        <Route path="/leave" element={<ProtectedRoute><LeavePage /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

        <Route path="/employees" element={<ProtectedRoute requireAdmin><EmployeesPage /></ProtectedRoute>} />
        <Route path="/schedules" element={<ProtectedRoute requireAdmin><SchedulesPage /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute requireAdmin><ReportsPage /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
