export function getAuthErrorMessage(error) {
  if (error?.code === 'invalid_credentials') return 'Email or password is incorrect.';
  if (error?.code === 'email_not_confirmed') return 'Confirm your email address before signing in.';
  if (error?.code === 'user_already_exists') return 'An account with this email already exists. Try signing in instead.';
  if (error?.code === 'otp_expired') return 'This link has expired. Request a new password reset email.';
  if (error?.code === 'weak_password') return error.message || 'Choose a stronger password.';
  return error?.message || 'Something went wrong. Please try again.';
}
