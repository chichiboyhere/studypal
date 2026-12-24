import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { COLORS } from '../../constants/theme';
import { DEPARTMENTS, PRESETS, SUBJECTS } from '../../lib/learning-store';
import { captureLearningScope, getLearningPreferences, getMultiplicationRecords, saveLearningPreferences,
  type LearningPreferences, type LearningScope, type MultiplicationRecord, type Department, type SubjectId } from '../../utils/storage';
import { Button, Field, Notice, Panel, styles } from './AccountUI';

const initialSubjects: SubjectId[] = ['english', ...PRESETS.Science];

export default function AcademicProfile({ scope }: { scope: LearningScope }) {
  const [saved, setSaved] = useState<LearningPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [department, setDepartment] = useState<Department>('Science');
  const [subjects, setSubjects] = useState<SubjectId[]>(initialSubjects);
  const [target, setTarget] = useState('300');
  const [nickname, setNickname] = useState('');
  const [course, setCourse] = useState('');
  const [school, setSchool] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [records, setRecords] = useState<MultiplicationRecord[]>([]);
  const [historyError, setHistoryError] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  function fill(p: LearningPreferences | null) {
    setDepartment(p?.department ?? 'Science');
    setSubjects(p?.subjectIds ?? initialSubjects);
    setTarget(String(p?.targetScore ?? 300));
    setNickname(p?.nickname ?? '');
    setCourse(p?.preferredCourse ?? '');
    setSchool(p?.preferredSchool ?? '');
  }
  useEffect(() => {
    let active = true;
    setLoading(true); setFailed(false); setError('');
    getLearningPreferences(scope).then(p => {
      if (!active) return;
      setSaved(p); fill(p); setEditing(!p);
    }).catch(() => {
      if (active) { setFailed(true); setError('Could not read your saved preferences. Try again before making changes.'); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope, retry]);
  useFocusEffect(useCallback(() => {
    let active = true;
    setHistoryError(false); setHistoryLoading(true);
    getMultiplicationRecords(scope).then(rows => { if (active) setRecords(rows); })
      .catch(() => { if (active) setHistoryError(true); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [scope]));
  function chooseSubject(id: SubjectId) {
    if (id === 'english' || busy) return;
    setError('');
    setSubjects(old => old.includes(id) ? old.filter(s => s !== id) : old.length < 4 ? [...old, id] : old);
  }
  async function save() {
    if (saving.current || captureLearningScope() !== scope) return;
    setError('');
    if (!/^\d+$/.test(target.trim())) { setError('Enter a whole-number target score from 100 to 400.'); return; }
    saving.current = true; setBusy(true);
    try {
      const p = await saveLearningPreferences(scope, { department, subjectIds: subjects, targetScore: Number(target),
        nickname, preferredCourse: course, preferredSchool: school });
      if (captureLearningScope() !== scope) return;
      setSaved(p); setEditing(false); fill(p);
    } catch (err) {
      if (captureLearningScope() === scope) setError(err instanceof Error ? err.message : 'Could not save preferences.');
    } finally { saving.current = false; if (captureLearningScope() === scope) setBusy(false); }
  }
  return <>
    <Panel>
      <Text style={styles.sectionTitle}>Academic profile</Text>
      <Text style={styles.muted}>JAMB UTME · Your study goals and subject choices are saved on this device for your account.</Text>
      {loading ? <ActivityIndicator color={COLORS.primary} /> : failed ? <>
        <Notice text={error} error /><Button title="Retry" onPress={() => setRetry(n => n + 1)} secondary />
      </> : editing ? <>
        <Text style={styles.label}>Department</Text>
        <View style={local.chips}>{DEPARTMENTS.map(d => <Pressable key={d} accessibilityRole="button"
          accessibilityState={{ selected: department === d, disabled: busy }} disabled={busy}
          onPress={() => { setDepartment(d); setSubjects(['english', ...PRESETS[d]]); setError(''); }}
          style={[local.chip, department === d && local.selected]}>
          <Text style={[local.chipText, department === d && local.selectedText]}>{d}</Text>
        </Pressable>)}</View>
        <Text style={styles.label}>Subjects ({subjects.length - 1}/3 electives)</Text>
        <Text style={styles.muted}>English is compulsory. Department suggestions can be changed to suit your course.</Text>
        <View style={local.chips}>{(Object.keys(SUBJECTS) as SubjectId[]).map(id => {
          const selected = subjects.includes(id);
          const disabled = id === 'english' || busy || (!selected && subjects.length === 4);
          return <Pressable key={id} disabled={disabled} accessibilityRole="button"
            accessibilityState={{ selected, disabled }} onPress={() => chooseSubject(id)}
            style={[local.chip, selected && local.selected, disabled && !selected && { opacity: 0.45 }]}>
            <Text style={[local.chipText, selected && local.selectedText]}>{SUBJECTS[id]}{id === 'english' ? ' ✓' : ''}</Text>
          </Pressable>;
        })}</View>
        <Field label="Target UTME score (out of 400)" value={target} onChangeText={setTarget} keyboardType="number-pad" maxLength={3} editable={!busy}/>
        <Field label="Preferred course (optional)" value={course} onChangeText={setCourse} autoCapitalize="words" maxLength={100} editable={!busy}/>
        <Field label="Preferred institution (optional)" value={school} onChangeText={setSchool} autoCapitalize="words" maxLength={100} editable={!busy}/>
        <Field label="Nickname (optional)" value={nickname} onChangeText={setNickname} maxLength={40} editable={!busy}/>
        {error ? <Notice text={error} error /> : null}
        <Button title="Save study profile" onPress={() => void save()} busy={busy} disabled={subjects.length !== 4}/>
        {saved ? <Button title="Cancel" secondary disabled={busy} onPress={() => { fill(saved); setEditing(false); setError(''); }} /> : null}
      </> : saved ? <>
        <View style={local.target}><Text style={styles.muted}>Target UTME score</Text>
          <Text style={local.targetText}>{saved.targetScore}<Text style={styles.muted}> / 400</Text></Text></View>
        <Text style={styles.label}>{saved.department} · Selected subjects</Text>
        <View style={local.chips}>{saved.subjectIds.map(id => <View key={id} style={local.chip}><Text style={local.chipText}>{SUBJECTS[id]}</Text></View>)}</View>
        {saved.nickname ? <Text style={styles.muted}>Nickname: {saved.nickname}</Text> : null}
        {saved.preferredCourse ? <Text style={styles.muted}>Course: {saved.preferredCourse}</Text> : null}
        {saved.preferredSchool ? <Text style={styles.muted}>Institution: {saved.preferredSchool}</Text> : null}
        <Button title="Edit study profile" secondary onPress={() => { fill(saved); setEditing(true); }}/>
      </> : null}
    </Panel>
    <Panel>
      <Text style={styles.sectionTitle}>Multiplication performance</Text>
      <Text style={styles.muted}>Your most recent 100 drills on this device. Guest attempts are kept separately.</Text>
      {historyLoading ? <ActivityIndicator color={COLORS.primary} /> : historyError ? <Notice text="Could not load drill history. Reopen this tab to retry." error /> : <>
        <View style={local.stats}>
          {[
            ['Drills', String(records.length)],
            ['Best score', records.length ? String(Math.max(...records.map(r => r.score))) : '—'],
            ['Avg. accuracy', records.length ? Math.round(records.reduce((n,r) => n+r.accuracy,0)/records.length)+'%' : '—'],
          ].map(([label, value]) => <View key={label} style={local.stat}><Text style={local.statValue}>{value}</Text><Text style={local.statLabel}>{label}</Text></View>)}
        </View>
        {!records.length ? <Text style={styles.muted}>Play the free multiplication game in Utils to build your history.</Text> : null}
      </>}
    </Panel>
    <Panel>
      <Text style={styles.sectionTitle}>Free plan</Text>
      <Text style={styles.muted}>Offline utilities remain free. Subject selections are study preferences, not paid activations. Premium purchases and the online leaderboard are not enabled yet.</Text>
    </Panel>
  </>;
}
const local = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderColor: COLORS.border, borderWidth: 1, borderRadius: 10, backgroundColor: COLORS.background, paddingHorizontal: 12, paddingVertical: 10 },
  selected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  selectedText: { color: '#fff' },
  target: { padding: 16, backgroundColor: COLORS.primaryLight, borderRadius: 12, gap: 6 },
  targetText: { color: COLORS.primary, fontSize: 36, fontWeight: '800' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flex: 1, minWidth: 78, padding: 12, backgroundColor: COLORS.background, borderRadius: 10, alignItems: 'center', gap: 4 },
  statValue: { color: COLORS.primary, fontSize: 20, fontWeight: '800' },
  statLabel: { color: COLORS.muted, fontSize: 11, textAlign: 'center' },
});
