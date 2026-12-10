import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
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
import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import {
  sendPasswordResetCode,
  signIn,
  useAuth,
  verifyResetCodeAndUpdatePassword,
} from '@/lib/auth';
import { validateEmail, validatePassword } from '@/lib/validation';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { notice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPw, setNewPw] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resetMsg, setResetMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleLogin = async () => {
    setError(null);
    const emailErr = validateEmail(email);
    if (emailErr) return setError(emailErr);
    if (!password) return setError('Enter your password.');

    setLoading(true);
    const { error: e } = await signIn(email.trim(), password);
    setLoading(false);
    if (e) setError(e);
  };

  const openForgot = () => {
    setResetEmail(email.trim());
    setCodeSent(false);
    setOtpCode('');
    setNewPw('');
    setResetMsg(null);
    setForgotOpen(true);
  };

  const handleSendCode = async () => {
    if (cooldown > 0) return;
    setResetMsg(null);
    const err = validateEmail(resetEmail);
    if (err) return setResetMsg({ tone: 'danger', text: err });

    setResetBusy(true);
    const res = await sendPasswordResetCode(resetEmail.trim());
    setResetBusy(false);

    if (res.error) return setResetMsg({ tone: 'danger', text: res.error });
    setCodeSent(true);
    setCooldown(60);
    setResetMsg({
      tone: 'success',
      text: `Verification code sent to ${resetEmail.trim()}. Check your inbox or spam folder.`,
    });
  };

  const handleVerifyAndReset = async () => {
    setResetMsg(null);
    if (otpCode.trim().length < 6) {
      return setResetMsg({ tone: 'danger', text: 'Enter the code sent to your email.' });
    }
    const pwErr = validatePassword(newPw);
    if (pwErr) return setResetMsg({ tone: 'danger', text: pwErr });

    setResetBusy(true);
    const res = await verifyResetCodeAndUpdatePassword(resetEmail.trim(), otpCode, newPw);
    setResetBusy(false);

    if (res.error) return setResetMsg({ tone: 'danger', text: res.error });
    setForgotOpen(false);
  };

  return (
    <LinearGradient colors={GRADIENTS.hero} style={styles.root}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Header />

            <View style={styles.sheet}>
              <Text style={styles.title}>Welcome back</Text>
              <Text style={styles.subtitle}>Sign in to continue</Text>

              {!!notice && <Banner tone="warning" message={notice} />}
              {!!error && <Banner tone="danger" message={error} />}

              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@school.edu"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                editable={!loading}
              />

              <View>
                <Field
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Your password"
                  secureTextEntry={!show}
                  autoCapitalize="none"
                  editable={!loading}
                  onSubmitEditing={handleLogin}
                />
                <Pressable style={styles.eye} onPress={() => setShow((s) => !s)} hitSlop={10}>
                  <Ionicons
                    name={show ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={COLORS.textMuted}
                  />
                </Pressable>
              </View>

              <Pressable style={styles.forgotBtn} onPress={openForgot} hitSlop={8}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </Pressable>

              <View style={{ marginTop: 14 }}>
                <AppButton
                  theme="primary"
                  title="Sign In"
                  icon="log-in-outline"
                  loading={loading}
                  onPress={handleLogin}
                />
              </View>

              <Link href="/register" style={styles.link}>
                New here? Create an account
              </Link>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      <Modal
        visible={forgotOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setForgotOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setForgotOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Reset Password</Text>
              <Pressable onPress={() => setForgotOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>
              We will send a verification code to your email address so you can set a new password.
            </Text>

            {!!resetMsg && <Banner tone={resetMsg.tone} message={resetMsg.text} />}

            <Field
              label="Account Email"
              value={resetEmail}
              onChangeText={setResetEmail}
              placeholder="you@school.edu"
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!resetBusy}
            />

            {!codeSent ? (
              <View style={{ marginTop: 16 }}>
                <AppButton
                  theme="primary"
                  title={cooldown > 0 ? `Send Code (${cooldown}s)` : 'Send Code to Email'}
                  icon="mail-outline"
                  loading={resetBusy}
                  disabled={cooldown > 0}
                  onPress={handleSendCode}
                />
              </View>
            ) : (
              <>
                <Field
                  label="Email Verification Code"
                  value={otpCode}
                  onChangeText={setOtpCode}
                  placeholder="Enter code from email"
                  keyboardType="number-pad"
                  maxLength={8}
                  editable={!resetBusy}
                />
                <View>
                  <Field
                    label="New Password"
                    value={newPw}
                    onChangeText={setNewPw}
                    placeholder="8+ chars, letters & numbers"
                    secureTextEntry={!showNewPw}
                    autoCapitalize="none"
                    editable={!resetBusy}
                  />
                  <Pressable
                    style={styles.eye}
                    onPress={() => setShowNewPw((s) => !s)}
                    hitSlop={10}
                  >
                    <Ionicons
                      name={showNewPw ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={COLORS.textMuted}
                    />
                  </Pressable>
                </View>

                <View style={{ marginTop: 16 }}>
                  <AppButton
                    theme="primary"
                    title="Verify Code & Reset Password"
                    icon="checkmark-circle-outline"
                    loading={resetBusy}
                    onPress={handleVerifyAndReset}
                  />
                  <AppButton
                    theme="ghost"
                    title={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                    icon="refresh-outline"
                    disabled={resetBusy || cooldown > 0}
                    onPress={handleSendCode}
                    compact
                  />
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1 },
  sheet: {
    flex: 1,
    marginTop: 20,
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: 40,
    minHeight: 420,
  },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 15, color: COLORS.textSecondary, marginTop: 2, marginBottom: 6 },
  eye: { position: 'absolute', right: 14, top: 40 },
  forgotBtn: { alignSelf: 'flex-end', marginTop: 10 },
  forgotText: { color: COLORS.primary, fontWeight: '700', fontSize: 13.5 },
  link: { textAlign: 'center', color: COLORS.primary, fontWeight: '700', fontSize: 15, marginTop: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 22,
    ...SHADOW,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalSub: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    marginTop: 6,
    marginBottom: 8,
    lineHeight: 19,
  },
});