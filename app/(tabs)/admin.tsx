import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import AppButton from '@/components/AppButton';
import Banner from '@/components/Banner';
import Heatmap from '@/components/Heatmap';
import Pill, { TONES } from '@/components/Pill';
import ReceiptVerifier from '@/components/ReceiptVerifier';
import Reveal from '@/components/Reveal';
import ScreenHeader from '@/components/ScreenHeader';
import StatCard from '@/components/StatCard';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, SHADOW } from '@/constants/colors';
import { attendanceToCSV, getAllAttendance, type AttendanceRow } from '@/lib/attendance';
import { useAuth } from '@/lib/auth';
import { AUDIT_META, listAudit, type AuditEntry } from '@/lib/audit';
import { listExcuseInbox } from '@/lib/excuses';
import { formatDateTime, relativeTo } from '@/lib/format';
import { heatmap, integrityAlerts, peakHour, type IntegrityAlert } from '@/lib/insights';
import { getAdminOverview, type AdminOverview } from '@/lib/stats';

type Data = {
  rows: AttendanceRow[];
  audit: AuditEntry[];
  overview: AdminOverview;
  pendingExcuses: number;
};

// Admin "Control Center": integrity alerts, campus heatmap, audit trail, receipt verifier, reports.
export default function AdminScreen() {
  const { role } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [verify, setVerify] = useState(false);

  const load = useCallback(async () => {
    const [rows, audit, overview, excuses] = await Promise.all([
      getAllAttendance(1000),
      listAudit(40),
      getAdminOverview(),
      listExcuseInbox({ pendingOnly: true }),
    ]);
    setData({ rows, audit, overview, pendingExcuses: excuses.length });
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (role !== 'admin') {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Control center" />
        <EmptyState icon="lock-closed-outline" title="Administrators only" message="You do not have permission to open this screen." />
      </View>
    );
  }

  const exportAll = async () => {
    if (!data || data.rows.length === 0) return Alert.alert('Nothing to export', 'There are no attendance records yet.');
    await Share.share({ title: 'QR-ATT full attendance report', message: attendanceToCSV(data.rows) });
  };

  const alerts: IntegrityAlert[] = data ? integrityAlerts(data.rows) : [];
  const hm = data ? heatmap(data.rows, 6) : null;
  const peak = data ? peakHour(data.rows) : null;
  const o = data?.overview;
  const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;

  return (
    <View style={styles.root}>
      <ScreenHeader title="Control center" subtitle="Integrity, activity and accountability" />
      {loading || !data || !hm || !o ? (
        <LoadingState />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.primary} />}
        >
          <Reveal>
            <View style={styles.row}>
              <StatCard icon="today" value={o.checkinsToday} label="Today" />
              <StatCard icon="alert-circle" value={alerts.length} label="Alerts" tone={alerts.length ? 'danger' : 'success'} />
              <StatCard icon="mail-unread" value={data.pendingExcuses} label="Excuses" tone="warning" />
            </View>
          </Reveal>

          {/* 1. INTEGRITY ALERTS */}
          <Text style={styles.section}>Integrity alerts</Text>
          {alerts.length === 0 ? (
            <Banner tone="success" message="No suspicious attendance patterns detected." />
          ) : (
            alerts.map((a, i) => (
              <Reveal key={a.id} index={i}>
                <View style={styles.alert}>
                  <View style={[styles.alertIcon, { backgroundColor: a.kind === 'burst' ? COLORS.warningBg : COLORS.dangerBg }]}>
                    <Ionicons name={a.kind === 'burst' ? 'flash' : 'git-compare'} size={20} color={a.kind === 'burst' ? COLORS.warning : COLORS.danger} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.alertTitle}>{a.title}</Text>
                    <Text style={styles.meta}>{a.detail}</Text>
                  </View>
                </View>
              </Reveal>
            ))
          )}

          {/* 2. CAMPUS PULSE HEATMAP */}
          <Text style={styles.section}>Campus pulse · last 6 weeks</Text>
          <View style={styles.card}>
            <Heatmap counts={hm.counts} max={hm.max} weeks={hm.weeks} start={hm.start} />
            <Text style={[styles.meta, { textAlign: 'center', marginTop: 10 }]}>
              {peak ? `Busiest check-in hour: ${hourLabel(peak.hour)} (${peak.count} check-ins)` : 'No check-ins yet.'}
            </Text>
          </View>

          {/* 3. AUDIT TRAIL */}
          <Text style={styles.section}>Audit trail</Text>
          {data.audit.length === 0 ? (
            <EmptyState icon="reader-outline" title="No activity logged yet" message="Role changes, event edits and attendance corrections are recorded here." />
          ) : (
            <View style={styles.card}>
              {data.audit.map((e, i) => {
                const m = AUDIT_META[e.action] ?? { label: e.action, icon: 'ellipse', tone: 'neutral' as const };
                const t = TONES[m.tone];
                const extra =
                  e.action === 'role_changed'
                    ? `${e.details?.from} → ${e.details?.to}`
                    : e.details?.event
                      ? String(e.details.event) + (e.details.to ? ` (${e.details.from} → ${e.details.to})` : '')
                      : '';
                return (
                  <View key={e.id} style={[styles.logRow, i > 0 && styles.logBorder]}>
                    <View style={[styles.logIcon, { backgroundColor: t.bg }]}>
                      <Ionicons name={m.icon as keyof typeof Ionicons.glyphMap} size={16} color={t.fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.logText}>
                        <Text style={styles.logStrong}>{e.actor_name ?? 'System'}</Text> {m.label}{' '}
                        <Text style={styles.logStrong}>{e.target_label}</Text>
                      </Text>
                      {!!extra && <Text style={styles.meta}>{extra}</Text>}
                      <Text style={styles.time}>{relativeTo(e.created_at)} · {formatDateTime(e.created_at)}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* 4. TOOLS */}
          <Text style={styles.section}>Tools</Text>
          <AppButton theme="ghost" title="Verify a student's receipt" icon="shield-checkmark-outline" onPress={() => setVerify(true)} />
          <AppButton theme="ghost" title="Export full attendance report (CSV)" icon="share-outline" onPress={exportAll} />
          <AppButton theme="ghost" title="Manage users" icon="people-outline" onPress={() => router.push('/users')} />
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Pill label={`${o.users} users`} tone="info" />
            <Pill label={`${o.events} events`} tone="info" />
            <Pill label={`${o.checkinsTotal} check-ins`} tone="info" />
          </View>
        </ScrollView>
      )}
      <ReceiptVerifier visible={verify} onClose={() => setVerify(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingBottom: 130 },
  row: { flexDirection: 'row', gap: 10 },
  section: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginTop: 20, marginBottom: 10 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 16, ...SHADOW },
  alert: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 16, padding: 12, marginBottom: 8, ...SHADOW },
  alertIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  alertTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.textPrimary },
  meta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2, lineHeight: 17 },
  logRow: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  logBorder: { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
  logIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  logText: { fontSize: 14, color: COLORS.textPrimary, lineHeight: 19 },
  logStrong: { fontWeight: '800' },
  time: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },
});
