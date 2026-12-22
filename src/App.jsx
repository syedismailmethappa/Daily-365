import { Navigate, Route, Routes } from 'react-router-dom';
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

export default function App() {
  return (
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
  );
}
