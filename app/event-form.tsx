import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import AppButton from '@/components/AppButton';
import Banner from '@/components/Banner';
import DateTimeField from '@/components/DateTimeField';
import Field from '@/components/Field';
import { LoadingState } from '@/components/StateViews';
import { COLORS, SHADOW } from '@/constants/colors';
import { useAuth } from '@/lib/auth';
import { createEvent, generateEventCode, getEvent, updateEvent } from '@/lib/events';
import { ALLOWED_RADIUS_METERS, getVerifiedCurrentLocation } from '@/lib/location';
import { validateEventCode } from '@/lib/validation';

const DURATIONS = [
  { label: '+30 min', min: 30 },
  { label: '+1 hour', min: 60 },
  { label: '+2 hours', min: 120 },
  { label: '+3 hours', min: 180 },
];
const LATE_OPTIONS = [5, 10, 15, 30];

export default function EventForm() {
  const { id, copyFrom } = useLocalSearchParams<{ id?: string; copyFrom?: string }>();
  const { role } = useAuth();
  const navigation = useNavigation();
  const editing = !!id;

  const [loading, setLoading] = useState(!!(id || copyFrom));
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState(generateEventCode());
  const [start, setStart] = useState(() => new Date());
  const [end, setEnd] = useState(() => new Date(Date.now() + 60 * 60 * 1000));
  const [lateAfter, setLateAfter] = useState(15);
  const [rotating, setRotating] = useState(false);

  // Selected GPS coordinates for 50m geofence
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locBusy, setLocBusy] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: editing ? 'Edit event' : copyFrom ? 'Duplicate event' : 'New event',
    });
  }, [navigation, editing, copyFrom]);

  const pinCurrentLocation = async () => {
    setError(null);
    setLocBusy(true);
    const res = await getVerifiedCurrentLocation();
    setLocBusy(false);
    if (!res.ok || !res.coords) {
      return setError(
        res.message ?? 'Turn on Location (GPS) to pin the event location.'
      );
    }
    setLatitude(res.coords.latitude);
    setLongitude(res.coords.longitude);
  };

  // Pre-fill when editing/duplicating, or auto-capture teacher's current GPS on new events
  useEffect(() => {
    const source = id || copyFrom;
    if (!source) {
      void pinCurrentLocation();
      return;
    }
    getEvent(source).then((e) => {
      if (e) {
        setTitle(copyFrom ? `${e.title} (copy)` : e.title);
        setVenue(e.venue ?? '');
        setDescription(e.description ?? '');
        setLateAfter(e.late_after_minutes ?? 15);
        setRotating(!!e.rotating_qr);
        setLatitude(e.latitude ?? null);
        setLongitude(e.longitude ?? null);
        if (editing) {
          setCode(e.event_code);
          if (e.start_time) setStart(new Date(e.start_time));
          if (e.end_time) setEnd(new Date(e.end_time));
        } else if (e.start_time && e.end_time) {
          const len = new Date(e.end_time).getTime() - new Date(e.start_time).getTime();
          const now = new Date();
          setStart(now);
          setEnd(new Date(now.getTime() + Math.max(len, 15 * 60 * 1000)));
        }
      }
      setLoading(false);
    });
  }, [id, copyFrom, editing]);

  if (role === 'student') {
    return (
      <View style={styles.root}>
        <Banner
          tone="danger"
          message="Only teachers and administrators can create or edit events."
        />
      </View>
    );
  }
  if (loading)
    return (
      <View style={styles.root}>
        <LoadingState />
      </View>
    );

  const save = async () => {
    setError(null);
    const t = title.trim();
    const v = venue.trim();
    if (t.length < 3 || t.length > 80) return setError('Event name must be 3-80 characters.');
    if (v.length < 2 || v.length > 80) return setError('Enter the venue (2-80 characters).');
    if (latitude == null || longitude == null) {
      return setError('Pin the event GPS location so students must be within 50m to scan.');
    }
    if (description.length > 500) return setError('Description is too long (max 500 characters).');
    const codeErr = validateEventCode(code);
    if (codeErr) return setError(codeErr);
    if (end.getTime() <= start.getTime()) return setError('End time must be after the start time.');

    setSaving(true);
    const base = {
      title: t,
      venue: v,
      latitude,
      longitude,
      radius_meters: ALLOWED_RADIUS_METERS,
      description: description.trim() || null,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      late_after_minutes: lateAfter,
      rotating_qr: rotating,
    };

    if (editing && id) {
      const { error: e } = await updateEvent(id, base);
      setSaving(false);
      if (e) return setError(e);
      router.back();
      return;
    }

    const { data, error: e } = await createEvent({
      ...base,
      event_code: code.trim().toUpperCase(),
    });
    setSaving(false);
    if (e || !data) return setError(e ?? 'Could not save the event.');
    router.replace(`/event/${data.id}` as any);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!!error && <Banner tone="danger" message={error} />}

        <Field
          label="Event name"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Founders Day Assembly"
          maxLength={80}
        />
        <Field
          label="Venue name"
          value={venue}
          onChangeText={setVenue}
          placeholder="e.g. University Gymnasium"
          maxLength={80}
        />

        {/* Selected Teacher Location (50m Geofence) */}
        <View style={styles.locCard}>
          <View style={styles.locTop}>
            <View style={styles.locIcon}>
              <Ionicons name="navigate" size={20} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.locTitle}>Selected Event Location (50m Radius)</Text>
              <Text style={styles.locCoords}>
                {latitude != null && longitude != null
                  ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
                  : 'No GPS coordinates pinned yet'}
              </Text>
            </View>
          </View>
          <Text style={styles.locHint}>
            Students must have Location turned ON and be within 50 meters of this pinned spot to scan.
          </Text>
          <View style={{ marginTop: 10 }}>
            <AppButton
              theme="ghost"
              title={
                latitude != null
                  ? 'Update to My Current Location'
                  : 'Pin My Current Location'
              }
              icon="locate-outline"
              loading={locBusy}
              onPress={pinCurrentLocation}
              compact
            />
          </View>
        </View>

        <Field
          label="Description (optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="What is this event about?"
          multiline
          style={{ minHeight: 90, textAlignVertical: 'top' }}
          maxLength={500}
          hint={`${description.length}/500`}
        />

        <DateTimeField label="Starts" value={start} onChange={setStart} />
        <DateTimeField label="Ends" value={end} onChange={setEnd} />
        <View style={styles.chips}>
          {DURATIONS.map((d) => (
            <Pressable
              key={d.label}
              style={styles.chip}
              onPress={() => setEnd(new Date(start.getTime() + d.min * 60000))}
            >
              <Text style={styles.chipText}>{d.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Mark students late after</Text>
        <View style={styles.chips}>
          {LATE_OPTIONS.map((m) => (
            <Pressable
              key={m}
              style={[styles.chip, lateAfter === m && styles.chipActive]}
              onPress={() => setLateAfter(m)}
            >
              <Text style={[styles.chipText, lateAfter === m && { color: '#FFFFFF' }]}>
                {m} min
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.shieldCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.shieldTitle}>Anti-proxy mode</Text>
            <Text style={styles.shieldText}>
              The QR changes every 30 seconds, so a screenshot sent to an absent friend stops working.
            </Text>
          </View>
          <Switch value={rotating} onValueChange={setRotating} trackColor={{ true: COLORS.primary }} />
        </View>

        <View>
          <Field
            label="Event code (used in the QR)"
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            editable={!editing}
            hint={
              editing
                ? 'The code is locked so printed QR codes keep working.'
                : 'Auto-generated. You can change it.'
            }
          />
          {!editing && (
            <Pressable style={styles.regen} onPress={() => setCode(generateEventCode())}>
              <Text style={styles.regenText}>Regenerate</Text>
            </Pressable>
          )}
        </View>

        <View style={{ marginTop: 22 }}>
          <AppButton
            theme="primary"
            title={editing ? 'Save changes' : 'Create event & get QR'}
            icon="checkmark-circle-outline"
            loading={saving}
            onPress={save}
          />
          <AppButton title="Cancel" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingBottom: 50 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 16, marginBottom: 6 },
  locCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  locTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.textPrimary },
  locCoords: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary, marginTop: 1 },
  locHint: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 8, lineHeight: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: COLORS.primaryLight },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
  shieldCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginTop: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  shieldTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  shieldText: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2, lineHeight: 17 },
  regen: { position: 'absolute', right: 6, top: 12, padding: 6 },
  regenText: { color: COLORS.primary, fontWeight: '800', fontSize: 13 },
});