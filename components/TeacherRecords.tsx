import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import AppButton from '@/components/AppButton';
import Avatar from '@/components/Avatar';
import ExcuseCard from '@/components/ExcuseCard';
import Pill from '@/components/Pill';
import ReceiptVerifier from '@/components/ReceiptVerifier';
import Reveal from '@/components/Reveal';
import ScreenHeader from '@/components/ScreenHeader';
import StatCard from '@/components/StatCard';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, SHADOW } from '@/constants/colors';
import { attendanceToCSV, getAllAttendance, getStatusCounts, type AttendanceRow } from '@/lib/attendance';
import { useAuth } from '@/lib/auth';
import { listEvents, type CloudEvent } from '@/lib/events';
import { listExcuseInbox, reviewExcuse, type Excuse } from '@/lib/excuses';
import { formatDate } from '@/lib/format';
import { attentionList, type AtRisk } from '@/lib/insights';

type Summary = { event: CloudEvent; present: number; late: number; excused: number };

export default function TeacherRecords() {
  const { user } = useAuth();
  const [items, setItems] = useState<Summary[]>([]);
  const [excuses, setExcuses] = useState<Excuse[]>([]);
  const [atRisk, setAtRisk] = useState<AtRisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [verify, setVerify] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const [events, rows, inbox] = await Promise.all([
      listEvents({ mine: user.id }),
      getAllAttendance(1000),
      listExcuseInbox({ pendingOnly: true }),
    ]);
    const counts = await getStatusCounts(events.map((e) => e.id));
    setItems(
      events.map((e) => ({
        event: e,
        present: counts[e.id]?.present ?? 0,
        late: counts[e.id]?.late ?? 0,
        excused: counts[e.id]?.excused ?? 0,
      }))
    );
    setAtRisk(attentionList(events, rows as AttendanceRow[]));
    setExcuses(inbox);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const review = async (x: Excuse, approve: boolean) => {
    setBusyId(x.id);
    const { error } = await reviewExcuse(x.id, approve);
    setBusyId(null);
    if (error) Alert.alert('Could not review', error);
    else load();
  };

  const exportAll = async () => {
    const rows = await getAllAttendance(1000);
    if (rows.length === 0) return Alert.alert('Nothing to export', 'There are no attendance records yet.');
    await Share.share({ title: 'QR-ATT attendance', message: attendanceToCSV(rows) });
  };

  const total = items.reduce((n, i) => n + i.present + i.late + i.excused, 0);

  return (
    <View style={styles.root}>
      <ScreenHeader title="Class insights" subtitle="Excuses, attention radar and summaries" />
      {loading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.event.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          ListHeaderComponent={
            <View>
              <View style={styles.row}>
                <StatCard icon="albums" value={items.length} label="Events" />
                <StatCard icon="people" value={total} label="Check-ins" tone="success" />
                <StatCard icon="mail-unread" value={excuses.length} label="Excuses" tone="warning" />
              </View>
              <View style={{ height: 12 }} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <AppButton theme="ghost" title="Verify receipt" icon="shield-checkmark-outline" onPress={() => setVerify(true)} compact />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton theme="ghost" title="Export CSV" icon="share-outline" onPress={exportAll} compact />
                </View>
              </View>

              <Text style={styles.section}>Excuse inbox {excuses.length > 0 ? `(${excuses.length})` : ''}</Text>
              {excuses.length === 0 ? (
                <Text style={styles.empty}>No pending excuse requests.</Text>
              ) : (
                excuses.map((x) => (
                  <ExcuseCard key={x.id} excuse={x} busy={busyId === x.id} onApprove={() => review(x, true)} onDecline={() => review(x, false)} />
                ))
              )}

              <Text style={styles.section}>Attention radar</Text>
              {atRisk.length === 0 ? (
                <Text style={styles.empty}>No one has missed 2+ events in a row. Great engagement!</Text>
              ) : (
                atRisk.map((s) => (
                  <View key={s.studentId} style={styles.riskCard}>
                    <Avatar name={s.name} size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle} numberOfLines={1}>{s.name}</Text>
                      <Text style={styles.meta}>Attended {s.attended} of {s.total} finished events</Text>
                    </View>
                    <Pill label={`${s.missedStreak} missed`} tone="danger" icon="alert" />
                  </View>
                ))
              )}

              <Text style={styles.section}>Event summaries</Text>
            </View>
          }
          ListEmptyComponent={<EmptyState icon="document-text-outline" title="No events yet" message="Create an event to start collecting attendance." />}
          renderItem={({ item, index }) => {
            const sum = item.present + item.late + item.excused;
            return (
              <Reveal index={index}>
                <Pressable style={styles.sumCard} onPress={() => router.push(`/event/${item.event.id}` as any)}>
                  <View style={styles.sumTop}>
                    <Text style={[styles.cardTitle, { flex: 1 }]} numberOfLines={1}>{item.event.title}</Text>
                    <Text style={styles.sumTotal}>{sum}</Text>
                  </View>
                  <Text style={styles.meta}>{formatDate(item.event.start_time)} · {item.event.venue || 'No venue'}</Text>
                  <View style={styles.bar}>
                    {sum > 0 && (
                      <>
                        <View style={{ flex: item.present, backgroundColor: '#10B981' }} />
                        <View style={{ flex: item.late, backgroundColor: '#F59E0B' }} />
                        <View style={{ flex: item.excused, backgroundColor: COLORS.primaryBright }} />
                      </>
                    )}
                  </View>
                  <View style={styles.legend}>
                    <Pill label={`${item.present} present`} tone="success" />
                    <Pill label={`${item.late} late`} tone="warning" />
                    <Pill label={`${item.excused} excused`} tone="info" />
                    {item.event.rotating_qr && <Pill label="Anti-proxy" tone="primary" icon="shield-checkmark" />}
                  </View>
                </Pressable>
              </Reveal>
            );
          }}
        />
      )}
      <ReceiptVerifier visible={verify} onClose={() => setVerify(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: 18, paddingBottom: 130 },
  row: { flexDirection: 'row', gap: 10 },
  section: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginTop: 20, marginBottom: 10 },
  empty: { fontSize: 14, color: COLORS.textSecondary, backgroundColor: COLORS.card, borderRadius: 14, padding: 14 },
  riskCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.card, borderRadius: 16, padding: 12, marginBottom: 8, ...SHADOW },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  meta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  sumCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, marginBottom: 12, ...SHADOW },
  sumTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sumTotal: { fontSize: 22, fontWeight: '800', color: COLORS.primary },
  bar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: COLORS.primaryLight, marginTop: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
});
