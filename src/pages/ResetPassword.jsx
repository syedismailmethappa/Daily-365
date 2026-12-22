import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import StatusMessage from '../components/StatusMessage';
import { useAuth } from '../context/AuthContext';
import { getPasswordError } from '../lib/validation';
import { getAuthErrorMessage } from '../lib/authErrors';

function getRecoveryLinkError(searchStr = '', hashStr = '') {
  const params = new URLSearchParams(searchStr || window.location.search);
  const rawHash = hashStr || window.location.hash;
  const hashParams = new URLSearchParams(rawHash.startsWith('#') ? rawHash.slice(1) : rawHash);
  const description = params.get('error_description')
    || hashParams.get('error_description')
    || params.get('error_code')
    || hashParams.get('error_code');
  if (!description) return '';
  return 'This password reset link is invalid or has expired. Request a new one to continue.';
}

export default function ResetPassword() {
  const { loading, session, recoverySession, configured, updatePassword, signOut, clearRecoverySession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [visible, setVisible] = useState({ password: false, confirmPassword: false });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const linkError = getRecoveryLinkError(location.search, location.hash);

  useEffect(() => {
    if (!loading && recoverySession && session && window.location.hash.includes('access_token')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, [loading, recoverySession, session]);

  const submit = async (event) => {
    event.preventDefault();
    const passwordError = getPasswordError(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await updatePassword(password);
      try {
        await signOut();
      } catch (signOutError) {
        setError(`Your password was updated, but sign-out failed: ${getAuthErrorMessage(signOutError)}`);
        return;
      }
      navigate('/login?password_reset=1', { replace: true });
    } catch (updateError) {
      setError(getAuthErrorMessage(updateError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AuthLayout eyebrow="Account recovery" title="Checking reset link" subtitle="Please wait while we validate your password reset session.">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-orange-400" />
          Validating session...
        </div>
      </AuthLayout>
    );
  }

  if (!configured) {
    return (
      <AuthLayout eyebrow="Account recovery" title="Authentication unavailable" subtitle="Add your Supabase project URL and public anon key to configure authentication." />
    );
  }

  if (!recoverySession || linkError) {
    return (
      <AuthLayout eyebrow="Account recovery" title="Reset link unavailable" subtitle={linkError || 'Open a valid password reset email link to choose a new password.'}>
        <StatusMessage type="error" message={linkError} />
        <Link
          to="/forgot-password"
          onClick={() => clearRecoverySession()}
          className="flex h-11 w-full items-center justify-center rounded-lg bg-orange-500 px-4 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 hover:bg-orange-400 transition-colors"
        >
          Request a new reset link
        </Link>
        <Link
          to="/login"
          onClick={() => clearRecoverySession()}
          className="mt-5 flex items-center justify-center gap-1.5 text-[13px] font-medium text-zinc-400 hover:text-orange-400 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout eyebrow="Account recovery" title="Choose a new password" subtitle="Use a strong password you have not used before.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <PasswordField
          id="reset-password"
          label="New password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Create a new password"
          error=""
          visible={visible.password}
          onToggle={() => setVisible((current) => ({ ...current, password: !current.password }))}
          autoComplete="new-password"
        />
        <PasswordField
          id="reset-confirm-password"
          label="Confirm new password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Re-enter your new password"
          error=""
          visible={visible.confirmPassword}
          onToggle={() => setVisible((current) => ({ ...current, confirmPassword: !current.confirmPassword }))}
          autoComplete="new-password"
        />
        {password && (
          <p className="text-xs text-zinc-400">
            At least 8 characters, uppercase and lowercase letters, a number, and a symbol.
          </p>
        )}
        <StatusMessage type="error" message={error} />
        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Updating password...</> : 'Update password'}
        </button>
      </form>
      <Link
        to="/login"
        onClick={() => clearRecoverySession()}
        className="mt-6 flex items-center justify-center gap-1.5 text-[13px] font-medium text-zinc-400 hover:text-orange-400 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to sign in
      </Link>
    </AuthLayout>
  );
}
