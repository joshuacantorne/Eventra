import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '@/components/AppButton';
import Avatar from '@/components/Avatar';
import Banner from '@/components/Banner';
import Field from '@/components/Field';
import Pill from '@/components/Pill';
import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import { getMyHistory } from '@/lib/attendance';
import {
  changePassword,
  refreshProfile,
  sendPasswordResetCode,
  signOut,
  useAuth,
  verifyResetCodeAndUpdatePassword,
} from '@/lib/auth';
import { listEvents } from '@/lib/events';
import { formatDate } from '@/lib/format';
import { passportOf, type Badge } from '@/lib/insights';
import { getVerifiedCurrentLocation } from '@/lib/location';
import { updateProfileName, uploadAvatar } from '@/lib/profiles';
import { validateName, validatePassword } from '@/lib/validation';

const PREF_NOTIFS_KEY = '@eventra_pref_notifs';
const PREF_VIBRATE_KEY = '@eventra_pref_vibrate';

const ROLE_TONE = { student: 'info', teacher: 'warning', admin: 'primary' } as const;
const ROLE_ICON = { student: 'school', teacher: 'easel', admin: 'shield-checkmark' } as const;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, profile, role } = useAuth();
  const userId = user?.id;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const [notifsEnabled, setNotifsEnabled] = useState(true);
  const [vibrateEnabled, setVibrateEnabled] = useState(true);
  const [locSummary, setLocSummary] = useState<string>('Tap to verify GPS for 50m scan');
  const [checkingLoc, setCheckingLoc] = useState(false);

  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);

  const [otpMode, setOtpMode] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const [badges, setBadges] = useState<Badge[]>([]);
  const [levelTitle, setLevelTitle] = useState<string>('Member');
  const [levelNum, setLevelNum] = useState<number>(1);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(PREF_NOTIFS_KEY),
      AsyncStorage.getItem(PREF_VIBRATE_KEY),
    ])
      .then(([n, v]) => {
        if (n !== null) setNotifsEnabled(n === 'true');
        if (v !== null) setVibrateEnabled(v === 'true');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const toggleNotifs = async (val: boolean) => {
    setNotifsEnabled(val);
    await AsyncStorage.setItem(PREF_NOTIFS_KEY, String(val)).catch(() => {});
  };

  const toggleVibrate = async (val: boolean) => {
    setVibrateEnabled(val);
    await AsyncStorage.setItem(PREF_VIBRATE_KEY, String(val)).catch(() => {});
  };

  const checkGps = async () => {
    setCheckingLoc(true);
    const res = await getVerifiedCurrentLocation();
    setCheckingLoc(false);
    if (res.ok && res.coords) {
      const acc = res.coords.accuracy ? ` (±${Math.round(res.coords.accuracy)}m)` : '';
      setLocSummary(`GPS Active${acc}`);
    } else {
      setLocSummary(res.message ?? 'Location is turned off');
    }
  };

  const loadBadges = useCallback(async () => {
    if (!userId) return;
    if (role === 'student') {
      const [history, events] = await Promise.all([getMyHistory(userId), listEvents()]);
      const pp = passportOf(history, events);
      setBadges(pp.badges);
      setLevelTitle(pp.title);
      setLevelNum(pp.level);
    } else if (role === 'teacher') {
      const myEvents = await listEvents({ mine: userId });
      const totalCheckins = myEvents.reduce((acc, e) => acc + (e.checkins ?? 0), 0);
      setLevelTitle('Verified Educator');
      setLevelNum(Math.max(1, Math.floor(myEvents.length / 3) + 1));
      setBadges([
        {
          key: 'verified',
          title: 'Verified Teacher',
          desc: 'Approved by campus admin',
          icon: 'shield-checkmark',
          earned: true,
        },
        {
          key: 'host',
          title: 'Event Host',
          desc: 'Created your first event',
          icon: 'calendar',
          earned: myEvents.length >= 1,
        },
        {
          key: 'organizer',
          title: 'Active Organizer',
          desc: 'Hosted 5+ campus events',
          icon: 'albums',
          earned: myEvents.length >= 5,
        },
        {
          key: 'crowd',
          title: 'Crowd Magnet',
          desc: '50+ total student check-ins',
          icon: 'people',
          earned: totalCheckins >= 50,
        },
      ]);
    } else {
      setLevelTitle('System Administrator');
      setLevelNum(10);
      setBadges([
        {
          key: 'admin',
          title: 'Campus Admin',
          desc: 'Full system & approval control',
          icon: 'shield-checkmark',
          earned: true,
        },
      ]);
    }
  }, [userId, role]);

  useFocusEffect(
    useCallback(() => {
      loadBadges();
    }, [loadBadges])
  );

  const pickPhoto = async () => {
    if (!userId) return;
    setMsg(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      return setMsg({
        tone: 'danger',
        text: 'Allow photo access in Device Settings to change your profile picture.',
      });
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (res.canceled || !res.assets[0]) return;

    setPhotoBusy(true);
    const asset = res.assets[0];
    const out = await uploadAvatar(
      userId,
      asset.uri,
      asset.mimeType ?? 'image/jpeg',
      asset.base64
    );
    setPhotoBusy(false);
    if (out.error) return setMsg({ tone: 'danger', text: out.error });
    await refreshProfile();
    setMsg({ tone: 'success', text: 'Profile picture updated.' });
  };

  const saveName = async () => {
    if (!userId) return;
    setMsg(null);
    const err = validateName(name);
    if (err) return setMsg({ tone: 'danger', text: err });
    setBusy(true);
    const { error } = await updateProfileName(userId, name.trim());
    setBusy(false);
    if (error) return setMsg({ tone: 'danger', text: error });
    await refreshProfile();
    setEditing(false);
    setMsg({ tone: 'success', text: 'Name updated.' });
  };

  const savePassword = async () => {
    setMsg(null);
    const err = validatePassword(pw) || (pw !== pw2 ? 'Passwords do not match.' : null);
    if (err) return setMsg({ tone: 'danger', text: err });
    setBusy(true);
    const { error } = await changePassword(pw);
    setBusy(false);
    if (error) return setMsg({ tone: 'danger', text: error });
    setPw('');
    setPw2('');
    setPwOpen(false);
    setMsg({ tone: 'success', text: 'Password changed.' });
  };

  const handleSendEmailCode = async () => {
    if (!user?.email || cooldown > 0) return;
    setMsg(null);
    setBusy(true);
    const res = await sendPasswordResetCode(user.email);
    setBusy(false);
    if (res.error) return setMsg({ tone: 'danger', text: res.error });
    setOtpSent(true);
    setCooldown(60);
    setMsg({
      tone: 'success',
      text: `Verification code sent to ${user.email}. Enter it below with your new password.`,
    });
  };

  const handleResetWithEmailCode = async () => {
    if (!user?.email) return;
    setMsg(null);
    if (otpCode.trim().length < 6) {
      return setMsg({ tone: 'danger', text: 'Enter the 6-digit code sent to your email.' });
    }
    const err = validatePassword(pw) || (pw !== pw2 ? 'Passwords do not match.' : null);
    if (err) return setMsg({ tone: 'danger', text: err });

    setBusy(true);
    const res = await verifyResetCodeAndUpdatePassword(user.email, otpCode, pw);
    setBusy(false);
    if (res.error) return setMsg({ tone: 'danger', text: res.error });

    setOtpMode(false);
    setOtpSent(false);
    setOtpCode('');
    setPw('');
    setPw2('');
    setMsg({ tone: 'success', text: 'Password reset via email verification code!' });
  };

  const confirmSignOut = () => {
    const performSignOut = async () => {
      try {
        await signOut();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Please try again.';
        if (Platform.OS === 'web') window.alert(`Sign out failed: ${message}`);
        else Alert.alert('Sign out failed', message);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Sign out? You will need to sign in again.')) void performSignOut();
      return;
    }

    Alert.alert('Sign out?', 'You will need to sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void performSignOut() },
    ]);
  };

  const earnedCount = badges.filter((b) => b.earned).length;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: 130 }}
      keyboardShouldPersistTaps="handled"
    >
      <LinearGradient
        colors={GRADIENTS.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 24 }]}
      >
        <Pressable onPress={pickPhoto} disabled={photoBusy} accessibilityLabel="Change profile photo">
          <Avatar uri={profile?.avatar_url} name={profile?.full_name} size={112} ring />
          <View style={styles.camera}>
            <Ionicons name={photoBusy ? 'hourglass' : 'camera'} size={18} color="#FFFFFF" />
          </View>
        </Pressable>

        <Text style={styles.name}>{profile?.full_name || 'Add your name'}</Text>
        <Text style={styles.email}>{user?.email}</Text>

        <View style={styles.badgeRowHero}>
          <View style={styles.rolePill}>
            <Ionicons name={ROLE_ICON[role]} size={14} color={COLORS.primary} />
            <Text style={styles.roleText}>{role}</Text>
          </View>
          <View style={styles.levelPill}>
            <Ionicons name="ribbon" size={14} color="#F59E0B" />
            <Text style={styles.levelPillText}>
              Lv {levelNum} · {levelTitle}
            </Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.body}>
        {!!msg && <Banner tone={msg.tone} message={msg.text} />}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Personal information</Text>

          {editing ? (
            <>
              <Field label="Full name" value={name} onChangeText={setName} editable={!busy} />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    title="Cancel"
                    onPress={() => {
                      setEditing(false);
                      setName(profile?.full_name ?? '');
                    }}
                    compact
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    theme="primary"
                    title="Save"
                    loading={busy}
                    onPress={saveName}
                    compact
                  />
                </View>
              </View>
            </>
          ) : (
            <Row
              icon="person-outline"
              label="Full name"
              value={profile?.full_name || '—'}
              onEdit={() => {
                setName(profile?.full_name ?? '');
                setEditing(true);
              }}
            />
          )}
          <Row
            icon="image-outline"
            label="Profile picture"
            value={profile?.avatar_url ? 'Custom photo set' : 'No photo uploaded'}
            onEdit={pickPhoto}
            editLabel={photoBusy ? 'Uploading…' : 'Change'}
          />
          <Row icon="mail-outline" label="Email" value={user?.email ?? '—'} />
          <Row
            icon="ribbon-outline"
            label="Role"
            value={role}
            pill={<Pill label={role} tone={ROLE_TONE[role]} />}
          />
          <Row
            icon="calendar-outline"
            label="Member since"
            value={formatDate(profile?.created_at ?? user?.created_at)}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Badges</Text>
            <Pill label={`${earnedCount}/${badges.length} earned`} tone="primary" icon="ribbon" />
          </View>
          <View style={styles.badgeGrid}>
            {badges.map((b) => (
              <View key={b.key} style={[styles.badgeItem, !b.earned && { opacity: 0.5 }]}>
                <LinearGradient
                  colors={b.earned ? GRADIENTS.action : ['#CBD5E1', '#94A3B8']}
                  style={styles.badgeCircle}
                >
                  <Ionicons
                    name={(b.earned ? b.icon : 'lock-closed') as keyof typeof Ionicons.glyphMap}
                    size={20}
                    color="#FFFFFF"
                  />
                </LinearGradient>
                <Text style={styles.badgeTitle} numberOfLines={1}>
                  {b.title}
                </Text>
                <Text style={styles.badgeDesc} numberOfLines={2}>
                  {b.desc}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Settings & Security</Text>

          <View style={styles.switchRow}>
            <View style={styles.infoIcon}>
              <Ionicons name="notifications-outline" size={18} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoValue}>Event & Excuse Alerts</Text>
              <Text style={styles.infoLabel}>Show live event and status updates</Text>
            </View>
            <Switch
              value={notifsEnabled}
              onValueChange={toggleNotifs}
              trackColor={{ true: COLORS.primary }}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.infoIcon}>
              <Ionicons name="phone-portrait-outline" size={18} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoValue}>Scan Vibration</Text>
              <Text style={styles.infoLabel}>Vibrate on QR check-in or error</Text>
            </View>
            <Switch
              value={vibrateEnabled}
              onValueChange={toggleVibrate}
              trackColor={{ true: COLORS.primary }}
            />
          </View>

          <Row
            icon="navigate-outline"
            label={locSummary}
            value={checkingLoc ? 'Checking Location…' : 'Check 50m Geofence GPS'}
            onEdit={checkGps}
            editLabel={checkingLoc ? 'Checking…' : 'Check'}
          />

          {Platform.OS !== 'web' && (
            <Row
              icon="cog-outline"
              label="Camera, Location, and Photos"
              value="Device App Permissions"
              onEdit={() => void Linking.openSettings()}
              editLabel="Open"
            />
          )}

          {pwOpen ? (
            <>
              <View style={styles.passwordContainer}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="New password"
                    value={pw}
                    onChangeText={setPw}
                    secureTextEntry={!showPw}
                    autoCapitalize="none"
                    hint="8+ characters with letters and numbers"
                  />
                </View>
                <Pressable
                  onPress={() => setShowPw(!showPw)}
                  style={styles.eyeButton}
                  hitSlop={10}
                >
                  <Ionicons
                    name={showPw ? 'eye-off-outline' : 'eye-outline'}
                    size={22}
                    color={COLORS.textSecondary}
                  />
                </Pressable>
              </View>

              <View style={styles.passwordContainer}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Confirm new password"
                    value={pw2}
                    onChangeText={setPw2}
                    secureTextEntry={!showPw2}
                    autoCapitalize="none"
                  />
                </View>
                <Pressable
                  onPress={() => setShowPw2(!showPw2)}
                  style={styles.eyeButton}
                  hitSlop={10}
                >
                  <Ionicons
                    name={showPw2 ? 'eye-off-outline' : 'eye-outline'}
                    size={22}
                    color={COLORS.textSecondary}
                  />
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    title="Cancel"
                    onPress={() => {
                      setPwOpen(false);
                      setPw('');
                      setPw2('');
                    }}
                    compact
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    theme="primary"
                    title="Update"
                    loading={busy}
                    onPress={savePassword}
                    compact
                  />
                </View>
              </View>
            </>
          ) : otpMode ? (
            <>
              <Text style={styles.otpHint}>
                Send a 6-digit reset code to {user?.email} to verify your identity and set a new password.
              </Text>
              {!otpSent ? (
                <View style={{ marginTop: 10 }}>
                  <AppButton
                    theme="primary"
                    title={cooldown > 0 ? `Send Code (${cooldown}s)` : 'Send Code to Email'}
                    icon="mail-outline"
                    loading={busy}
                    disabled={cooldown > 0}
                    onPress={handleSendEmailCode}
                    compact
                  />
                  <AppButton title="Cancel" onPress={() => setOtpMode(false)} compact />
                </View>
              ) : (
                <>
                  <Field
                    label="6-Digit Email Code"
                    value={otpCode}
                    onChangeText={setOtpCode}
                    placeholder="123456"
                    keyboardType="number-pad"
                    maxLength={8}
                  />
                  <Field
                    label="New password"
                    value={pw}
                    onChangeText={setPw}
                    secureTextEntry={!showPw}
                    autoCapitalize="none"
                  />
                  <Field
                    label="Confirm new password"
                    value={pw2}
                    onChangeText={setPw2}
                    secureTextEntry={!showPw2}
                    autoCapitalize="none"
                  />
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                    <View style={{ flex: 1 }}>
                      <AppButton
                        title="Cancel"
                        onPress={() => {
                          setOtpMode(false);
                          setOtpSent(false);
                          setOtpCode('');
                          setPw('');
                          setPw2('');
                        }}
                        compact
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppButton
                        theme="primary"
                        title="Verify & Reset"
                        loading={busy}
                        onPress={handleResetWithEmailCode}
                        compact
                      />
                    </View>
                  </View>
                </>
              )}
            </>
          ) : (
            <>
              <AppButton
                theme="ghost"
                title="Change password"
                icon="key-outline"
                onPress={() => {
                  setOtpMode(false);
                  setPwOpen(true);
                }}
                compact
              />
              <AppButton
                theme="ghost"
                title={
                  cooldown > 0
                    ? `Forgot password (wait ${cooldown}s)`
                    : 'Forgot password (send code to email)'
                }
                icon="mail-unread-outline"
                disabled={cooldown > 0}
                onPress={() => {
                  setPwOpen(false);
                  setOtpSent(false);
                  setOtpMode(true);
                }}
                compact
              />
            </>
          )}

          <Row
            icon="information-circle-outline"
            label="Smart event attendance with 50m location & QR verification"
            value="About EVENTRA · v1.0.0"
          />
        </View>

        <AppButton theme="danger" title="Sign out" icon="log-out-outline" onPress={confirmSignOut} />
      </View>
    </ScrollView>
  );
}

