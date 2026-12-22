import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Loader2, Mail, User } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import StatusMessage from '../components/StatusMessage';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorMessage } from '../lib/authErrors';
import { getPasswordError, getPasswordStrength, isValidEmail } from '../lib/validation';

export default function Signup() {
  const { signUp, configured } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    companyName: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [visible, setVisible] = useState({ password: false, confirmPassword: false });
  const [terms, setTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (form.name.trim().length < 2) nextErrors.name = 'Enter your full name.';
    if (!isValidEmail(form.email)) nextErrors.email = 'Enter a valid email address.';
    const passwordError = getPasswordError(form.password);
    if (passwordError) nextErrors.password = passwordError;
    if (!form.confirmPassword) nextErrors.confirmPassword = 'Confirm your password.';
    else if (form.password !== form.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    if (!terms) nextErrors.terms = 'Please accept the Terms and Conditions.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setFormError('');
    setSuccess('');
    setLoading(true);
    try {
      const { session } = await signUp(form);
      if (session) {
        navigate('/dashboard', { replace: true });
      } else {
        setSuccess(`If an account can be created for ${form.email.trim()}, check that inbox for a verification link.`);
      }
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const strengthLabel = ['Too weak', 'Fair', 'Good', 'Strong', 'Excellent'][strength];
  const strengthColors = ['bg-red-500', 'bg-red-500', 'bg-amber-400', 'bg-emerald-400', 'bg-orange-500'];

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your account"
      subtitle="Set up your Employee Portal profile in less than a minute."
    >
      {!configured && (
        <StatusMessage
          type="error"
          message="Authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
        />
      )}
      <StatusMessage type="error" message={formError} />
      <StatusMessage type="success" message={success} />

      <form onSubmit={submit} noValidate className="space-y-3.5">
        <div className="space-y-1.5">
          <label htmlFor="name" className="block text-[13px] font-medium text-zinc-300">
            Full name
          </label>
          <div
            className={`flex h-11 items-center rounded-lg border bg-black/35 md:bg-[#08080A] transition-all ${
              errors.name
                ? 'border-red-500/70 focus-within:border-red-400 focus-within:ring-3 focus-within:ring-red-500/20'
                : 'border-white/20 md:border-white/10 hover:border-white/30 md:hover:border-white/20 focus-within:border-orange-500 focus-within:ring-3 focus-within:ring-orange-500/20'
            }`}
          >
            <User className="ml-3.5 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            <input
              id="name"
              value={form.name}
              onChange={(event) => {
                setForm({ ...form, name: event.target.value });
                setErrors({ ...errors, name: '' });
              }}
              placeholder="Alex Morgan"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              className="h-full w-full border-0 bg-transparent px-3 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
            />
          </div>
          {errors.name && <p className="text-xs text-red-400">{errors.name}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="block text-[13px] font-medium text-zinc-300">
              Work email
            </label>
            <div
              className={`flex h-11 items-center rounded-lg border bg-black/35 md:bg-[#08080A] transition-all ${
                errors.email
                  ? 'border-red-500/70 focus-within:border-red-400 focus-within:ring-3 focus-within:ring-red-500/20'
                  : 'border-white/20 md:border-white/10 hover:border-white/30 md:hover:border-white/20 focus-within:border-orange-500 focus-within:ring-3 focus-within:ring-orange-500/20'
              }`}
            >
              <Mail className="ml-3 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
              <input
                id="signup-email"
                type="email"
                value={form.email}
                onChange={(event) => {
                  setForm({ ...form, email: event.target.value });
                  setErrors({ ...errors, email: '' });
                }}
                placeholder="you@company.com"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                className="h-full w-full border-0 bg-transparent px-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none min-w-0"
              />
            </div>
            {errors.email && <p className="text-xs text-red-400">{errors.email}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="company-name" className="block text-[13px] font-medium text-zinc-300">
              Organization
            </label>
            <div className="flex h-11 items-center rounded-lg border border-white/20 bg-black/35 transition-all hover:border-white/30 focus-within:border-orange-500 focus-within:ring-3 focus-within:ring-orange-500/20 md:border-white/10 md:bg-[#08080A] md:hover:border-white/20">
              <Building2 className="ml-3 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
              <input
                id="company-name"
                value={form.companyName}
                onChange={(event) => setForm({ ...form, companyName: event.target.value })}
                placeholder="Acme Corp"
                autoComplete="organization"
                className="h-full w-full border-0 bg-transparent px-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none min-w-0"
              />
            </div>
          </div>
        </div>

        <PasswordField
          id="signup-password"
          label="Password"
          value={form.password}
          onChange={(event) => {
            setForm({ ...form, password: event.target.value });
            setErrors({ ...errors, password: '' });
          }}
          placeholder="Create a strong password"
          error={errors.password}
          visible={visible.password}
          onToggle={() => setVisible({ ...visible, password: !visible.password })}
          autoComplete="new-password"
        />

        {form.password && (
          <div className="flex items-center gap-3 -mt-1">
            <div className="grid flex-1 grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className={`h-1 rounded-full transition-colors ${
                    bar <= strength ? strengthColors[strength] : 'bg-white/10'
                  }`}
                />
              ))}
            </div>
            <span className="min-w-[56px] text-right text-xs font-medium text-zinc-400">
              {strengthLabel}
            </span>
          </div>
        )}

        <PasswordField
          id="confirm-password"
          label="Confirm password"
          value={form.confirmPassword}
          onChange={(event) => {
            setForm({ ...form, confirmPassword: event.target.value });
            setErrors({ ...errors, confirmPassword: '' });
          }}
          placeholder="Re-enter your password"
          error={errors.confirmPassword}
          visible={visible.confirmPassword}
          onToggle={() => setVisible({ ...visible, confirmPassword: !visible.confirmPassword })}
          autoComplete="new-password"
        />

        <div className="pt-0.5">
          <label className="flex items-start gap-2.5 text-[13px] text-zinc-400 select-none">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => {
                setTerms(e.target.checked);
                setErrors({ ...errors, terms: '' });
              }}
              className="mt-0.5 h-4 w-4 rounded border-white/25 bg-black/35 md:bg-[#08080A] accent-orange-500"
            />
            <span>
              I agree to the{' '}
              <a href="#terms" className="font-medium text-orange-400 hover:text-orange-300">
                Terms and Conditions
              </a>
            </span>
          </label>
          {errors.terms && <p className="mt-1 text-xs text-red-400">{errors.terms}</p>}
        </div>

        <button
          type="submit"
          disabled={loading || !configured}
          className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 transition-all hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E0E10] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            'Create account'
          )}
        </button>
      </form>

      <p className="mt-5 text-center text-[13px] text-zinc-400">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-orange-400 hover:text-orange-300 transition-colors">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
