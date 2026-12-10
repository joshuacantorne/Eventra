import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import ActionSheet from '@/components/ActionSheet';
import AppButton from '@/components/AppButton';
import Banner from '@/components/Banner';
import Field from '@/components/Field';
import FilterChips from '@/components/FilterChips';
import Pill from '@/components/Pill';
import Reveal from '@/components/Reveal';
import Ring from '@/components/Ring';
import ScreenHeader from '@/components/ScreenHeader';
import Segmented from '@/components/Segmented';
import StatCard from '@/components/StatCard';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import { getMyHistory, type AttStatus, type AttendanceRow } from '@/lib/attendance';
import { useAuth } from '@/lib/auth';
import { listEvents, type CloudEvent } from '@/lib/events';
import { dayNumber, eventPhase, formatDate, formatDateTime, formatTime, monthShort } from '@/lib/format';
import { listMyExcuses, requestExcuse, type Excuse } from '@/lib/excuses';
import { passportOf } from '@/lib/insights';
import { STATUS_LABEL, STATUS_TONE } from '@/lib/status';

type Tab = 'records' | 'passport' | 'excuses';

export default function StudentHub() {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState<Tab>('records');
  const [history, setHistory] = useState<AttendanceRow[]>([]);
  const [events, setEvents] = useState<CloudEvent[]>([]);
  const [excuses, setExcuses] = useState<Excuse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const [h, e, x] = await Promise.all([getMyHistory(user.id), listEvents(), listMyExcuses(user.id)]);
    setHistory(h);
    setEvents(e);
    setExcuses(x);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const pp = passportOf(history, events);
  const pendingCount = excuses.filter((x) => x.status === 'pending').length;

  return (
    <View style={styles.root}>
      <ScreenHeader title="My hub" subtitle={`${profile?.full_name ?? 'Student'} · Level ${pp.level} ${pp.title}`}>
        <Segmented
          onDark
          value={tab}
          onChange={setTab}
          options={[
            { key: 'records', label: 'Records', icon: 'time-outline' },
            { key: 'passport', label: 'Passport', icon: 'ribbon-outline' },
            { key: 'excuses', label: pendingCount ? `Excuses (${pendingCount})` : 'Excuses', icon: 'document-text-outline' },
          ]}
        />
      </ScreenHeader>

      {loading ? (
        <LoadingState />
      ) : tab === 'records' ? (
        <Records rows={history} refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
      ) : tab === 'passport' ? (
        <Passport history={history} pp={pp} />
      ) : (
        <Excuses
          events={events}
          history={history}
          excuses={excuses}
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
          onChanged={load}
        />
      )}
    </View>
  );
}

/* ------------------------------ RECORDS ------------------------------ */

function Records({ rows, refreshing, onRefresh }: { rows: AttendanceRow[]; refreshing: boolean; onRefresh: () => void }) {
  const { profile } = useAuth();
  const [filter, setFilter] = useState<'all' | AttStatus>('all');
  const [selected, setSelected] = useState<AttendanceRow | null>(null);

  const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
  const count = (s: AttStatus) => rows.filter((r) => r.status === s).length;

  const shareReceipt = (r: AttendanceRow) =>
    Share.share({
      title: 'QR-ATT verified receipt',
      message:
        `QR-ATT verified attendance receipt\n` +
        `Student: ${profile?.full_name ?? ''}\n` +
        `Event: ${r.event?.title ?? ''}\n` +
        `When: ${formatDateTime(r.scanned_at)}\n` +
        `Status: ${STATUS_LABEL[r.status]}\n` +
        `Receipt code: ${r.receipt_code}\n` +
        `A teacher or administrator can verify this code inside the QR-ATT app.`,
    });

  return (
    <>
      <FlatList
        data={shown}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View>
            <View style={styles.row}>
              <StatCard icon="checkmark-done" value={rows.length} label="Total" />
              <StatCard icon="checkmark-circle" value={count('present')} label="On time" tone="success" />
              <StatCard icon="alarm" value={count('late')} label="Late" tone="warning" />
            </View>
            <FilterChips
              options={[
                { key: 'all', label: 'All' },
                { key: 'present', label: 'Present' },
                { key: 'late', label: 'Late' },
                { key: 'excused', label: 'Excused' },
              ]}
              value={filter}
              onChange={setFilter}
            />
          </View>
        }
        ListEmptyComponent={
          <EmptyState icon="time-outline" title="No records yet" message="Scan an event QR code to record your first attendance." actionTitle="Scan now" onAction={() => router.push('/scan')} />
        }
        renderItem={({ item, index }) => (
          <Reveal index={index}>
            <Pressable style={styles.card} onPress={() => setSelected(item)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.event?.title ?? 'Event'}</Text>
                <Text style={styles.meta}>
                  {formatDate(item.scanned_at)} · {formatTime(item.scanned_at)}
                </Text>
                {!!item.event?.venue && <Text style={styles.meta}>{item.event.venue}</Text>}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Pill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
                <Ionicons name="shield-checkmark" size={16} color={COLORS.primary} />
              </View>
            </Pressable>
          </Reveal>
        )}
      />

      <ActionSheet
        visible={!!selected}
        title={selected?.event?.title ?? 'Attendance'}
        subtitle={selected ? formatDateTime(selected.scanned_at) : undefined}
        onClose={() => setSelected(null)}
        options={
          selected
            ? [
                { label: 'Share verified receipt', icon: 'share-social-outline', onPress: () => shareReceipt(selected) },
                { label: 'Open event', icon: 'open-outline', onPress: () => router.push(`/event/${selected.event_id}` as any) },
              ]
            : []
        }
      >
        {selected?.receipt_code && (
          <View style={styles.receipt}>
            <Text style={styles.receiptLabel}>VERIFIED RECEIPT CODE</Text>
            <Text style={styles.receiptCode}>{selected.receipt_code}</Text>
            <Text style={styles.receiptHint}>Show this to a teacher or admin as proof you attended. They can verify it in the app.</Text>
          </View>
        )}
      </ActionSheet>
    </>
  );
}

