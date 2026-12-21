import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function SetupBanner() {
  const { configured, schemaMissing } = useAuth();

  if (!configured) {
    return (
      <div className="alert alert-warning" role="alert">
        <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong>Supabase is not configured.</strong> Add <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> to connect live attendance, leave, and employee data.
        </div>
      </div>
    );
  }

  if (schemaMissing) {
    return (
      <div className="alert alert-info" role="alert">
        <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong>Database upgrade required.</strong> Run{' '}
          <code>supabase/migrations/20261221000001_daily365_schema.sql</code> in the Supabase SQL Editor to enable
          attendance, leave management, schedules, reports, and role-based access policies.
        </div>
      </div>
    );
  }

  return null;
}
