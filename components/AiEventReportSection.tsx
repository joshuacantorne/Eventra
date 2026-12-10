import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import {
  computePeriodReport,
  generateAiSummary,
  type ReportInputEvent,
  type ReportInputRecord,
  type ReportPeriod,
} from '@/lib/aiReport';

type Props = {
  events: ReportInputEvent[];
  records?: ReportInputRecord[];
  onPressEvent?: (eventId: string) => void;
};

const PERIODS: Array<{ key: ReportPeriod; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { key: 'day', label: 'Daily', icon: 'today-outline' },
  { key: 'month', label: 'Month', icon: 'calendar-outline' },
  { key: 'year', label: 'Year', icon: 'stats-chart-outline' },
];

export default function AiEventReportSection({ events, records, onPressEvent }: Props) {
  const [period, setPeriod] = useState<ReportPeriod>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [aiText, setAiText] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);

  const report = useMemo(
    () => computePeriodReport({ events, records, period, anchorDate }),
    [events, records, period, anchorDate]
  );

  const runSummary = async () => {
    setAiLoading(true);
    const next = await generateAiSummary(report);
    setAiText(next);
    setAiLoading(false);
  };

  useEffect(() => {
    setAiText(report.summaryText);
    void runSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report.period, report.periodLabel, report.totalEvents, report.totalAttendance]);

  const stepAnchor = (delta: number) => {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (period === 'day') next.setDate(next.getDate() + delta);
      else if (period === 'month') next.setMonth(next.getMonth() + delta);
      else next.setFullYear(next.getFullYear() + delta);
      return next;
    });
  };

  return (
    <View style={styles.wrap}>
      {/* Period Selector: Daily / Month / Year */}
      <View style={styles.segmentCard}>
        {PERIODS.map((p) => {
          const active = period === p.key;
          return (
            <Pressable
              key={p.key}
              onPress={() => setPeriod(p.key)}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
            >
              <Ionicons
                name={p.icon}
                size={16}
                color={active ? COLORS.primary : COLORS.textSecondary}
              />
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Date / Period Navigator */}
      <View style={styles.dateBar}>
        <Pressable onPress={() => stepAnchor(-1)} style={styles.dateStepBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={18} color={COLORS.textPrimary} />
        </Pressable>

        <Pressable onPress={() => setAnchorDate(new Date())} style={styles.dateCenter}>
          <Text style={styles.dateTitle}>{report.periodLabel}</Text>
          <Text style={styles.dateSub}>Tap to jump to current {period}</Text>
        </Pressable>

        <Pressable onPress={() => stepAnchor(1)} style={styles.dateStepBtn} hitSlop={8}>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textPrimary} />
        </Pressable>
      </View>

      {/* Overall Report Hero Card (EVENTRA gradient palette) */}
      <LinearGradient
        colors={GRADIENTS.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.heroGlow} />
        <View style={styles.heroTop}>
          <View style={styles.heroIconBox}>
            <Ionicons name="bar-chart" size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Overall Report</Text>
            <Text style={styles.heroSub}>
              {report.period.toUpperCase()} attendance across {report.periodLabel}
            </Text>
          </View>
        </View>

        <View style={styles.heroMetricsRow}>
          <View style={styles.heroMetric}>
            <Ionicons name="calendar-outline" size={18} color="rgba(255,255,255,0.85)" />
            <Text style={styles.heroNum}>{report.totalEvents}</Text>
            <Text style={styles.heroLabel}>Total Events</Text>
          </View>

          <View style={styles.heroDivider} />

          <View style={styles.heroMetric}>
            <Ionicons name="people-outline" size={18} color="rgba(255,255,255,0.85)" />
            <Text style={styles.heroNum}>{report.totalAttendance}</Text>
            <Text style={styles.heroLabel}>Attendance</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Report Details Card */}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={styles.softIcon}>
            <Ionicons name="pulse" size={18} color={COLORS.primary} />
          </View>
          <View>
            <Text style={styles.cardTitle}>Report Details</Text>
            <Text style={styles.cardSub}>Attendance activity breakdown</Text>
          </View>
        </View>

        <View style={styles.detailRow}>
          <View style={styles.dotGroup}>
            <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
            <Text style={styles.detailLabel}>Events with attendance</Text>
          </View>
          <Text style={styles.detailValue}>{report.eventsWithAttendance}</Text>
        </View>

        <View style={[styles.detailRow, styles.detailBorder]}>
          <View style={styles.dotGroup}>
            <View style={[styles.dot, { backgroundColor: COLORS.textMuted }]} />
            <Text style={styles.detailLabel}>Events without attendance</Text>
          </View>
          <Text style={styles.detailValue}>{report.eventsWithoutAttendance}</Text>
        </View>

        <View style={[styles.detailRow, styles.detailBorder]}>
          <View style={styles.dotGroup}>
            <View style={[styles.dot, { backgroundColor: COLORS.primary }]} />
            <Text style={styles.detailLabel}>Avg check-ins per event</Text>
          </View>
          <Text style={styles.detailValue}>{report.avgPerEvent}</Text>
        </View>
      </View>

      {/* AI Summary Card */}
      <View style={styles.aiCard}>
        <View style={styles.aiTop}>
          <View style={styles.aiBadge}>
            <Ionicons name="sparkles" size={14} color={COLORS.primary} />
            <Text style={styles.aiBadgeText}>AI SUMMARY</Text>
          </View>

          <Pressable
            onPress={() => void runSummary()}
            disabled={aiLoading}
            style={styles.regenBtn}
            hitSlop={8}
          >
            {aiLoading ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <>
                <Ionicons name="refresh" size={14} color={COLORS.primary} />
                <Text style={styles.regenText}>Refresh</Text>
              </>
            )}
          </Pressable>
        </View>

        <Text style={styles.aiText}>{aiText || report.summaryText}</Text>
      </View>

      {/* Event Summary List */}
      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>Event Summary</Text>
        <Text style={styles.sectionSub}>Attendance by event</Text>
      </View>

      {report.events.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="calendar-clear-outline" size={24} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No events in {report.periodLabel}</Text>
          <Text style={styles.emptyDesc}>
            Try switching between Daily, Month, or Year or stepping to another date.
          </Text>
        </View>
      ) : (
        report.events.map((ev) => {
          const CardWrap = onPressEvent ? Pressable : View;
          return (
            <CardWrap
              key={ev.id}
              style={styles.eventCard}
              {...(onPressEvent ? { onPress: () => onPressEvent(ev.id) } : {})}
            >
              <View style={styles.eventTop}>
                <View style={styles.eventIconBox}>
                  <Ionicons name="calendar" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eventTitle} numberOfLines={1}>
                    {ev.title}
                  </Text>
                  <Text style={styles.eventMeta} numberOfLines={1}>
                    {ev.venue} · {ev.organizer}
                  </Text>
                </View>
              </View>

              <View style={styles.timeRow}>
                <Ionicons name="time-outline" size={14} color={COLORS.textSecondary} />
                <Text style={styles.timeText}>{ev.whenLabel}</Text>
              </View>

              <View style={styles.presentPill}>
                <Ionicons
                  name="people"
                  size={15}
                  color={ev.presentCount > 0 ? COLORS.success : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.presentText,
                    { color: ev.presentCount > 0 ? COLORS.success : COLORS.textSecondary },
                  ]}
                >
                  {ev.presentCount} {ev.presentCount === 1 ? 'student' : 'students'} present
                </Text>
              </View>
            </CardWrap>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  segmentCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    ...SHADOW,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.primaryLight,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOW,
  },
  dateStepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: { alignItems: 'center' },
  dateTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.textPrimary },
  dateSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
  heroCard: {
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    ...SHADOW,
  },
  heroGlow: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    right: -45,
    top: -55,
    backgroundColor: 'rgba(6, 182, 212, 0.22)',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  heroIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 12.5, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    paddingVertical: 14,
  },
  heroMetric: { flex: 1, alignItems: 'center', gap: 4 },
  heroDivider: {
    width: 1,
    height: 44,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroNum: { fontSize: 24, fontWeight: '900', color: '#FFFFFF' },
  heroLabel: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOW,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  softIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  cardSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  detailBorder: { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
  dotGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  detailLabel: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  detailValue: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  aiCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    ...SHADOW,
  },
  aiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.primary,
  },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  regenText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  aiText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  listHeader: { marginTop: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  sectionSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.textPrimary },
  emptyDesc: { fontSize: 12.5, color: COLORS.textSecondary, textAlign: 'center' },
  eventCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 10,
    ...SHADOW,
  },
  eventTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eventIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  eventMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
  presentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  presentText: { fontSize: 13, fontWeight: '800' },
});