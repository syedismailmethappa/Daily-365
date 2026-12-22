import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function SetupBanner() {
  const { configured, schemaMissing } = useAuth();

  if (!configured) {
    return (
      <div className="no-print mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-200" role="alert">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div>
          <strong className="font-semibold text-amber-100">Supabase is not configured.</strong> Add{' '}
          <code className="rounded bg-amber-500/20 px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-amber-100">VITE_SUPABASE_URL</code> and{' '}
          <code className="rounded bg-amber-500/20 px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-amber-100">VITE_SUPABASE_ANON_KEY</code>{' '}
          to connect live attendance, leave, and employee data.
        </div>
      </div>
    );
  }

  if (schemaMissing) {
    return (
      <div className="no-print mb-6 flex items-start gap-3 rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 py-3 text-[13px] text-orange-200" role="alert">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" />
        <div>
          <strong className="font-semibold text-orange-100">Database migration required.</strong> Run{' '}
          <code className="rounded bg-orange-500/20 px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-orange-100">
            supabase/migrations/20261221000001_daily365_schema.sql
          </code>{' '}
          in the Supabase SQL Editor to enable all Employee Portal features and role policies.
        </div>
      </div>
    );
  }

  return null;
}
