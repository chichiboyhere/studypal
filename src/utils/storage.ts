// Same import path as the original StudyPal storage.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLearningStore, type ActiveIdentity } from '../lib/learning-store';
export type { Department, ExamTrack, StudentProfile, MultiplicationRecord, DrillInput,
  LearningPreferences, PreferenceInput, LearningScope, SubjectId } from '../lib/learning-store';

const local = createLearningStore(AsyncStorage);

// Called only by AuthProvider on session changes. No account ID comes from UI input.
export const activateLearningIdentity = (identity: ActiveIdentity | null) => local.activate(identity);
export const captureLearningScope = local.captureScope;
export const confirmLearningProfile = local.confirmProfile;
export const getLearningPreferences = local.prefs;
export const saveLearningPreferences = local.savePrefs;
export const clearLearningPreferences = local.clearPrefs;

// Original calls without a scope remain DEVICE history only. New account-aware
// game must capture a scope at drill start, and pass it through to completion.
export const saveMultiplicationRecord = local.saveDrill;
export const getMultiplicationRecords = local.getDrills;
export const clearMultiplicationRecords = local.clearDrills;

// Compatibility only for the existing Past Qs / Notes / CBT prototypes.
// The old shared profile key is not returned or automatically migrated.
export const getStudentProfile = local.legacyProfile;
export const saveStudentProfile = local.saveLegacyProfile;
export const clearStudentProfile = local.clearLegacyProfile;
