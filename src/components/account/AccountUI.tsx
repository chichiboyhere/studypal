import { useState, type ReactNode, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MaxContentWidth } from '../../constants/theme';

export function AccountPage({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function AccountHeading({ title, subtitle, icon }: {
  title: string;
  subtitle: string;
  icon: ComponentProps<typeof Ionicons>['name'];
}) {
  return (
    <View style={styles.heading}>
      <View style={styles.iconBox}><Ionicons name={icon} color={COLORS.primary} size={28} /></View>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}
export function Panel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}
export function Field({ label, password, ...props }: TextInputProps & { label: string; password?: boolean }) {
  const [showPassword, setShowPassword] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          {...props}
          accessibilityLabel={label}
          autoCapitalize={props.autoCapitalize ?? 'none'}
          autoCorrect={false}
          secureTextEntry={password ? !showPassword : props.secureTextEntry}
          placeholderTextColor={COLORS.muted}
          style={[styles.input, props.style]}
        />
        {password && (
          <Pressable style={styles.eye} accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword((old) => !old)}>
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} color={COLORS.muted} size={21} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
export function Button({ title, onPress, busy, disabled, secondary, danger }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; secondary?: boolean; danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || busy), busy: Boolean(busy) }}
      onPress={onPress}
      disabled={Boolean(disabled || busy)}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        danger && styles.dangerButton,
        (busy || disabled || pressed) && { opacity: 0.6 },
      ]}
    >
      {busy ? <ActivityIndicator color={secondary ? COLORS.primary : '#fff'} /> :
        <Text style={[styles.buttonText, secondary && styles.secondaryText, danger && { color: COLORS.danger }]}>{title}</Text>}
    </Pressable>
  );
}
export function TextAction({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled} onPress={onPress} style={styles.textAction}>
      <Text style={[styles.textActionLabel, disabled && { color: COLORS.muted }]}>{title}</Text>
    </Pressable>
  );
}
export function Notice({ text, error = false }: { text: string; error?: boolean }) {
  return (
    <View style={[styles.notice, error && styles.errorNotice]} accessibilityLiveRegion="polite">
      <Ionicons name={error ? 'alert-circle-outline' : 'information-circle-outline'} size={19}
        color={error ? COLORS.danger : COLORS.primary} />
      <Text style={[styles.noticeText, error && { color: COLORS.danger }]}>{text}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 18, paddingBottom: 40, alignItems: 'center' },
  content: { width: '100%', maxWidth: Math.min(MaxContentWidth, 460), gap: 16 },
  heading: { gap: 6, paddingVertical: 8 },
  iconBox: { width: 56, height: 56, borderRadius: 16, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 27, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  subtitle: { color: COLORS.muted, fontSize: 14, lineHeight: 21 },
  panel: { padding: 18, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, gap: 14 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, backgroundColor: COLORS.background },
  input: { flex: 1, minHeight: 49, paddingVertical: 12, paddingHorizontal: 12, color: COLORS.text, fontSize: 15 },
  eye: { paddingHorizontal: 12, paddingVertical: 12 },
  button: { minHeight: 50, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 12 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  secondary: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.border, borderWidth: 1 },
  secondaryText: { color: COLORS.primary },
  dangerButton: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1 },
  textAction: { alignSelf: 'center', paddingVertical: 9, paddingHorizontal: 6 },
  textActionLabel: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: COLORS.primaryLight, borderRadius: 10, padding: 12 },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 19, color: COLORS.primary },
  errorNotice: { backgroundColor: '#FEF2F2' },
  centered: { alignItems: 'center', gap: 8 },
  muted: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontWeight: '800', fontSize: 22, color: '#fff' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  verified: { color: COLORS.success, fontSize: 13, fontWeight: '700' },
});
