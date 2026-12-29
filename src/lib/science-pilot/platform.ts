import type { PilotDB } from './platform-types';
// Non-native fallback for Expo web. Metro selects platform.native.ts on phones.
export async function database():Promise<PilotDB> { throw new Error('Native offline pilot only'); }
