import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import { authErrorMessage } from '../../lib/auth-errors';
import { authFlows, supabase } from '../../lib/supabase';
import { AccountHeading, AccountPage, Button, Field, Notice, Panel, styles } from './AccountUI';

import AcademicProfile from './AcademicProfile';
import { confirmLearningProfile, type LearningScope } from '../../utils/storage';

type AccountProfile = {
  id: string;
  display_name: string;
  role: 'student' | 'tutor' | 'admin';
};

export default function SignedInAccount({ session, scope }: { session: Session; scope: LearningScope }) {
  const id = session.user.id;
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [load, setLoad] = useState(true);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const submitLock = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoad(true);
    setProfile(null);
    setError('');
    setEditing(false);
    setNotice('');
    async function fetchProfile() {
      try {
        if (!supabase) throw new Error('Not configured');
        const { data, error } = await supabase.from('profiles')
          .select('id,display_name,role').eq('id', id).maybeSingle();
        if (!active) return;
        if (error || !data || data.id !== id) throw new Error('Profile unavailable');
        confirmLearningProfile(scope, data.display_name);
        setProfile(data as AccountProfile);
        setName(data.display_name);
      } catch {
        if (active) setError('Your account profile could not be loaded. Connect to the internet and try again.');
      } finally {
        if (active) setLoad(false);
      }
    }
    void fetchProfile();
    return () => { active = false; };
  }, [id, reload, scope]);

  async function saveName() {
    if (!supabase || !profile || profile.id !== id || submitLock.current) return;
    const clean = name.trim();
    if (!clean || Array.from(clean).length > 80 || /[\x00-\x1f\x7f-\x9f]/.test(clean)) {
      setError('Enter a display name of 1 to 80 characters.');
      return;
    }
    submitLock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { data, error } = await supabase.from('profiles')
        .update({ display_name: clean }).eq('id', id)
        .select('id,display_name,role').single();
      if (error || data?.id !== id) throw error ?? new Error('Incorrect profile');
      confirmLearningProfile(scope, data.display_name);
      setProfile(data as AccountProfile);
      setName(data.display_name);
      setEditing(false);
      setNotice('Display name updated.');
    } catch (err) {
      setError(authErrorMessage(err, 'profile'));
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (!authFlows || submitLock.current) return;
    submitLock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await authFlows.signOut();
    } catch {
      setError('Sign out could not be fully confirmed. Reconnect and try again before sharing this device.');
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }

  return (
    <AccountPage>
      <AccountHeading title="Your account" subtitle="Manage your PrepNaija account." icon="person-circle-outline" />
      <Panel>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{profile?.display_name?.charAt(0)?.toUpperCase() || '?'}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.sectionTitle}>{profile?.display_name ?? 'Your account'}</Text>
            <Text style={styles.muted}>{session.user.email}</Text>
            {profile ? <Text style={styles.verified}>Email verified</Text> :
              <Text style={styles.muted}>Signed-in session — profile not checked</Text>}
          </View>
        </View>
        {load ? <ActivityIndicator color={COLORS.primary} /> : null}
        {error ? <Notice text={error} error /> : null}
        {notice ? <Notice text={notice} /> : null}
        {!load && !profile ? <Button title="Retry profile" secondary disabled={busy}
          onPress={() => setReload((n) => n + 1)} /> : null}
        {profile && (editing ? <>
          <Field label="Display name" value={name} onChangeText={setName} maxLength={80}
            autoCapitalize="words" editable={!busy} />
          <Button title="Save display name" onPress={() => void saveName()} busy={busy} />
          <Button title="Cancel" secondary disabled={busy} onPress={() => {
            setEditing(false); setName(profile.display_name); setError('');
          }} />
        </> : <Button title="Edit display name" secondary onPress={() => setEditing(true)} disabled={busy} />)}
        <Button title="Sign out" danger onPress={() => void signOut()} busy={busy} />
      </Panel>
      <AcademicProfile scope={scope} />
    </AccountPage>
  );
}
