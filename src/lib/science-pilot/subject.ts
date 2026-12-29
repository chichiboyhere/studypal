export type ScienceSubject = 'physics' | 'chemistry';
export const SCIENCE_SUBJECTS = ['physics','chemistry'] as const;
export const SCIENCE_LABELS:Record<ScienceSubject,string>={physics:'Physics',chemistry:'Chemistry'};
export function isScienceSubject(value:unknown):value is ScienceSubject {
  return value==='physics'||value==='chemistry';
}
