const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email) {
  return emailPattern.test(email.trim());
}

export function getPasswordStrength(password) {
  return [
    password.length >= 8,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
}

export function getPasswordError(password) {
  if (getPasswordStrength(password) === 4) return '';
  return 'Use at least 8 characters, including uppercase and lowercase letters, a number, and a symbol.';
}
