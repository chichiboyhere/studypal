# PrepNaija / StudyPal — mobile authentication and learning profile v2

Cumulative replacement for prepnaija_mobile_auth_v1.zip, tailored to the supplied Expo 58, React Native, TypeScript, src/app and blue academic theme. Apply directly whether or not you have installed v1. This is a development checkpoint, not a release. No SQL or database import is required for this patch.

## What is included

- Account creation, repeated email/password validation, six-digit email confirmation, login, password recovery, native session persistence and display-name editing (Supabase Auth). Recovery uses an isolated, nonpersistent client.
- Original study goals: three electives plus mandatory English, department suggestions, UTME target score, optional course/institution/nickname. Subject IDs match all ten production taxonomy files. UTME only; subjects can be edited, and are not paid activations.
- The multiplication game's original setup, times/tables, questions, skip/submit controls, streak, breakdown, local score history, and blue/green design. Guest users can still practise. Account-associated history is isolated by Auth UUID. The timer uses an elapsed-time deadline (including time in the background); early end uses actual elapsed time, and the result cannot be automatically submitted to a leaderboard.
- A local account-specific academic profile and performance dashboard; each scope has its own recent 100 drills. Old guest history stays with the device, never silently assigned to a student. Old single-profile storage is left untouched; users re-enter their academic preferences when signing in. Phone is not collected. The original profile UI is retained as reference/profile.local-prototype.tsx.txt outside the router.
- No payment integration, online leaderboards, cloud preference or drill sync, content downloads, or publication. No local isPremium/emailVerified flags authorize real access. AsyncStorage preferences and drill history are local development data, not encrypted secrets; this is account separation in the application, not device-level encryption. Native Auth tokens use OS-backed SecureStore. Web sessions are memory-only in this checkpoint.

## 1. Apply to the correct project

Stop Expo (Ctrl+C). Back up or commit your StudyPal mobile app, including the original four files below. Extract the ZIP into a temporary directory, then merge its src folder into StudyPal's root (NOT prepnaija-data).

This adds src/lib/, src/providers/, src/components/account/, and replaces these four files:
- src/app/_layout.tsx
- src/app/(tabs)/profile.tsx
- src/app/utils/multiplication-game.tsx
- src/utils/storage.ts

Keep your existing src/app/(tabs)/_layout.tsx unchanged, your five tabs, all twelve utility routes and the other eleven utility implementations, theme, app.json and package.json. Do not rename the project yet. The app-facing account UI says PrepNaija; the installed project retains StudyPal's existing app identifiers and icons. The reference, tests and README can be kept outside the app directory. Do not copy the earlier Python data project's mobile/lib code into Expo Router.

For other prototype screens, existing exported storage functions remain available, but a no-argument multiplication history call returns unassigned DEVICE scores only. Any student-specific screen should pass the scope from useAuth(). getStudentProfile() returns account-scoped preferences projected to the old shape, or null. It is not an authorization mechanism. Other screens that call these APIs have not been inspected and must be checked before production.

## 2. Dependencies and plugin

In PowerShell in the StudyPal root (skip the install if you already did it for v1):

```powershell
npx expo install @supabase/supabase-js react-native-url-polyfill expo-secure-store
```

Add "expo-secure-store" to the existing expo.plugins array in app.json if not already present. Keep the existing expo-router and splash-screen entries. Do not overwrite app.json. Do not deliberately upgrade unrelated packages. Rebuild a custom native development client if it lacks the new native module.

## 3. Public client configuration

In StudyPal's root create or merge .env (use your PrepNaija-dev project's public URL and publishable key from Supabase Connect / API Keys, not the data pipeline .env):

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

The example file is only a template. Never include a database password, Resend key, service-role key or sb_secret key in this client file. EXPO_PUBLIC variables are bundled into the app. Do not post credentials in chat. Keep .env out of version control.

## 4. Type-check and launch

```powershell
npx tsc --noEmit
npx expo start --clear
```

Run on a physical Android/iOS device with Expo Go or your compatible development build. Send precise compiler errors if the check fails; do not bypass them. The full app and Expo SDK dependencies were not available here, so these native/device and full project tests are not yet verified.

## 5. Acceptance test

Use a single test account first. Resend's onboarding@resend.dev test sending domain restricts recipients to the account owner's email; verify an owned sending domain before other test recipients. You configured the code-based email templates, six-digit token and 900-second expiry. Keep mandatory email confirmation on.

1. As a guest, open all five tabs and the free utilities. Complete a multiplication drill and confirm guest history is visible.
2. Open Profile → Create an account. Enter the same email twice and a matching password at least 10 characters long. Try a mismatch: no request should be issued. Use your own test email, not a real student's.
3. Before verification, inspect Authentication > Users. Login should not activate an unconfirmed account, and the profile should not yet be provisioned. Enter the latest six-digit email code (never share it). On successful verification check the display name and email.
4. In the Supabase SQL editor execute the existing database/006_auth_report.sql from the DATA project. Confirm one verified account/profile and confirmed_without_profile=0. The staged corpus and publication count should remain unchanged.
5. Save study profile. Try selecting Science, then replace one elective; confirm only three electives plus English are selected. Save target, preferred course/institution if desired. Edit preferences, cancel, then reopen to confirm the saved selections persist.
6. Go to Utils → Multiplication Speed Drill, complete an account drill. Check Profile performance now includes that drill but not the guest attempt. End a second drill early and confirm its elapsed time and speed match the time actually spent. Test full time, skip, wrong answers, replay.
7. Close/reopen the native app. Confirm restored session and preferences. Edit the display name, then sign out. Verify no account preferences/drills appear in the guest experience; old guest drill still exists. Sign into the same account and check its scores are restored. After a verified sending domain is ready, use a second distinct test account on the same device to check isolation. A drill interrupted by account change is abandoned, not assigned to the new account.
8. Forgot password: request the recovery code and enter it with matching new password (at least 10 characters). Wrong/expired code must not change password. After recovery go to login; old password fails, new password succeeds. Note the distinction between restored-session display and a live database profile check.
9. Confirm the free plan cannot set premium or submit leaderboard scores. Nothing in this checkpoint publishes questions. If sign-out/session storage fails, do not share the device while data might remain accessible: reconnect and retry.

Observe mail cooldown and quotas; inspect Resend logs if delivery fails. If an OTP dashboard switch appears to block an operation, report the exact error; do not disable confirmation.

## 6. Local automated tests

The 36 tests in this ZIP passed under Node 24 in the development workspace. They test helper logic with in-memory/mock native storage and auth clients, including distinct accounts, stale asynchronous operations, history preservation, validation, early-end metrics and forced non-eligibility for the leaderboard. These are not end-to-end Supabase, native storage, rendering or UI tests. Native build and live signup/recovery remain the next acceptance gate.

From the extracted patch root with Node 24:
```powershell
node --test tests/prepnaija-auth-flow.test.mjs tests/prepnaija-session-storage.test.mjs tests/prepnaija-learning-store.test.mjs
```

## 7. Follow-up

Once actual Auth and the isolated learning profile work on your device, review any other routes still using getStudentProfile or local entitlement flags. Then build server-managed subject activations, free English access, payment verification, question publication and versioned offline subject-pack downloads. Cloud sync and the competitive leaderboard need separate server-side validation; a device-local practice score is not proof of a competitive result.
