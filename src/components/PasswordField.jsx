import { Eye, EyeOff, Lock } from 'lucide-react';

export default function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
  visible,
  onToggle,
  autoComplete = 'current-password',
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-slate-300">
        {label}
      </label>
      <div
        className={`flex h-11 items-center rounded-lg border bg-[#080B16] transition-all ${
          error
            ? 'border-red-500/70 focus-within:border-red-400 focus-within:ring-3 focus-within:ring-red-500/20'
            : 'border-white/10 hover:border-white/20 focus-within:border-indigo-500 focus-within:ring-3 focus-within:ring-indigo-500/20'
        }`}
      >
        <Lock className="ml-3.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          className="h-full w-full border-0 bg-transparent px-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="flex h-full w-11 shrink-0 items-center justify-center text-slate-500 hover:text-indigo-400 transition-colors focus-visible:outline-none focus-visible:text-indigo-400"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
