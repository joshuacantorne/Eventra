import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import ActionSheet from '@/components/ActionSheet';
import AppButton from '@/components/AppButton';
import ArrivalChart from '@/components/ArrivalChart';
import Avatar from '@/components/Avatar';
import Banner from '@/components/Banner';
import ExcuseCard from '@/components/ExcuseCard';
import Pill from '@/components/Pill';
import SearchBar from '@/components/SearchBar';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import {
  attendanceToCSV,
  getEventAttendance,
  manualCheckIn,
  removeAttendance,
  setAttendanceStatus,
  type AttStatus,
  type AttendanceRow,
} from '@/lib/attendance';
import { useAuth } from '@/lib/auth';
import { deleteEvent, getEvent, getQrToken, setEventStatus, type CloudEvent } from '@/lib/events';
import { listExcuseInbox, reviewExcuse, type Excuse } from '@/lib/excuses';
import { PHASE_META, eventPhase, formatDateTime, formatRange, formatTime, relativeTo } from '@/lib/format';
import { arrivalCurve } from '@/lib/insights';
import { listProfiles, type Profile } from '@/lib/profiles';
import { buildQRPayload } from '@/lib/qr';
import { STATUS_LABEL, STATUS_TONE } from '@/lib/status';
import { supabase } from '@/lib/supabase';

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, role } = useAuth();

  const [event, setEvent] = useState<CloudEvent | null>(null);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [selected, setSelected] = useState<AttendanceRow | null>(null);
  const [picker, setPicker] = useState(false);
  const [live, setLive] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [excuses, setExcuses] = useState<Excuse[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const staff = role === 'teacher' || role === 'admin';
  const canManage = !!event && (role === 'admin' || (role === 'teacher' && event.created_by === user?.id));

  const load = useCallback(async () => {
    if (!id) return;
    const ev = await getEvent(id);
    if (!ev) {
      setMissing(true);
      setLoading(false);
      return;
    }
    setEvent(ev);
    const all = await getEventAttendance(id); // RLS: students only ever receive their own row
    setRows(all);
    const manage = role === 'admin' || (role === 'teacher' && ev.created_by === user?.id);
    if (manage) setExcuses(await listExcuseInbox({ eventId: id, pendingOnly: true }));
    setLoading(false);
  }, [id, role, user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // REAL-TIME: refresh the list the moment a student checks in (Supabase Realtime)
  useEffect(() => {
    if (!id || !canManage) return;
    const channel = supabase
      .channel(`attendance-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance', filter: `event_id=eq.${id}` }, () => load())
      .subscribe((status) => setLive(status === 'SUBSCRIBED'));
    return () => {
      supabase.removeChannel(channel);
      setLive(false);
    };
  }, [id, canManage, load]);

  // ANTI-PROXY: fetch the live 30-second token from the server and refresh it when it expires
  useEffect(() => {
    if (!canManage || !event?.rotating_qr) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const r = await getQrToken(event.id);
      if (stop) return;
      if (r) {
        setToken(r.token);
        setExpiresAt(Date.now() + r.expires_in * 1000);
        timer = setTimeout(tick, r.expires_in * 1000 + 250);
      } else {
        timer = setTimeout(tick, 5000);
      }
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [canManage, event?.id, event?.rotating_qr]);

  useEffect(() => {
    if (!token) return;
    const i = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(i);
  }, [token]);

  if (loading) return <View style={styles.root}><LoadingState /></View>;
  if (missing || !event) {
    return (
      <View style={styles.root}>
        <EmptyState icon="alert-circle-outline" title="Event not found" message="It may have been removed." actionTitle="Go back" onAction={() => router.back()} />
      </View>
    );
  }

  const phase = eventPhase(event);
  const meta = PHASE_META[phase];
  const present = rows.filter((r) => r.status === 'present').length;
  const late = rows.filter((r) => r.status === 'late').length;
  const excused = rows.filter((r) => r.status === 'excused').length;
  const mine = rows.find((r) => r.student_id === user?.id);

  const reviewX = async (x: Excuse, approve: boolean) => {
    setBusyId(x.id);
    const { error } = await reviewExcuse(x.id, approve);
    setBusyId(null);
    if (error) Alert.alert('Could not review', error);
    else load();
  };

  const toggleStatus = async () => {
    const closing = event.status === 'open';
    const title = closing ? 'Close this event?' : 'Reopen this event?';
    const message = closing
      ? 'Students will no longer be able to check in.'
      : 'Students will be able to check in again.';

    const updateStatus = async () => {
      const { error } = await setEventStatus(
        event.id,
        closing ? 'closed' : 'open'
      );

      if (error) {
        if (Platform.OS === 'web') {
          window.alert(`Could not update event: ${error}`);
        } else {
          Alert.alert('Could not update', error);
        }
        return;
      }

      await load();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) {
        await updateStatus();
      }
      return;
    }

    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: closing ? 'Close event' : 'Reopen',
        style: closing ? 'destructive' : 'default',
        onPress: () => {
          void updateStatus();
        },
      },
    ]);
  };

  const remove = async () => {
    const performDelete = async () => {
      const { error } = await deleteEvent(event.id);

      if (error) {
        if (Platform.OS === 'web') {
          window.alert(`Could not delete event: ${error}`);
        } else {
          Alert.alert('Could not delete', error);
        }
        return;
      }

      router.back();
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this event?\n\nThis cannot be undone.')) {
        await performDelete();
      }
      return;
    }

    Alert.alert('Delete this event?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void performDelete();
        },
      },
    ]);
  };

  const changeStatus = async (r: AttendanceRow, s: AttStatus) => {
    const { error } = await setAttendanceStatus(r.id, s);
    if (error) Alert.alert('Could not update', error);
    else load();
  };

  const removeRow = async (r: AttendanceRow) => {
    const { error } = await removeAttendance(r.id);
    if (error) Alert.alert('Could not remove', error);
    else load();
  };

  const exportCsv = async () => {
    if (rows.length === 0) return Alert.alert('Nothing to export', 'No one has checked in yet.');
    const withEvent = rows.map((r) => ({ ...r, event: { title: event.title, event_code: event.event_code, venue: event.venue, start_time: event.start_time } }));
    await Share.share({ title: `${event.title} attendance`, message: attendanceToCSV(withEvent) });
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 40 }}>
      <LinearGradient colors={GRADIENTS.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Pill label={meta.label} tone={meta.tone} />
          {canManage && live && <Pill label="Realtime on" tone="success" icon="radio" />}
        </View>
        <Text style={styles.title}>{event.title}</Text>
        <InfoLine icon="location-outline" text={event.venue || 'No venue set'} />
        <InfoLine icon="calendar-outline" text={formatRange(event.start_time, event.end_time)} />
        <InfoLine icon="alarm-outline" text={`Late after ${event.late_after_minutes} min`} />
        {!!event.description && <Text style={styles.desc}>{event.description}</Text>}
      </LinearGradient>

      <View style={styles.body}>
        {/* ---------------- STUDENT VIEW ---------------- */}
        {!staff && (
          <>
            {mine ? (
              <Banner tone="success" message={`You checked in at ${formatTime(mine.scanned_at)} (${STATUS_LABEL[mine.status]}).`} />
            ) : phase === 'live' ? (
              <>
                <Banner tone="info" message="This event is live. Scan the QR code shown by your teacher." />
                <AppButton theme="primary" title="Scan QR to check in" icon="qr-code-outline" onPress={() => router.push('/scan')} />
              </>
            ) : phase === 'upcoming' ? (
              <Banner tone="info" message={`Check-in opens ${relativeTo(event.start_time)}.`} />
            ) : (
              <Banner tone="warning" message={phase === 'closed' ? 'This event is closed.' : 'This event has ended. You have no record for it.'} />
            )}
          </>
        )}

        {/* ---------------- TEACHER / ADMIN VIEW ---------------- */}
        {staff && !canManage && <Banner tone="info" message="You can view this event, but only its owner or an administrator can change it." />}

        {canManage && (
          <>
            <View style={styles.qrCard}>
              <Text style={styles.qrTitle}>{event.rotating_qr ? 'Live QR · refreshes every 30s' : 'Event QR code'}</Text>
              {event.rotating_qr && (
                <View style={styles.shield}>
                  <Ionicons name="shield-checkmark" size={14} color={COLORS.success} />
                  <Text style={styles.shieldText}>Anti-proxy ON: screenshots stop working</Text>
                </View>
              )}
              <View style={styles.qrBox}>
                {event.rotating_qr && !token ? (
                  <View style={{ width: 210, height: 210, alignItems: 'center', justifyContent: 'center' }}>
                    <LoadingState label="Getting live code…" />
                  </View>
                ) : (
                  <QRCode value={buildQRPayload(event.event_code, event.rotating_qr ? token : null)} size={210} color={COLORS.navy} />
                )}
              </View>
              <Text style={styles.code}>{event.event_code}</Text>
              {event.rotating_qr && !!token && (
                <>
                  <Text style={styles.pin}>PIN {token}</Text>
                  <View style={styles.countTrack}>
                    <View style={[styles.countFill, { width: `${Math.max(0, Math.min(100, ((expiresAt - now) / 30000) * 100))}%` }]} />
                  </View>
                </>
              )}
              <Text style={styles.qrHint}>
                {event.rotating_qr
                  ? 'Project this on screen. Students without a camera can type the event code and the PIN.'
                  : 'Project this on screen. Students scan it from the Scan tab.'}
              </Text>
              {/*<View style={{ width: '100%', marginTop: 12 }}>
                <AppButton theme="ghost" title="Share event code" icon="share-outline" compact onPress={() => Share.share({ message: `Event: ${event.title}\nCode: ${event.event_code}` })} /> 
              </View>*/}
            </View>

            <View style={styles.actions}>
              <ActionBtn icon="create-outline" label="Edit" onPress={() => router.push({ pathname: '/event-form', params: { id: event.id } } as any)} />
              {/* <ActionBtn icon="copy-outline" label="Duplicate" onPress={() => router.push({ pathname: '/event-form', params: { copyFrom: event.id } } as any)} /> */}
              <ActionBtn
                icon={event.status === 'open' ? 'lock-closed-outline' : 'lock-open-outline'}
                label={event.status === 'open' ? 'Close' : 'Reopen'}
                onPress={toggleStatus}
              />
              {role === 'admin' && <ActionBtn icon="trash-outline" label="Delete" danger onPress={remove} />}
            </View>

            <View style={styles.statsRow}>
              <Stat value={rows.length} label="Checked in" color={COLORS.primary} />
              <Stat value={present} label="Present" color={COLORS.success} />
              <Stat value={late} label="Late" color={COLORS.warning} />
              <Stat value={excused} label="Excused" color={COLORS.info} />
            </View>
          </>
        )}

        {canManage && rows.length > 0 && (
          <>
            <Text style={styles.section}>Arrival pulse</Text>
            <View style={styles.pulseCard}>
              <ArrivalChart data={arrivalCurve(event.start_time, rows)} />
              <Text style={styles.qrHint}>When students arrived compared with the start time. Orange bars are more than 10 minutes in.</Text>
            </View>
          </>
        )}

        {canManage && excuses.length > 0 && (
          <>
            <Text style={[styles.section, { marginTop: 20 }]}>Excuse requests ({excuses.length})</Text>
            {excuses.map((x) => (
              <ExcuseCard key={x.id} excuse={x} busy={busyId === x.id} onApprove={() => reviewX(x, true)} onDecline={() => reviewX(x, false)} />
            ))}
          </>
        )}

        {/* attendance list (staff only) */}
        {staff && (
          <>
            <View style={styles.listHead}>
              <Text style={styles.section}>Attendance</Text>
              {canManage && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable style={styles.smallBtn} onPress={() => setPicker(true)}>
                    <Ionicons name="person-add-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.smallBtnText}>Add student</Text>
                  </Pressable>
                 {/* <Pressable style={styles.smallBtn} onPress={exportCsv}>
                    <Ionicons name="download-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.smallBtnText}>CSV</Text> 
                  </Pressable> */}
                </View>
              )}
            </View>

            {rows.length === 0 ? (
              <EmptyState icon="people-outline" title="No check-ins yet" message="Students appear here the moment they scan the QR code." />
            ) : (
              rows.map((r) => (
                <Pressable key={r.id} style={styles.row} disabled={!canManage} onPress={() => setSelected(r)}>
                  <Avatar uri={r.student?.avatar_url} name={r.student?.full_name} size={42} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {r.student?.full_name || r.student?.email || 'Unknown student'}
                    </Text>
                    <Text style={styles.rowMeta}>{formatDateTime(r.scanned_at)}</Text>
                  </View>
                  <Pill label={STATUS_LABEL[r.status]} tone={STATUS_TONE[r.status]} />
                </Pressable>
              ))
            )}
          </>
        )}
      </View>

      <ActionSheet
        visible={!!selected}
        title={selected?.student?.full_name || 'Attendance record'}
        subtitle="Correct this record"
        onClose={() => setSelected(null)}
        options={
          selected
            ? [
                { label: 'Mark as Present', icon: 'checkmark-circle-outline', onPress: () => changeStatus(selected, 'present') },
                { label: 'Mark as Late', icon: 'alarm-outline', onPress: () => changeStatus(selected, 'late') },
                { label: 'Mark as Excused', icon: 'document-text-outline', onPress: () => changeStatus(selected, 'excused') },
                { label: 'Remove record', icon: 'trash-outline', danger: true, onPress: () => removeRow(selected) },
              ]
            : []
        }
      />

      <StudentPicker
        visible={picker}
        eventId={event.id}
        existing={new Set(rows.map((r) => r.student_id))}
        onClose={() => setPicker(false)}
        onDone={load}
      />
    </ScrollView>
  );
}

/* ---------- small pieces ---------- */

function InfoLine({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={16} color="rgba(255,255,255,0.85)" />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

function ActionBtn({ icon, label, onPress, danger }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable style={styles.actionBtn} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.actionIcon, danger && { backgroundColor: COLORS.dangerBg }]}>
        <Ionicons name={icon} size={22} color={danger ? COLORS.danger : COLORS.primary} />
      </View>
      <Text style={[styles.actionLabel, danger && { color: COLORS.danger }]}>{label}</Text>
    </Pressable>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// Teacher/admin manual check-in (e.g. a student's phone died).
function StudentPicker({
  visible,
  eventId,
  existing,
  onClose,
  onDone,
}: {
  visible: boolean;
  eventId: string;
  existing: Set<string>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [students, setStudents] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (visible) listProfiles({ role: 'student', limit: 500 }).then(setStudents);
  }, [visible]);

  const list = students
    .filter((s) => !existing.has(s.id))
    .filter((s) => {
      const q = search.trim().toLowerCase();
      return !q || (s.full_name ?? '').toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q);
    });

  const add = async (s: Profile) => {
    const { error } = await manualCheckIn(eventId, s.id, 'present');
    if (error) return Alert.alert('Could not add', error);
    onDone();
    setStudents((prev) => prev.filter((p) => p.id !== s.id));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modal}>
        <View style={styles.modalHead}>
          <Text style={styles.section}>Add student manually</Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={26} color={COLORS.textPrimary} />
          </Pressable>
        </View>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search students" />
        <ScrollView style={{ marginTop: 12 }} keyboardShouldPersistTaps="handled">
          {list.length === 0 ? (
            <EmptyState icon="people-outline" title="No students to add" message="Everyone is already checked in, or no student matches." />
          ) : (
            list.map((s) => (
              <Pressable key={s.id} style={styles.row} onPress={() => add(s)}>
                <Avatar uri={s.avatar_url} name={s.full_name} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{s.full_name || 'No name'}</Text>
                  <Text style={styles.rowMeta}>{s.email}</Text>
                </View>
                <Ionicons name="add-circle" size={26} color={COLORS.primary} />
              </Pressable>
            ))
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  hero: { padding: 20, paddingBottom: 26, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', marginTop: 12, marginBottom: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  infoText: { color: 'rgba(255,255,255,0.92)', fontSize: 14, flex: 1 },
  desc: { color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 20, marginTop: 12 },
  body: { padding: 18 },
  qrCard: { backgroundColor: COLORS.card, borderRadius: 24, padding: 20, alignItems: 'center', ...SHADOW },
  qrTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 12 },
  qrBox: { padding: 14, borderRadius: 18, borderWidth: 2, borderColor: COLORS.primaryLight, backgroundColor: '#FFFFFF' },
  code: { fontSize: 18, fontWeight: '800', letterSpacing: 2, color: COLORS.primary, marginTop: 14 },
  shield: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.successBg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginBottom: 12 },
  shieldText: { fontSize: 12, fontWeight: '800', color: COLORS.success },
  pin: { fontSize: 26, fontWeight: '800', letterSpacing: 6, color: COLORS.navy, marginTop: 6 },
  countTrack: { width: 210, height: 6, borderRadius: 3, backgroundColor: COLORS.primaryLight, marginTop: 8, overflow: 'hidden' },
  countFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.secondary },
  pulseCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 16, ...SHADOW },
  qrHint: { fontSize: 12.5, color: COLORS.textSecondary, textAlign: 'center', marginTop: 4 },
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 16 },
  actionBtn: { alignItems: 'center', gap: 6, minWidth: 64 },
  actionIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary },
  statsRow: { flexDirection: 'row', backgroundColor: COLORS.card, borderRadius: 18, paddingVertical: 14, marginTop: 16, ...SHADOW },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: '800' },
  statLabel: { fontSize: 11.5, color: COLORS.textSecondary, fontWeight: '700' },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 8 },
  section: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999 },
  smallBtnText: { color: COLORS.primary, fontWeight: '800', fontSize: 12.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.card, borderRadius: 16, padding: 12, marginBottom: 8, ...SHADOW },
  rowName: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  rowMeta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 1 },
  modal: { flex: 1, backgroundColor: COLORS.background, padding: 18, paddingTop: 56 },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
});
