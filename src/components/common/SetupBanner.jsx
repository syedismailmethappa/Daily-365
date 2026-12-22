import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function SetupBanner() {
  const { configured, schemaMissing } = useAuth();

  if (!configured) {
    return (
      <div className="no-print mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-[13px] text-amber-900" role="alert">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong className="font-semibold">Supabase is not configured.</strong> Add{' '}
          <code className="rounded bg-amber-100/80 px-1.5 py-0.5 font-[var(--font-mono)] text-xs">VITE_SUPABASE_URL</code> and{' '}
          <code className="rounded bg-amber-100/80 px-1.5 py-0.5 font-[var(--font-mono)] text-xs">VITE_SUPABASE_ANON_KEY</code>{' '}
          to connect live attendance, leave, and employee data.
        </div>
      </div>
    );
  }

  if (schemaMissing) {
    return (
      <div className="no-print mb-6 flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 text-[13px] text-indigo-900" role="alert">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <div>
          <strong className="font-semibold">Database migration required.</strong> Run{' '}
          <code className="rounded bg-indigo-100/80 px-1.5 py-0.5 font-[var(--font-mono)] text-xs">
            supabase/migrations/20261221000001_daily365_schema.sql
          </code>{' '}
          in the Supabase SQL Editor to enable all Employee Portal features and role policies.
        </div>
      </div>
    );
  }

  return null;
}
