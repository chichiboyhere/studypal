// Route-independent PrepNaija auth functions. Keep the normal Supabase client
// persistent; the recovery factory MUST create an isolated, nonpersistent client.
// No credential logging, admin API, service key, or entitlement writes.
import type { SupabaseClient } from '@supabase/supabase-js';

export const MIN_PASSWORD_LENGTH = 10;

function emailAddress(value: string): string {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address.');
  }
  return email;
}

function nameValue(value: string): string {
  const name = value.trim();
  if (!name || Array.from(name).length > 80 || /[\x00-\x1f\x7f-\x9f]/.test(name)) {
    throw new Error('Enter a display name of 1 to 80 characters.');
  }
  return name;
}

function passwordValue(password: string, confirmation: string): string {
  // Do not trim passwords; confirmation must match exactly.
  const points = Array.from(password);
  const bytes = points.reduce((n, s) => {
    const c = s.codePointAt(0)!;
    return n + (c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4);
  }, 0);
  if (points.length < MIN_PASSWORD_LENGTH || bytes > 72) {
    throw new Error('Use at least 10 characters and at most 72 UTF-8 bytes.');
  }
  if (password !== confirmation) throw new Error('Passwords do not match.');
  return password;
}

function emailCode(value: string): string {
  const token = value.trim();
  if (!/^\d{6}$/.test(token)) throw new Error('Enter the six-digit email code.');
  return token;
}

export type RegistrationInput = {
  displayName: string;
  email: string;
  confirmEmail: string;
  password: string;
  confirmPassword: string;
};

export function createAuthFlows(
  main: SupabaseClient,
  newRecoveryClient: () => SupabaseClient,
) {
  function recoveryClient(): SupabaseClient {
    const client = newRecoveryClient();
    if (client === main) throw new Error('Recovery requires an isolated client.');
    return client;
  }

  async function requireVerifiedIdentity(user: { email?: string; email_confirmed_at?: string } | null,
    email: string) {
    if (!user?.email_confirmed_at || user.email?.toLowerCase() !== email) {
      await main.auth.signOut({ scope: 'local' });
      throw new Error('Email verification is required. Please check your email.');
    }
  }

  return {
    async register(input: RegistrationInput) {
      const email = emailAddress(input.email);
      if (email !== emailAddress(input.confirmEmail)) {
        throw new Error('Email addresses do not match.');
      }
      const password = passwordValue(input.password, input.confirmPassword);
      const displayName = nameValue(input.displayName);
      const { data, error } = await main.auth.signUp({
        email, password, options: { data: { display_name: displayName } },
      });
      if (error) throw error;
      // A session here indicates a configuration which allows immediate login.
      // Dashboard confirmation MUST be enabled; fail loudly if not.
      if (data.session) {
        await main.auth.signOut({ scope: 'local' });
        throw new Error('Email confirmation is not enabled. Contact support.');
      }
      // Do not infer whether an account already exists from the signUp response.
      return { email, status: 'verification_required' as const };
    },

    async resendConfirmation(value: string) {
      const email = emailAddress(value);
      const { error } = await main.auth.resend({ type: 'signup', email });
      if (error) throw error;
    },

    async confirmRegistration(value: string, code: string) {
      const email = emailAddress(value);
      const { data, error } = await main.auth.verifyOtp({
        email, token: emailCode(code), type: 'email',
      });
      if (error) throw error;
      if (!data.session) throw new Error('Verification did not create a session. Please try again.');
      await requireVerifiedIdentity(data.user, email);
      return data.session;
    },

    async signIn(value: string, password: string) {
      const email = emailAddress(value);
      if (!password) throw new Error('Enter your password.');
      const { data, error } = await main.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.session) throw new Error('No session was returned.');
      await requireVerifiedIdentity(data.user, email);
      return data.session;
    },

    async requestPasswordReset(value: string) {
      const email = emailAddress(value);
      const client = recoveryClient();
      const { error } = await client.auth.resetPasswordForEmail(email);
      if (error) throw error;
      // The UI must use identical wording whether or not an account exists.
      return { email, message: 'If an account exists, a reset code will be sent to this address.' };
    },

    // One submit action with six-digit code + new password + confirmation.
    // No recovery session is saved to disk or passed to the main route guard.
    async resetPassword(value: string, code: string, password: string, confirmation: string) {
      const email = emailAddress(value);
      const token = emailCode(code);
      const newPassword = passwordValue(password, confirmation);
      const client = recoveryClient();
      try {
        const { data, error } = await client.auth.verifyOtp({ email, token, type: 'recovery' });
        if (error) throw error;
        if (!data.session || !data.user?.email_confirmed_at || data.user.email?.toLowerCase() !== email) {
          throw new Error('Could not verify the recovery code.');
        }
        const update = await client.auth.updateUser({ password: newPassword });
        if (update.error) throw update.error;

        // Password change has succeeded even if session revocation later fails.
        // Report this separately, since the user must not retry a consumed code.
        let allRefreshTokensRevoked = false;
        try {
          const logout = await client.auth.signOut({ scope: 'global' });
          allRefreshTokensRevoked = !logout.error;
        } catch {
          // The password has already changed; allow explicit fresh sign-in.
        }
        return { passwordChanged: true as const, allRefreshTokensRevoked };
      } finally {
        // Best-effort local cleanup; factory must not persist recovery tokens.
        try { await client.auth.signOut({ scope: 'local' }); } catch { /* no persistent session */ }
      }
    },

    async signOut() {
      const { error } = await main.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
  };
}