function Row({
  icon,
  label,
  value,
  onEdit,
  editLabel = 'Edit',
  pill,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onEdit?: () => void;
  editLabel?: string;
  pill?: React.ReactNode;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={COLORS.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        {pill ?? <Text style={styles.infoValue}>{value}</Text>}
      </View>
      {onEdit && (
        <Pressable onPress={onEdit} hitSlop={10}>
          <Text style={styles.edit}>{editLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyeButton: {
    padding: 8,
    marginTop: 10,
  },
  root: { flex: 1, backgroundColor: COLORS.background },
  hero: {
    alignItems: 'center',
    paddingBottom: 34,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.secondary,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', marginTop: 14 },
  email: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  badgeRowHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  roleText: { color: COLORS.primary, fontWeight: '800', textTransform: 'capitalize' },
  levelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  levelPillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },
  body: { padding: 18 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 16, marginBottom: 14, ...SHADOW },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '700' },
  infoValue: { fontSize: 15, color: COLORS.textPrimary, fontWeight: '600', marginTop: 1 },
  edit: { color: COLORS.primary, fontWeight: '800', fontSize: 14 },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  badgeItem: {
    width: '48.5%',
    backgroundColor: COLORS.surfaceTint,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
  },
  badgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  badgeTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  badgeDesc: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 15,
  },
  otpHint: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginBottom: 4,
  },
});