/* ------------------------------ PASSPORT ----------------------------- */

function Passport({ history, pp }: { history: AttendanceRow[]; pp: ReturnType<typeof passportOf> }) {
  const earned = pp.badges.filter((b) => b.earned).length;
  return (
    <FlatList
      data={[0]}
      keyExtractor={() => 'p'}
      contentContainerStyle={styles.list}
      renderItem={() => (
        <View>
          <Reveal>
            <View style={styles.levelCard}>
              <Ring value={Math.round((pp.intoLevel / pp.perLevel) * 100)} label={`Lv ${pp.level}`} />
              <View style={{ flex: 1 }}>
                <Text style={styles.levelTitle}>{pp.title}</Text>
                <Text style={styles.meta}>{pp.xp} XP earned</Text>
                <Text style={[styles.meta, { marginTop: 6 }]}>
                  {pp.perLevel - pp.intoLevel} XP to level {pp.level + 1}
                </Text>
                <Text style={styles.xpHint}>On time +10 · Early bird +5 · Late +5 · Excused +3</Text>
              </View>
            </View>
          </Reveal>

          <Text style={styles.section}>Badges · {earned}/{pp.badges.length}</Text>
          <View style={styles.badgeGrid}>
            {pp.badges.map((b, i) => (
              <Reveal key={b.key} index={i} style={{ width: '48%' }}>
                <View style={[styles.badge, !b.earned && { opacity: 0.55 }]}>
                  <LinearGradient
                    colors={b.earned ? GRADIENTS.action : ['#CBD5E1', '#94A3B8']}
                    style={styles.badgeIcon}
                  >
                    <Ionicons name={(b.earned ? b.icon : 'lock-closed') as keyof typeof Ionicons.glyphMap} size={22} color="#FFFFFF" />
                  </LinearGradient>
                  <Text style={styles.badgeTitle}>{b.title}</Text>
                  <Text style={styles.badgeDesc}>{b.desc}</Text>
                </View>
              </Reveal>
            ))}
          </View>

          <Text style={styles.section}>Stamp wall</Text>
          {history.length === 0 ? (
            <EmptyState icon="ribbon-outline" title="No stamps yet" message="Every event you attend adds a stamp to your passport." />
          ) : (
            <View style={styles.stampGrid}>
              {history.map((h, i) => (
                <Reveal key={h.id} index={i}>
                  <LinearGradient
                    colors={h.status === 'late' ? GRADIENTS.warm : h.status === 'excused' ? ['#5B7CFF', '#1E3FD6'] : GRADIENTS.action}
                    style={styles.stamp}
                  >
                    <Text style={styles.stampMonth}>{monthShort(h.event?.start_time ?? h.scanned_at)}</Text>
                    <Text style={styles.stampDay}>{dayNumber(h.event?.start_time ?? h.scanned_at)}</Text>
                  </LinearGradient>
                </Reveal>
              ))}
            </View>
          )}
        </View>
      )}
    />
  );
}

/* ------------------------------ EXCUSES ------------------------------ */

