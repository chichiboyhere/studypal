import type { PilotDB } from './platform-types';
// Non-native fallback for Expo web. Metro selects platform.native.ts on phones.
import type { ScienceSubject } from './subject';
export async function database(_subject:ScienceSubject):Promise<PilotDB> { throw new Error('Native offline pilot only'); }
