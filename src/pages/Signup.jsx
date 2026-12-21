import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import StatusMessage from '../components/StatusMessage';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorMessage } from '../lib/authErrors';
import { getPasswordError, getPasswordStrength, isValidEmail } from '../lib/validation';
import '../styles/Signup.css';

export default function Signup() {
  const { signUp, configured } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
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
        navigate('/thank-you', { replace: true });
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

  return (
    <AuthLayout eyebrow="Employee registration" title="Create your account" subtitle="Set up your Daily 365 attendance account to get started.">
      {!configured && <StatusMessage type="error" message="Authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY." />}
      <StatusMessage type="error" message={formError} />
      <StatusMessage type="success" message={success} />
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="name">Full name</label>
          <div className={`input-wrap ${errors.name ? 'has-error' : ''}`}><input id="name" value={form.name} onChange={(event) => { setForm({ ...form, name: event.target.value }); setErrors({ ...errors, name: '' }); }} placeholder="Alex Morgan" autoComplete="name" aria-invalid={Boolean(errors.name)} /></div>
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>
        <div className="field">
          <label htmlFor="signup-email">Email address</label>
          <div className={`input-wrap ${errors.email ? 'has-error' : ''}`}><input id="signup-email" type="email" value={form.email} onChange={(event) => { setForm({ ...form, email: event.target.value }); setErrors({ ...errors, email: '' }); }} placeholder="you@company.com" autoComplete="email" aria-invalid={Boolean(errors.email)} /></div>
          {errors.email && <p className="field-error">{errors.email}</p>}
        </div>
        <PasswordField id="signup-password" label="Password" value={form.password} onChange={(event) => { setForm({ ...form, password: event.target.value }); setErrors({ ...errors, password: '' }); }} placeholder="Create a password" error={errors.password} visible={visible.password} onToggle={() => setVisible({ ...visible, password: !visible.password })} autoComplete="new-password" />
        {form.password && (
          <div className="strength">
            <div className="strength-bars">{[1, 2, 3, 4].map((bar) => <span key={bar} className={bar <= strength ? `active level-${strength}` : ''} />)}</div>
            <small>{strengthLabel}</small>
          </div>
        )}
        <PasswordField id="confirm-password" label="Confirm password" value={form.confirmPassword} onChange={(event) => { setForm({ ...form, confirmPassword: event.target.value }); setErrors({ ...errors, confirmPassword: '' }); }} placeholder="Re-enter your password" error={errors.confirmPassword} visible={visible.confirmPassword} onToggle={() => setVisible({ ...visible, confirmPassword: !visible.confirmPassword })} autoComplete="new-password" />
        <label className="checkbox terms"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} /><span /><span>I agree to the <a href="#terms">Terms and Conditions</a></span></label>
        {errors.terms && <p className="field-error terms-error">{errors.terms}</p>}
        <button className="primary-button" type="submit" disabled={loading || !configured}>{loading ? <><span className="spinner" /> Creating account...</> : 'Create account'}</button>
      </form>
      <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
    </AuthLayout>
  );
}
