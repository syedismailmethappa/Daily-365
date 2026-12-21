import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import StatusMessage from '../components/StatusMessage';
import { useAuth } from '../context/AuthContext';
import { getPasswordError } from '../lib/validation';
import { getAuthErrorMessage } from '../lib/authErrors';
import '../styles/ForgotPassword.css';

function getRecoveryLinkError() {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const description = params.get('error_description')
    || hashParams.get('error_description')
    || params.get('error_code')
    || hashParams.get('error_code');
  if (!description) return '';
  return 'This password reset link is invalid or has expired. Request a new one to continue.';
}

export default function ResetPassword() {
  const { loading, recoverySession, configured, updatePassword, signOut } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [visible, setVisible] = useState({ password: false, confirmPassword: false });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const linkError = getRecoveryLinkError();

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
      <AuthLayout eyebrow="Account recovery" title="Checking reset link" subtitle="Please wait while we validate your password reset session." />
    );
  }

  if (!configured) {
    return (
      <AuthLayout eyebrow="Account recovery" title="Authentication unavailable" subtitle="Add the Supabase project URL and public anon key to configure authentication." />
    );
  }

  if (!recoverySession || linkError) {
    return (
      <AuthLayout eyebrow="Account recovery" title="Reset link unavailable" subtitle={linkError || 'Open a valid password reset email link to choose a new password.'}>
        <StatusMessage type="error" message={linkError} />
        <Link className="primary-button success-button" to="/forgot-password">Request a new reset link</Link>
        <Link className="back-link" to="/login">Back to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout eyebrow="Account recovery" title="Choose a new password" subtitle="Use a strong password you have not used before.">
      <form onSubmit={submit} noValidate>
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
        {password && <p className="password-hint">At least 8 characters, uppercase and lowercase letters, a number, and a symbol.</p>}
        <StatusMessage type="error" message={error} />
        <button className="primary-button" type="submit" disabled={submitting}>
          {submitting ? <><span className="spinner" /> Updating password...</> : 'Update password'}
        </button>
      </form>
      <Link className="back-link" to="/login">Back to sign in</Link>
    </AuthLayout>
  );
}
