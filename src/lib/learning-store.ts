// Pure local-learning storage; no Supabase or native dependencies in this module.
// Account scoping is a device-privacy boundary, not paid-content authorization.
export const SUBJECTS = {
  english: 'Use of English',
  mathematics: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  economics: 'Economics',
  commerce: 'Commerce',
  government: 'Government',
  crk: 'CRK',
  englishlit: 'Literature-in-English',
} as const;
export type SubjectId = keyof typeof SUBJECTS;
export type Department = 'Science' | 'Art' | 'Commercial';
export type ExamTrack = 'JAMB UTME' | 'WAEC CB-WASSCE';
export const DEPARTMENTS: Department[] = ['Science', 'Art', 'Commercial'];
export const PRESETS: Record<Department, SubjectId[]> = {
  Science: ['mathematics', 'physics', 'chemistry'],
  Art: ['englishlit', 'government', 'crk'],
  Commercial: ['mathematics', 'economics', 'commerce'],
};
export type PreferenceInput = {
  department: Department;
  subjectIds: SubjectId[];
  targetScore: number;
  nickname: string;
  preferredCourse: string;
  preferredSchool: string;
};
export type LearningPreferences = PreferenceInput & {
  version: 1;
  examTrack: 'JAMB UTME';
  updatedAt: string;
};
export interface MultiplicationRecord {
  id: string;
  tableLimit: number;
  timeLimit: number;
  score: number;
  attempted: number;
  accuracy: number;
  secPerQ: number | null;
  qPerMin: number;
  bestStreak: number;
  verdict: string;
  playedAt: string;
  synced: boolean;
  isGlobalEligible?: boolean;
  elapsedSeconds?: number;
  completed?: boolean;
}
export type DrillInput = Omit<MultiplicationRecord, 'id' | 'playedAt' | 'synced'>;
export interface StudentProfile {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  department: Department;
  subjects: string[];
  targetScore: number;
  preferredCourse: string;
  preferredSchool: string;
  examTrack: ExamTrack;
  emailVerified: boolean;
  synced: boolean;
  updatedAt: string;
  isPremium: boolean;
}
export type LearningScope = Readonly<{ accountId: string | null; generation: number }>;
export type ActiveIdentity = { id: string; email: string; displayName: string };
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}
const DEVICE_DRILLS = '@studypal_multiplication_logs';
const LEGACY_PROFILE = '@studypal_student_profile'; // deliberately never read/write/delete
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function labelToSubject(label: string): SubjectId | undefined {
  return (Object.keys(SUBJECTS) as SubjectId[]).find(id => SUBJECTS[id] === label);
}
function safeText(value: unknown, max: number): string {
  if (typeof value !== 'string' || Array.from(value.trim()).length > max || /[\x00-\x1f\x7f-\x9f]/.test(value)) {
    throw new Error('Invalid preference text.');
  }
  return value.trim();
}
export function validatePreferences(input: PreferenceInput): PreferenceInput {
  if (!DEPARTMENTS.includes(input.department)) throw new Error('Choose a department.');
  if (!Array.isArray(input.subjectIds) || input.subjectIds.length !== 4 || input.subjectIds[0] !== 'english'
      || new Set(input.subjectIds).size !== 4 || !input.subjectIds.every(id => Object.prototype.hasOwnProperty.call(SUBJECTS, id))) {
    throw new Error('Choose Use of English and exactly three different electives.');
  }
  if (!Number.isInteger(input.targetScore) || input.targetScore < 100 || input.targetScore > 400) {
    throw new Error('Choose a whole-number target from 100 to 400.');
  }
  // Intentionally whitelist fields; never persist phone/email, live identities,
  // entitlement/verification/sync flags or arbitrary input properties.
  return {
    department: input.department,
    subjectIds: [...input.subjectIds],
    targetScore: input.targetScore,
    nickname: safeText(input.nickname, 40),
    preferredCourse: safeText(input.preferredCourse, 100),
    preferredSchool: safeText(input.preferredSchool, 100),
  };
}
function normalizeDrill(input: DrillInput): DrillInput {
  const nonnegative = (v: number) => Number.isFinite(v) && v >= 0;
  const whole = (v: number) => Number.isInteger(v) && v >= 0;
  if (![input.tableLimit, input.timeLimit, input.score, input.attempted, input.bestStreak].every(whole)
      || input.tableLimit < 1 || input.timeLimit < 1 || input.score > input.attempted || input.bestStreak > input.score
      || !nonnegative(input.accuracy) || input.accuracy > 100 || !nonnegative(input.qPerMin)
      || (input.secPerQ !== null && !nonnegative(input.secPerQ))) throw new Error('Invalid drill result.');
  if (input.elapsedSeconds !== undefined && (!nonnegative(input.elapsedSeconds) || input.elapsedSeconds > input.timeLimit)) throw new Error('Invalid elapsed time.');
  if (input.completed !== undefined && typeof input.completed !== 'boolean') throw new Error('Invalid completion status.');
  return {
    ...(input.elapsedSeconds !== undefined ? { elapsedSeconds: input.elapsedSeconds } : {}),
    ...(input.completed !== undefined ? { completed: input.completed } : {}),
    tableLimit: input.tableLimit, timeLimit: input.timeLimit, score: input.score,
    attempted: input.attempted, accuracy: input.accuracy, secPerQ: input.secPerQ,
    qPerMin: input.qPerMin, bestStreak: input.bestStreak, verdict: safeText(input.verdict, 160),
    isGlobalEligible: false,
  };
}
export function createLearningStore(kv: KeyValueStore) {
  let scope: LearningScope = Object.freeze({ accountId: null, generation: 0 });
  let identity: ActiveIdentity | null = null;
  let confirmedProfile = false;
  let queue: Promise<unknown> = Promise.resolve();

  function activate(next: ActiveIdentity | null): LearningScope {
    if (next && !uuid.test(next.id)) throw new Error('Invalid account identifier.');
    if (scope.accountId !== (next?.id ?? null)) {
      scope = Object.freeze({ accountId: next?.id ?? null, generation: scope.generation + 1 });
      confirmedProfile = false;
    } else if (identity?.email !== next?.email) {
      confirmedProfile = false;
    }
    const keepVerifiedName = confirmedProfile && identity?.id === next?.id;
    identity = next ? { ...next, displayName: keepVerifiedName ? identity!.displayName : next.displayName } : null;
    return scope;
  }
  function assertActive(s: LearningScope) {
    if (s !== scope) throw new Error('The active account has changed. Please open this screen again.');
  }
  function accountKey(s: LearningScope, kind: string) {
    assertActive(s);
    if (!s.accountId) throw new Error('Sign in to save account preferences.');
    return `@prepnaija_v1_account_${s.accountId}_${kind}`;
  }
  function serial<T>(fn: () => Promise<T>): Promise<T> {
    const result = queue.then(fn, fn);
    queue = result.catch(() => undefined);
    return result;
  }
  function confirmProfile(s: LearningScope, displayName: string) {
    assertActive(s);
    if (!identity || !s.accountId) throw new Error('No active account.');
    identity = { ...identity, displayName: safeText(displayName, 80) || 'Student' };
    confirmedProfile = true;
  }
  async function prefs(s: LearningScope): Promise<LearningPreferences | null> {
    const key = accountKey(s, 'preferences');
    const raw = await kv.getItem(key);
    assertActive(s);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p.version !== 1 || p.examTrack !== 'JAMB UTME' || typeof p.updatedAt !== 'string' || !Number.isFinite(Date.parse(p.updatedAt))) {
      throw new Error('Invalid saved preferences.');
    }
    return { ...validatePreferences(p), version: 1, examTrack: 'JAMB UTME', updatedAt: p.updatedAt };
  }
  async function savePrefs(s: LearningScope, input: PreferenceInput): Promise<LearningPreferences> {
    const key = accountKey(s, 'preferences');
    const p: LearningPreferences = { ...validatePreferences(input), version: 1, examTrack: 'JAMB UTME', updatedAt: new Date().toISOString() };
    return serial(async () => {
      assertActive(s);
      await kv.setItem(key, JSON.stringify(p));
      assertActive(s);
      return p;
    });
  }
  function clearPrefs(s: LearningScope) {
    const key = accountKey(s, 'preferences');
    return serial(async () => { assertActive(s); await kv.removeItem(key); assertActive(s); });
  }

  // Explicit scope = per-account store, or captured guest scope.
  // Undefined = old unassigned device history, NEVER a student's private rows.
  function drillKey(s?: LearningScope) {
    if (s) assertActive(s);
    return s?.accountId ? accountKey(s, 'drills') : DEVICE_DRILLS;
  }
  async function readDrills(key: string): Promise<MultiplicationRecord[]> {
    const raw = await kv.getItem(key);
    if (!raw) return [];
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) throw new Error('Invalid saved drill history.');
    // Legacy device rows may have prototype sync/payment flags. Never grant
    // eligibility from them. Preserve old values on disk until a new write.
    return rows.map(row => {
      if (!row || typeof row.id !== 'string' || typeof row.playedAt !== 'string') throw new Error('Invalid saved drill result.');
      return { ...normalizeDrill(row), id: row.id, playedAt: row.playedAt, synced: false, isGlobalEligible: false };
    });
  }
  async function getDrills(s?: LearningScope) {
    const result = await readDrills(drillKey(s));
    if (s) assertActive(s);
    return result;
  }
  async function saveDrill(input: DrillInput, s?: LearningScope): Promise<MultiplicationRecord> {
    const key = drillKey(s);
    const record: MultiplicationRecord = {
      ...normalizeDrill(input), id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      playedAt: new Date().toISOString(), synced: false, isGlobalEligible: false,
    };
    return serial(async () => {
      if (s) assertActive(s);
      const previous = await readDrills(key);
      if (s) assertActive(s);
      await kv.setItem(key, JSON.stringify([record, ...previous].slice(0, 100)));
      if (s) assertActive(s);
      return record;
    });
  }
  function clearDrills(s?: LearningScope) {
    const key = drillKey(s);
    return serial(async () => {
      if (s) assertActive(s);
      await kv.removeItem(key);
      if (s) assertActive(s);
    });
  }
  function toLegacy(p: LearningPreferences, s: LearningScope): StudentProfile {
    assertActive(s);
    if (!identity) throw new Error('No active account.');
    return {
      fullName: identity.displayName || 'Student', email: identity.email, phone: '',
      username: p.nickname || 'Scholar', department: p.department,
      subjects: p.subjectIds.map(id => SUBJECTS[id]), targetScore: p.targetScore,
      preferredCourse: p.preferredCourse, preferredSchool: p.preferredSchool,
      examTrack: p.examTrack, emailVerified: confirmedProfile,
      // These remain compatibility flags, not authorization.
      isPremium: false, synced: false, updatedAt: p.updatedAt,
    };
  }
  async function legacyProfile(): Promise<StudentProfile | null> {
    const s = scope;
    if (!s.accountId) return null;
    const p = await prefs(s);
    return p ? toLegacy(p, s) : null;
  }
  async function saveLegacyProfile(input: Omit<StudentProfile, 'updatedAt'>): Promise<StudentProfile> {
    const s = scope;
    if (!identity || !s.accountId) throw new Error('Sign in to save your academic preferences.');
    if (input.email.trim().toLowerCase() !== identity.email.toLowerCase()) throw new Error('Profile identity must match the signed-in account.');
    if (input.examTrack !== 'JAMB UTME') throw new Error('UTME is the only supported exam track.');
    const ids = input.subjects.map(labelToSubject);
    if (ids.some(id => !id)) throw new Error('Unknown subject.');
    const p = await savePrefs(s, {
      department: input.department, subjectIds: ids as SubjectId[],
      nickname: input.username, targetScore: input.targetScore,
      preferredCourse: input.preferredCourse, preferredSchool: input.preferredSchool,
    });
    return toLegacy(p, s);
  }
  async function clearLegacyProfile() { if (scope.accountId) await clearPrefs(scope); }
  return {
    activate, captureScope: () => scope, confirmProfile, prefs, savePrefs, clearPrefs,
    getDrills, saveDrill, clearDrills, legacyProfile, saveLegacyProfile, clearLegacyProfile,
    legacyProfileKey: LEGACY_PROFILE,
  };
}
