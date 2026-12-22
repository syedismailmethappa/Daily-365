import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export default function StatusMessage({ type = 'info', message }) {
  if (!message) return null;

  const styles = {
    error: 'border-red-500/30 bg-red-500/10 text-red-200',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
    info: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-200',
  };

  const iconStyles = {
    error: 'text-red-400',
    success: 'text-emerald-400',
    info: 'text-indigo-400',
  };

  const Icon = type === 'error' ? AlertCircle : type === 'success' ? CheckCircle2 : Info;

  return (
    <div
      className={`mb-4 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] leading-snug ${styles[type] || styles.info}`}
      role={type === 'error' ? 'alert' : 'status'}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconStyles[type] || iconStyles.info}`} />
      <span>{message}</span>
    </div>
  );
}
