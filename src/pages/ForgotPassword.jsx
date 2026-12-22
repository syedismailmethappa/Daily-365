import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import StatusMessage from '../components/StatusMessage';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorMessage } from '../lib/authErrors';
import { isValidEmail } from '../lib/validation';

export default function ForgotPassword() {
  const { sendPasswordReset, configured } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (resetError) {
      setError(getAuthErrorMessage(resetError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Forgot password?"
      subtitle="Enter your work email and we'll send you a secure link to reset your password."
    >
      {!configured && (
        <StatusMessage
          type="error"
          message="Authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
        />
      )}

      {sent ? (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Check your inbox</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            If an account exists for <strong className="text-white">{email}</strong>, password reset instructions have been sent.
          </p>
          <Link
            to="/login"
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
          >
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="recovery-email" className="block text-[13px] font-medium text-slate-300">
              Work email
            </label>
            <div
              className={`flex h-11 items-center rounded-lg border bg-[#080B16] transition-all ${
                error
                  ? 'border-red-500/70 focus-within:border-red-400 focus-within:ring-3 focus-within:ring-red-500/20'
                  : 'border-white/10 hover:border-white/20 focus-within:border-indigo-500 focus-within:ring-3 focus-within:ring-indigo-500/20'
              }`}
            >
              <Mail className="ml-3.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              <input
                id="recovery-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="name@company.com"
                autoComplete="email"
                aria-invalid={Boolean(error)}
                className="h-full w-full border-0 bg-transparent px-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none"
              />
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={loading || !configured}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E1220] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending link...
              </>
            ) : (
              'Send reset link'
            )}
          </button>
        </form>
      )}

      {!sent && (
        <Link
          to="/login"
          className="mt-6 flex items-center justify-center gap-1.5 text-[13px] font-medium text-slate-400 hover:text-indigo-400 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      )}
    </AuthLayout>
  );
}
