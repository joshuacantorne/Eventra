import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '@/components/AppButton';
import Banner from '@/components/Banner';
import Field from '@/components/Field';
import Header from '@/components/Header';
import { COLORS, GRADIENTS } from '@/constants/colors';
import { setNotice, signUp } from '@/lib/auth';
import { passwordStrength, validateEmail, validateName, validatePassword } from '@/lib/validation';

const STRENGTH = ['Too weak', 'Weak', 'Okay', 'Good', 'Strong'];

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);  
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [loading, setLoading] = useState(false);

  const strength = passwordStrength(password);

  // EVENT: user presses "Create account" -> validate input -> sign up -> go to Login
  const handleRegister = async () => {
    setError(null);
    const err =
      validateName(fullName) ||
      validateEmail(email) ||
      validatePassword(password) ||
      (password !== confirm ? 'Passwords do not match.' : null);
    if (err) return setError(err);

    setLoading(true);
    const res = await signUp(email.trim(), password, { full_name: fullName.trim(), role });
    setLoading(false);

    if (res.error) return setError(res.error);
    if (res.needsEmail) return setCheckEmail(true);

    setNotice(null);
    router.replace('/login');
  };

  return (
    <LinearGradient colors={GRADIENTS.hero} style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 8 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Header subtitle="Create your account" />

            <View style={styles.sheet}>
              {checkEmail ? (
                <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                  <Ionicons name="mail-open-outline" size={56} color={COLORS.primary} />
                  <Text style={styles.title}>Check your email</Text>
                  <Text style={[styles.subtitle, { textAlign: 'center' }]}>
                    We sent a confirmation link to {email.trim()}. Confirm it, then sign in.
                  </Text>
                  <Link href="/login" style={[styles.link, { marginTop: 18 }]}>
                    Back to Sign In
                  </Link>
                </View>
              ) : (
                <>
                  <Text style={styles.title}>Join QR-ATT</Text>
                  {!!error && <Banner tone="danger" message={error} />}

                  <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your full name" editable={!loading} />

                  <Text style={styles.roleLabel}>I am a…</Text>
                  <View style={styles.roleRow}>
                    {(['student', 'teacher'] as const).map((r) => (
                      <Pressable
                        key={r}
                        onPress={() => setRole(r)}
                        style={[styles.role, role === r && styles.roleActive]}
                      >
                        <Ionicons
                          name={r === 'student' ? 'school-outline' : 'easel-outline'}
                          size={20}
                          color={role === r ? COLORS.primary : COLORS.textSecondary}
                        />
                        <Text style={[styles.roleText, role === r && { color: COLORS.primary }]}>
                          {r === 'student' ? 'Student' : 'Teacher'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <Field
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@school.edu"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!loading}
                  />
                  <View style={styles.passwordContainer}>
                  <Field
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="8+ characters, letters and numbers"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    editable={!loading}
                  />
                  <Pressable
                    style={styles.passwordEye}
                    onPress={() => setShowPassword((s) => !s)}
                    hitSlop={10}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={COLORS.textMuted}
                    />
                  </Pressable>
                </View>
                  {password.length > 0 && (
                    <View style={styles.meterRow}>
                      {[1, 2, 3, 4].map((i) => (
                        <View
                          key={i}
                          style={[
                            styles.meterBar,
                            i <= strength && {
                              backgroundColor: strength <= 1 ? COLORS.danger : strength === 2 ? '#F59E0B' : COLORS.success,
                            },
                          ]}
                        />
                      ))}
                      <Text style={styles.meterText}>{STRENGTH[strength]}</Text>
                    </View>
                  )}
                  <View style={styles.passwordContainer}>
  <Field
    label="Confirm password"
    value={confirm}
    onChangeText={setConfirm}
    placeholder="Re-enter your password"
    secureTextEntry={!showConfirmPassword}
    autoCapitalize="none"
    editable={!loading}
    onSubmitEditing={handleRegister}
  />
  <Pressable
    style={styles.passwordEye}
    onPress={() => setShowConfirmPassword((s) => !s)}
    hitSlop={10}
    accessibilityLabel={
      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
    }
  >
    <Ionicons
      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
      size={20}
      color={COLORS.textMuted}
    />
  </Pressable>
</View>
                  <View style={{ marginTop: 20 }}>
                    <AppButton theme="primary" title="Create account" icon="person-add-outline" loading={loading} onPress={handleRegister} />
                  </View>
                  <Link href="/login" style={styles.link}>
                    Already have an account? Sign In
                  </Link>
                </>
              )}
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    marginTop: 12,
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: 40,
  },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary, marginTop: 6 },
  subtitle: { fontSize: 15, color: COLORS.textSecondary, marginTop: 6, lineHeight: 21 },
  passwordContainer: {
  position: 'relative',
},
passwordEye: {
  position: 'absolute',
  right: 14,
  bottom: 14,
  zIndex: 10,
  padding: 4,
},
  roleLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 14, marginBottom: 6 },
  roleRow: { flexDirection: 'row', gap: 10 },
  role: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  roleActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  roleText: { fontSize: 15, fontWeight: '700', color: COLORS.textSecondary },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  meterBar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: COLORS.border },
  meterText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginLeft: 6, width: 62 },
  link: { textAlign: 'center', color: COLORS.primary, fontWeight: '700', fontSize: 15, marginTop: 6 },
});