function Excuses({
  events,
  history,
  excuses,
  refreshing,
  onRefresh,
  onChanged,
}: {
  events: CloudEvent[];
  history: AttendanceRow[];
  excuses: Excuse[];
  refreshing: boolean;
  onRefresh: () => void;
  onChanged: () => void;
}) {
  const [target, setTarget] = useState<CloudEvent | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const attended = new Set(history.map((h) => h.event_id));
  const requested = new Set(excuses.map((x) => x.event_id));
  const missed = events
    .filter((e) => {
      const p = eventPhase(e);
      return (p === 'ended' || p === 'closed') && !attended.has(e.id) && !requested.has(e.id);
    })
    .sort((a, b) => (b.start_time ?? '').localeCompare(a.start_time ?? ''));

  const send = async () => {
    if (!target) return;
    setBusy(true);
    setError(null);
    const { error: e } = await requestExcuse(target.id, reason);
    setBusy(false);
    if (e) return setError(e);
    setTarget(null);
    setReason('');
    Alert.alert('Request sent', 'Your teacher will review it. If approved, the event shows as Excused.');
    onChanged();
  };

  const TONE = { pending: 'warning', approved: 'success', declined: 'danger' } as const;

  return (
    <>
      <FlatList
        data={excuses}
        keyExtractor={(x) => x.id}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View>
            <Text style={styles.section}>Events you missed</Text>
            {missed.length === 0 ? (
              <Banner tone="success" message="Nothing to explain. You have no unexcused absences." />
            ) : (
              missed.slice(0, 6).map((e) => (
                <View key={e.id} style={styles.card}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{e.title}</Text>
                    <Text style={styles.meta}>{formatDate(e.start_time)}</Text>
                  </View>
                  <Pressable
                    style={styles.smallBtn}
                    onPress={() => {
                      setTarget(e);
                      setReason('');
                      setError(null);
                    }}
                  >
                    <Text style={styles.smallBtnText}>Request excuse</Text>
                  </Pressable>
                </View>
              ))
            )}
            <Text style={styles.section}>My requests</Text>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="document-text-outline" title="No requests yet" message="Missed an event for a good reason? Send an excuse request above." />}
        renderItem={({ item, index }) => (
          <Reveal index={index}>
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.event?.title ?? 'Event'}</Text>
                <Text style={styles.meta} numberOfLines={2}>“{item.reason}”</Text>
                <Text style={styles.meta}>Sent {formatDate(item.created_at)}</Text>
              </View>
              <Pill label={item.status} tone={TONE[item.status]} />
            </View>
          </Reveal>
        )}
      />

      <ActionSheet visible={!!target} title="Request an excuse" subtitle={target?.title} onClose={() => setTarget(null)}>
        {!!error && <Banner tone="danger" message={error} />}
        <Field
          label="Why did you miss it?"
          value={reason}
          onChangeText={setReason}
          placeholder="e.g. I had a medical appointment"
          multiline
          maxLength={300}
          style={{ minHeight: 90, textAlignVertical: 'top' }}
          hint={`${reason.length}/300`}
        />
        <View style={{ marginTop: 14 }}>
          <AppButton theme="primary" title="Send request" icon="paper-plane-outline" loading={busy} onPress={send} />
        </View>
      </ActionSheet>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: 18, paddingBottom: 130 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  section: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginTop: 16, marginBottom: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.card, borderRadius: 16, padding: 14, marginBottom: 10, ...SHADOW },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  meta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  receipt: { alignItems: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 16, padding: 16, marginTop: 8 },
  receiptLabel: { fontSize: 11, fontWeight: '800', color: COLORS.primary, letterSpacing: 1 },
  receiptCode: { fontSize: 30, fontWeight: '800', letterSpacing: 4, color: COLORS.navy, marginTop: 4 },
  receiptHint: { fontSize: 12.5, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6, lineHeight: 18 },
  levelCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: COLORS.card, borderRadius: 22, padding: 18, ...SHADOW },
  levelTitle: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary },
  xpHint: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 8 },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  badge: { backgroundColor: COLORS.card, borderRadius: 18, padding: 14, alignItems: 'center', ...SHADOW },
  badgeIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  badgeTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
  badgeDesc: { fontSize: 11.5, color: COLORS.textSecondary, textAlign: 'center', marginTop: 3, lineHeight: 16 },
  stampGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stamp: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFFFF', ...SHADOW },
  stampMonth: { color: 'rgba(255,255,255,0.9)', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  stampDay: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: -2 },
  smallBtn: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  smallBtnText: { color: COLORS.primary, fontWeight: '800', fontSize: 12.5 },
});
