// Never show raw provider errors (which may include identifying data).
const safeValidation = new Set([
  'Enter a valid email address.',
  'Email addresses do not match.',
  'Enter a display name of 1 to 80 characters.',
  'Use at least 10 characters and at most 72 UTF-8 bytes.',
  'Passwords do not match.',
  'Enter the six-digit email code.',
  'Enter your password.',
  'Email confirmation is not enabled. Contact support.',
]);
export function errorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String(error.code);
  }
  return '';
}
export function authErrorMessage(error: unknown, operation: 'login' | 'register' | 'verify' | 'request' | 'reset' | 'profile'): string {
  const code = errorCode(error);
  if (error instanceof Error && safeValidation.has(error.message)) return error.message;
  if (['over_email_send_rate_limit', 'over_request_rate_limit', 'over_sms_send_rate_limit'].includes(code)) {
    return 'Too many requests. Please wait before trying again.';
  }
  if (['otp_expired', 'invalid_otp', 'otp_disabled'].includes(code)) {
    return 'The code could not be verified. Check the digits or request a new code.';
  }
  if (code === 'email_address_not_authorized') {
    return 'This development sender cannot deliver to that address. Use the authorized test address.';
  }
  if (code === 'email_not_confirmed') return 'Confirm your email address before signing in.';
  if (code === 'weak_password') return 'Choose a stronger password of at least 10 characters.';
  if (code === 'same_password') return 'Choose a password different from your old password, then request a fresh code.';
  if (operation === 'login') return 'Could not sign in. Check your email and password, or try again when connected.';
  if (operation === 'register') return 'Could not complete registration. Check your details and connection. If you already registered, sign in or reset your password.';
  if (operation === 'verify') return 'Verification failed. Check your inbox and use the latest code.';
  if (operation === 'request') return 'Could not send the request. Check your connection and try again later.';
  if (operation === 'reset') return 'Could not complete the password reset. If the code was used, request a fresh code and try again.';
  return 'Could not load or update your account. Please check your connection and try again.';
}
