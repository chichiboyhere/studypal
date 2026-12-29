// Preserve the internal ScienceSubject name for existing imports; the contract
// now covers all eight image-capable subjects outside English and Mathematics.
export const SCIENCE_SUBJECTS = ['physics', 'chemistry', 'biology', 'economics', 'commerce', 'government', 'englishlit', 'crk'] as const;
export type ScienceSubject = typeof SCIENCE_SUBJECTS[number];
export const ADDITIONAL_SUBJECTS = ['biology', 'economics', 'commerce', 'government', 'englishlit', 'crk'] as const;
export const SCIENCE_LABELS:Record<ScienceSubject,string>={'physics': 'Physics', 'chemistry': 'Chemistry', 'biology': 'Biology', 'economics': 'Economics', 'commerce': 'Commerce', 'government': 'Government', 'englishlit': 'Literature-in-English', 'crk': 'Christian Religious Knowledge'};
export function isScienceSubject(value:unknown):value is ScienceSubject {
  return typeof value==='string' && (SCIENCE_SUBJECTS as readonly string[]).includes(value);
}
export function isAdditionalSubject(value:ScienceSubject):boolean {
  return (ADDITIONAL_SUBJECTS as readonly string[]).includes(value);
}
