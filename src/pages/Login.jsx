import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Mail } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import StatusMessage from '../components/StatusMessage';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorMessage } from '../lib/authErrors';
import { isValidEmail } from '../lib/validation';

export default function Login() {
  const { signIn, resendSignupVerification, configured, initializationError } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [verificationNeeded, setVerificationNeeded] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState('');
  const search = new URLSearchParams(window.location.search);
  const notice = search.has('verified')
    ? 'Your email is verified. You can now sign in.'
    : search.has('password_reset')
      ? 'Your password has been updated. Sign in with your new password.'
      : '';

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!isValidEmail(form.email)) nextErrors.email = 'Enter a valid email address.';
    if (!form.password) nextErrors.password = 'Enter your password.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setFormError('');
    setVerificationNotice('');
    setVerificationNeeded(false);
    setLoading(true);
    try {
      const { session } = await signIn({ ...form, remember });
      if (session) {
        navigate('/dashboard', { replace: true });
      } else {
        setFormError('Check your email for a verification link before signing in.');
      }
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
      setVerificationNeeded(error.code === 'email_not_confirmed');
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    setFormError('');
    setVerificationNotice('');
    setLoading(true);
    try {
      await resendSignupVerification(form.email);
      setVerificationNeeded(false);
      setVerificationNotice(`If an unverified account exists for ${form.email.trim()}, a new verification email has been sent.`);
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Employee Portal"
      title="Welcome back"
      subtitle="Sign in with your work email to manage attendance, leaves, and team schedules."
    >
      {!configured && (
        <StatusMessage
          type="error"
          message="Authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
        />
      )}
      {initializationError && (
        <StatusMessage type="error" message={`Could not restore your session: ${initializationError}`} />
      )}
      <StatusMessage type="success" message={notice} />
      <StatusMessage type="success" message={verificationNotice} />
      <StatusMessage type="error" message={formError} />

      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-[13px] font-medium text-zinc-300">
            Work email
          </label>
          <div
            className={`flex h-11 items-center rounded-lg border bg-black/35 md:bg-[#08080A] transition-all ${
              errors.email
                ? 'border-red-500/70 focus-within:border-red-400 focus-within:ring-3 focus-within:ring-red-500/20'
                : 'border-white/20 md:border-white/10 hover:border-white/30 md:hover:border-white/20 focus-within:border-orange-500 focus-within:ring-3 focus-within:ring-orange-500/20'
            }`}
          >
            <Mail className="ml-3.5 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={(event) => {
                setForm({ ...form, email: event.target.value });
                setErrors({ ...errors, email: '' });
                setVerificationNeeded(false);
                setVerificationNotice('');
              }}
              placeholder="name@company.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              className="h-full w-full border-0 bg-transparent px-3 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
            />
          </div>
          {errors.email && <p className="text-xs text-red-400">{errors.email}</p>}
        </div>

        <PasswordField
          id="password"
          label="Password"
          value={form.password}
          onChange={(event) => {
            setForm({ ...form, password: event.target.value });
            setErrors({ ...errors, password: '' });
          }}
          placeholder="Enter your password"
          error={errors.password}
          visible={showPassword}
          onToggle={() => setShowPassword(!showPassword)}
        />

        <div className="flex items-center justify-between pt-0.5 text-[13px]">
          <label className="flex items-center gap-2 text-zinc-400 select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-black/35 md:bg-[#08080A] accent-orange-500"
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="font-medium text-orange-400 hover:text-orange-300 transition-colors">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading || !configured}
          className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 transition-all hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E0E10] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>

      {verificationNeeded && (
        <p className="mt-4 text-center text-[13px] text-zinc-400">
          Didn't receive a verification email?{' '}
          <button
            type="button"
            onClick={resendVerification}
            disabled={loading}
            className="font-semibold text-orange-400 hover:text-orange-300 disabled:opacity-60"
          >
            Resend it
          </button>
        </p>
      )}

      <p className="mt-6 text-center text-[13px] text-zinc-400">
        Don't have an account?{' '}
        <Link to="/signup" className="font-semibold text-orange-400 hover:text-orange-300 transition-colors">
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}
