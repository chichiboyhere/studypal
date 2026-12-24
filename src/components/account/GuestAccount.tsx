import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { authErrorMessage, errorCode } from '../../lib/auth-errors';
import { authFlows } from '../../lib/supabase';
import { AccountHeading, AccountPage, Button, Field, Notice, Panel, TextAction, styles } from './AccountUI';

type Step = 'login' | 'register' | 'verify' | 'forgot' | 'reset';

export default function GuestAccount() {
  const [step, setStep] = useState<Step>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  function go(next: Step, message = '') {
    setStep(next);
    setPassword('');
    setConfirmPassword('');
    setCode('');
    setError('');
    setNotice(message);
  }

  function startCooldown() {
    const stamp = Date.now();
    setNow(stamp);
    setResendAt(stamp + 60_000);
  }

  async function submit() {
    if (!authFlows || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      switch (step) {
        case 'login':
          await authFlows.signIn(email, password);
          setPassword('');
          break; // provider event switches Profile to the signed-in view
        case 'register': {
          const result = await authFlows.register({
            displayName: name, email, confirmEmail, password, confirmPassword,
          });
          setEmail(result.email);
          go('verify', 'If a confirmation is required, the code will arrive at this email address.');
          startCooldown();
          break;
        }
        case 'verify':
          await authFlows.confirmRegistration(email, code);
          setCode('');
          break;
        case 'forgot': {
          const result = await authFlows.requestPasswordReset(email);
          setEmail(result.email);
          go('reset', result.message);
          startCooldown();
          break;
        }
        case 'reset': {
          const result = await authFlows.resetPassword(email, code, password, confirmPassword);
          go('login', result.allRefreshTokensRevoked
            ? 'Password reset successfully. Sign in with your new password.'
            : 'Password changed. Other sessions may remain active until they expire. Sign in with your new password.');
          break;
        }
      }
    } catch (err) {
      if (step === 'login' && errorCode(err) === 'email_not_confirmed') {
        setEmail(email.trim().toLowerCase());
        go('verify', 'Use the code from your signup email or request a new one.');
      } else {
        setError(authErrorMessage(err, step === 'forgot' ? 'request' : step));
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function resend() {
    if (!authFlows || submitting.current || Date.now() < resendAt) return;
    if (step !== 'verify' && step !== 'reset') return;
    submitting.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (step === 'verify') await authFlows.resendConfirmation(email);
      else await authFlows.requestPasswordReset(email);
      setCode('');
      setNotice('If the address is eligible, a new code will arrive shortly. Use the latest email.');
      startCooldown();
    } catch (err) {
      setError(authErrorMessage(err, 'request'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const info = {
    login: ['Welcome back', 'Sign in to your PrepNaija account.', 'log-in-outline', 'Sign in'],
    register: ['Create your account', 'Confirm your email before your student account is activated.', 'person-add-outline', 'Create account'],
    verify: ['Verify your email', 'Enter the six-digit code sent to your email address.', 'mail-unread-outline', 'Verify email'],
    forgot: ['Forgot password?', 'We will send a recovery code if an account exists.', 'lock-closed-outline', 'Send recovery code'],
    reset: ['Choose a new password', 'Enter the recovery code and your new password.', 'key-outline', 'Reset password'],
  } as const;
  const [title, subtitle, icon, label] = info[step];
  const codeStep = step === 'verify' || step === 'reset';
  const newPassword = step === 'register' || step === 'reset';
  const showPassword = step === 'login' || newPassword;

  return (
    <AccountPage>
      <AccountHeading title={title} subtitle={subtitle} icon={icon} />
      <Panel key={step}>
        {notice ? <Notice text={notice} /> : null}
        {error ? <Notice text={error} error /> : null}
        {step === 'register' && (
          <Field label="Display name" value={name} onChangeText={setName}
            placeholder="e.g. Chidinma" autoCapitalize="words" maxLength={80} editable={!busy} />
        )}
        {codeStep ? <Text style={styles.sectionTitle}>{email}</Text> : (
          <Field label="Email address" value={email} onChangeText={setEmail}
            placeholder="you@example.com" keyboardType="email-address" autoComplete="email" editable={!busy} />
        )}
        {step === 'register' && (
          <Field label="Confirm email address" value={confirmEmail} onChangeText={setConfirmEmail}
            placeholder="Enter email again" keyboardType="email-address" editable={!busy} />
        )}
        {codeStep && (
          <Field label="Six-digit code" value={code}
            onChangeText={(value) => setCode(value.replace(/[^0-9]/g, '').slice(0, 6))}
            placeholder="000000" keyboardType="number-pad" textContentType="oneTimeCode"
            maxLength={6} editable={!busy} style={{ fontSize: 22, letterSpacing: 5, fontVariant: ['tabular-nums'] }} />
        )}
        {showPassword && (
          <Field label={step === 'reset' ? 'New password' : 'Password'} password
            value={password} onChangeText={setPassword} placeholder={newPassword ? 'At least 10 characters' : 'Your password'}
            autoComplete={newPassword ? 'new-password' : 'current-password'} editable={!busy} />
        )}
        {newPassword && (
          <Field label="Confirm password" password value={confirmPassword} onChangeText={setConfirmPassword}
            placeholder="Re-enter your password" autoComplete="new-password" editable={!busy} />
        )}
        <Button title={label} onPress={() => void submit()} busy={busy} disabled={codeStep && code.length !== 6} />
        {step === 'login' && <>
          <TextAction title="Forgot password?" onPress={() => go('forgot')} disabled={busy} />
          <Button title="Create an account" secondary onPress={() => go('register')} disabled={busy} />
          <TextAction title="Already have a verification code?" onPress={() => {
            if (!email.trim()) { setError('Enter your email address first.'); return; }
            setEmail(email.trim().toLowerCase());
            go('verify');
          }} disabled={busy} />
        </>}
        {codeStep && <>
          <TextAction title={secondsLeft ? `Resend code in ${secondsLeft}s` : 'Resend code'}
            onPress={() => void resend()} disabled={busy || secondsLeft > 0} />
          <TextAction title="Change email address" onPress={() => go(step === 'verify' ? 'register' : 'forgot')} disabled={busy} />
        </>}
        {step !== 'login' && <TextAction title="Back to sign in" onPress={() => go('login')} disabled={busy} />}
      </Panel>
      <Text style={styles.muted}>The offline utilities remain available without an account.</Text>
    </AccountPage>
  );
}
