import { ActivityIndicator, Text } from 'react-native';
import { COLORS } from '../../constants/theme';
import { useAuth } from '../../providers/AuthProvider';
import { AccountHeading, AccountPage, Notice, Panel, styles } from '../../components/account/AccountUI';
import GuestAccount from '../../components/account/GuestAccount';
import SignedInAccount from '../../components/account/SignedInAccount';

// Auth testing checkpoint: do not read the prototype's shared local profile
// or its device-controlled emailVerified/isPremium flags as account identity.
export default function ProfileScreen() {
  const { session, learningScope, loading, configured, initializationError } = useAuth();
  if (loading) {
    return <AccountPage><Panel><ActivityIndicator color={COLORS.primary} />
      <Text style={styles.muted}>Checking your account…</Text></Panel></AccountPage>;
  }
  if (!configured) {
    return <AccountPage>
      <AccountHeading title="Your account" subtitle="Sign in and manage your PrepNaija account." icon="person-circle-outline" />
      <Notice text="Authentication is not configured in this build. The offline utilities are still available." />
    </AccountPage>;
  }
  if (session) return <SignedInAccount key={learningScope.generation} session={session} scope={learningScope} />;
  return <>
    {initializationError ? <Notice text="We could not restore your previous session. Please reconnect and sign in." /> : null}
    <GuestAccount />
  </>;
}
