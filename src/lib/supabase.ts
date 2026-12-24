import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createAuthFlows } from './auth-flow';
import { createSecureSessionStorage } from './session-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
// Do not instantiate a shared authenticated client during server rendering.
// Native sessions are encrypted; this first mobile patch intentionally keeps
// web sessions in memory instead of persisting credentials in browser storage.
const inBrowser = Platform.OS === 'web' && typeof window !== 'undefined';
const native = Platform.OS !== 'web';

function validConfiguration() {
  if (!url || !key?.startsWith('sb_publishable_') || key.includes('REPLACE_ME')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0 &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash;
  } catch { return false; }
}

function buildClient() {
  if (!validConfiguration() || (!native && !inBrowser)) return null;
  try {
    return createClient(url!, key!, {
      auth: {
        storageKey: 'prepnaija-mobile-auth-v1',
        ...(native ? { storage: createSecureSessionStorage(SecureStore) } : {}),
        persistSession: native,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  } catch {
    // Misconfigured Auth must not prevent the offline utilities from opening.
    return null;
  }
}
export const supabase = buildClient();
export const authConfigured = validConfiguration() && (Boolean(supabase) || (!native && !inBrowser));

export const authFlows = supabase
  ? createAuthFlows(supabase, () =>
      createClient(url!, key!, {
        auth: {
          storageKey: 'prepnaija-recovery-isolated-v1',
          flowType: 'implicit',
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }),
    )
  : null;
