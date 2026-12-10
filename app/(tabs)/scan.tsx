import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '@/components/AppButton';
import { TONES, type Tone } from '@/components/Pill';
import { COLORS } from '@/constants/colors';
import { registerAttendance, type RegisterResult } from '@/lib/attendance';
import { getVerifiedCurrentLocation, type Coords } from '@/lib/location';

type Look = { icon: keyof typeof Ionicons.glyphMap; tone: Tone; title: string };

function look(r: RegisterResult): Look {
  if (r.ok) {
    return r.status === 'late'
      ? { icon: 'alarm', tone: 'warning', title: 'Checked in (late)' }
      : { icon: 'checkmark-circle', tone: 'success', title: "You're checked in!" };
  }
  switch (r.code) {
    case 'location_off':
      return { icon: 'location-outline', tone: 'danger', title: 'Location is turned off' };
    case 'out_of_range':
      return { icon: 'navigate-circle-outline', tone: 'danger', title: 'Outside 50m event zone' };
    case 'duplicate':
      return { icon: 'copy', tone: 'warning', title: 'Already checked in' };
    case 'expired':
      return { icon: 'hourglass', tone: 'warning', title: 'Code expired' };
    case 'closed':
      return { icon: 'lock-closed', tone: 'danger', title: 'Event is closed' };
    case 'not_started':
      return { icon: 'time', tone: 'info', title: 'Not started yet' };
    case 'ended':
      return { icon: 'hourglass', tone: 'danger', title: 'Event has ended' };
    case 'unauthorized':
      return { icon: 'shield-half', tone: 'danger', title: 'Not allowed' };
    case 'invalid':
      return { icon: 'qr-code', tone: 'danger', title: 'Invalid QR code' };
    default:
      return { icon: 'cloud-offline', tone: 'danger', title: 'Something went wrong' };
  }
}

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RegisterResult | null>(null);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');

  // Location gate state: scanner stays locked until Location (GPS) is ON
  const [locChecking, setLocChecking] = useState(true);
  const [locReady, setLocReady] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);

  const locked = useRef(false);
  const beam = useRef(new Animated.Value(0)).current;

  const verifyLocation = useCallback(async () => {
    setLocChecking(true);
    const status = await getVerifiedCurrentLocation();
    if (status.ok && status.coords) {
      setCoords(status.coords);
      setLocReady(true);
      setLocError(null);
    } else {
      setCoords(null);
      setLocReady(false);
      setLocError(
        status.message ?? 'Location is turned off. Turn on GPS to enable the QR scanner.'
      );
    }
    setLocChecking(false);
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beam, { toValue: 1, duration: 1700, useNativeDriver: true }),
        Animated.timing(beam, { toValue: 0, duration: 1700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [beam]);

  useFocusEffect(
    useCallback(() => {
      setActive(true);
      verifyLocation();
      return () => {
        setActive(false);
        setTorch(false);
      };
    }, [verifyLocation])
  );

  const submit = async (raw: string) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);

    const freshLoc = await getVerifiedCurrentLocation();
    if (!freshLoc.ok || !freshLoc.coords) {
      setBusy(false);
      setLocReady(false);
      setLocError(
        freshLoc.message ?? 'Location is turned off. Turn on GPS before scanning.'
      );
      setResult({
        ok: false,
        code: 'location_off',
        message:
          freshLoc.message ??
          'Your device Location (GPS) is turned off. Please enable Location and try again.',
      });
      Vibration.vibrate([0, 90, 70, 90]);
      return;
    }

    setCoords(freshLoc.coords);
    const r = await registerAttendance(raw, pin, freshLoc.coords);
    setBusy(false);
    setResult(r);
    Vibration.vibrate(r.ok ? 80 : [0, 90, 70, 90]);
    Keyboard.dismiss();
  };

  const reset = () => {
    locked.current = false;
    setResult(null);
    setCode('');
    setPin('');
    setManual(false);
    verifyLocation();
  };

  if (!permission) return <View style={styles.dark} />;

  if (!permission.granted) {
    return (
      <View style={[styles.dark, styles.center, { padding: 28 }]}>
        <Ionicons name="camera-outline" size={64} color="#FFFFFF" />
        <Text style={styles.permTitle}>Camera access needed</Text>
        <Text style={styles.permText}>
          QR-ATT uses your camera and GPS location (within 50m of the venue) to verify attendance.
        </Text>
        <View style={{ width: '100%', marginTop: 20 }}>
          <AppButton theme="primary" title="Allow camera" icon="camera" onPress={requestPermission} />
        </View>
      </View>
    );
  }

  // HARD LOCATION GATE: Do NOT allow scanning if Location is OFF
  if (locChecking && !locReady) {
    return (
      <View style={[styles.dark, styles.center, { padding: 28 }]}>
        <ActivityIndicator size="large" color="#22D3EE" />
        <Text style={styles.permTitle}>Checking GPS Location…</Text>
        <Text style={styles.permText}>
          Verifying that Location is turned on and you are within 50 meters of the venue.
        </Text>
      </View>
    );
  }

  if (!locReady) {
    return (
      <View style={[styles.dark, styles.center, { padding: 28 }]}>
        <View style={styles.locBlockedIcon}>
          <Ionicons name="location-outline" size={46} color="#EF4444" />
        </View>
        <Text style={styles.permTitle}>Location Required to Scan</Text>
        <Text style={styles.permText}>
          {locError ||
            'Scanning is disabled because your Location (GPS) is turned off. Turn on Location and stay within 50m of your teacher’s event location.'}
        </Text>
        <View style={{ width: '100%', marginTop: 22 }}>
          <AppButton
            theme="primary"
            title="Enable / Retry Location"
            icon="navigate-outline"
            onPress={verifyLocation}
          />
          {Platform.OS !== 'web' && (
            <AppButton
              title="Open Device Settings"
              icon="settings-outline"
              onPress={() => Linking.openSettings()}
            />
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.dark}>
      {active && locReady && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={result || busy ? undefined : ({ data }) => submit(data)}
        />
      )}

      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <View>
          <Text style={styles.topTitle}>Scan event QR</Text>
          <View style={styles.gpsPill}>
            <Ionicons name="navigate" size={12} color="#34D399" />
            <Text style={styles.gpsText}>
              GPS Active · 50m geofence{coords?.accuracy ? ` (±${Math.round(coords.accuracy)}m)` : ''}
            </Text>
          </View>
        </View>
        <Pressable
          style={styles.roundBtn}
          onPress={() => setTorch((t) => !t)}
          accessibilityLabel="Toggle flashlight"
        >
          <Ionicons name={torch ? 'flash' : 'flash-outline'} size={22} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={styles.frameWrap} pointerEvents="none">
        <View style={styles.frame}>
          {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
            <View key={c} style={[styles.corner, styles[c]]} />
          ))}
          <Animated.View
            style={[
              styles.beam,
              {
                transform: [
                  {
                    translateY: beam.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 234],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
        <Text style={styles.hint}>
          {busy ? 'Verifying 50m location & QR…' : 'Point camera at QR (must be within 50m)'}
        </Text>
      </View>

      {!result && (
        <View style={styles.bottom}>
          {manual ? (
            <ManualEntry
              code={code}
              setCode={setCode}
              pin={pin}
              setPin={setPin}
              onSubmit={() => submit(code)}
              busy={busy}
            />
          ) : (
            <Pressable style={styles.manualBtn} onPress={() => setManual(true)}>
              <Ionicons name="keypad-outline" size={18} color="#FFFFFF" />
              <Text style={styles.manualText}>Camera not working? Type the code</Text>
            </Pressable>
          )}
        </View>
      )}

      {result && <ResultCard result={result} onAgain={reset} />}
    </View>
  );
}

function ManualEntry({
  code,
  setCode,
  pin,
  setPin,
  onSubmit,
  busy,
}: {
  code: string;
  setCode: (s: string) => void;
  pin: string;
  setPin: (s: string) => void;
  onSubmit: () => void;
  busy: boolean;
}) {
  return (
    <View style={styles.manualCard}>
      <TextInput
        style={styles.input}
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="EVT-2026-AB12"
        placeholderTextColor={COLORS.textMuted}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <TextInput
        style={styles.input}
        value={pin}
        onChangeText={(t) => setPin(t.toUpperCase())}
        placeholder="PIN (only if the screen shows one)"
        placeholderTextColor={COLORS.textMuted}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={6}
      />
      <AppButton theme="primary" title="Check in" icon="checkmark" loading={busy} onPress={onSubmit} compact />
    </View>
  );
}

function ResultCard({ result, onAgain }: { result: RegisterResult; onAgain: () => void }) {
  const l = look(result);
  const t = TONES[l.tone];
  return (
    <View style={styles.resultWrap}>
      <View style={styles.resultCard}>
        <View style={[styles.resultIcon, { backgroundColor: t.bg }]}>
          <Ionicons name={l.icon} size={40} color={t.fg} />
        </View>
        <Text style={styles.resultTitle}>{l.title}</Text>
        {!!result.eventTitle && <Text style={styles.resultEvent}>{result.eventTitle}</Text>}
        <Text style={styles.resultMsg}>{result.message}</Text>
        {result.distanceMeters !== undefined && (
          <View style={styles.distBadge}>
            <Ionicons name="navigate-outline" size={14} color={COLORS.primary} />
            <Text style={styles.distText}>
              Measured distance: {result.distanceMeters}m (50m limit)
            </Text>
          </View>
        )}
        {!!result.receipt && (
          <View style={styles.receiptBox}>
            <Text style={styles.receiptLabel}>VERIFIED RECEIPT</Text>
            <Text style={styles.receiptCode}>{result.receipt}</Text>
          </View>
        )}
        <View style={{ width: '100%', marginTop: 14 }}>
          <AppButton
            theme="primary"
            title={result.ok ? 'Done' : 'Try again'}
            icon="refresh"
            onPress={onAgain}
            compact
          />
          {result.ok && (
            <AppButton
              theme="ghost"
              title="View my history"
              icon="time-outline"
              onPress={() => {
                onAgain();
                router.push('/history');
              }}
              compact
            />
          )}
        </View>
      </View>
    </View>
  );
}

const C = 34;
const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: COLORS.navy },
  center: { alignItems: 'center', justifyContent: 'center' },
  locBlockedIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 14, textAlign: 'center' },
  permText: { color: 'rgba(255,255,255,0.78)', textAlign: 'center', marginTop: 8, fontSize: 14.5, lineHeight: 21 },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15,23,42,0.65)',
  },
  topTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  gpsText: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '700',
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 250, height: 250 },
  corner: { position: 'absolute', width: C, height: C, borderColor: '#22D3EE' },
  tl: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 16 },
  hint: {
    color: '#FFFFFF',
    fontWeight: '700',
    marginTop: 22,
    backgroundColor: 'rgba(15,23,42,0.68)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  bottom: { position: 'absolute', left: 20, right: 20, bottom: 100 },
  beam: {
    position: 'absolute',
    left: 6,
    right: 6,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#22D3EE',
    shadowColor: '#22D3EE',
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  distBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 10,
  },
  distText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  receiptBox: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
    marginTop: 12,
  },
  receiptLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1, color: COLORS.primary },
  receiptCode: { fontSize: 22, fontWeight: '800', letterSpacing: 3, color: COLORS.navy },
  manualBtn: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.75)',
  },
  manualText: { color: '#FFFFFF', fontWeight: '700' },
  manualCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 14, width: '100%', marginTop: 12 },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
    letterSpacing: 1,
  },
  resultWrap: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.overlay, justifyContent: 'flex-end', padding: 18, paddingBottom: 110 },
  resultCard: { backgroundColor: COLORS.card, borderRadius: 26, padding: 22, alignItems: 'center' },
  resultIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  resultTitle: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
  resultEvent: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginTop: 4, textAlign: 'center' },
  resultMsg: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6, textAlign: 'center', lineHeight: 20 },
});