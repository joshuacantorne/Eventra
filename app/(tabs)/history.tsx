import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import AiEventReportSection from '@/components/AiEventReportSection';
import EventCard from '@/components/EventCard';
import Pill from '@/components/Pill';
import ScreenHeader from '@/components/ScreenHeader';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, SHADOW } from '@/constants/colors';
import { getMyHistory } from '@/lib/attendance';
import { useAuth } from '@/lib/auth';
import { listEvents, type CloudEvent } from '@/lib/events';
import { listExcuseInbox } from '@/lib/excuses';
import { formatDate, formatTime } from '@/lib/format';

type ViewMode = 'records' | 'ai-report';

export default function HistoryScreen() {
  const { user, role } = useAuth();
  const userId = user?.id;

  const [mode, setMode] = useState<ViewMode>('ai-report');
  const [events, setEvents] = useState<CloudEvent[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [excuses, setExcuses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const eventPromise =
        role === 'teacher' ? listEvents({ mine: userId }) : listEvents();
      const historyPromise =
        role === 'student' ? getMyHistory(userId) : Promise.resolve([]);
      const excusePromise =
        role === 'teacher' || role === 'admin'
          ? listExcuseInbox({ pendingOnly: false }).catch(() => [])
          : Promise.resolve([]);

      const [eventList, historyList, excuseList] = await Promise.all([
        eventPromise,
        historyPromise,
        excusePromise,
      ]);

      setEvents(Array.isArray(eventList) ? eventList : []);
      setHistory(Array.isArray(historyList) ? historyList : []);
      setExcuses(Array.isArray(excuseList) ? excuseList : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role, userId]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    void loadData();
  };

  const subtitle =
    role === 'student'
      ? 'Your check-ins & AI attendance summary'
      : role === 'teacher'
        ? 'Event logs & daily/monthly/yearly reports'
        : 'System records & AI event summaries';

  const attendedIds = new Set(
    history.map((item) => item?.event_id).filter(Boolean)
  );

  return (
    <View style={styles.root}>
      <ScreenHeader title="Records & Reports" subtitle={subtitle} />

      <View style={styles.topBar}>
        <View style={styles.switcher}>
          <Pressable
            onPress={() => setMode('ai-report')}
            style={[styles.switchBtn, mode === 'ai-report' && styles.switchBtnActive]}
          >
            <Ionicons
              name="sparkles-outline"
              size={16}
              color={mode === 'ai-report' ? COLORS.primary : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.switchText,
                mode === 'ai-report' && styles.switchTextActive,
              ]}
            >
              AI Reports
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMode('records')}
            style={[styles.switchBtn, mode === 'records' && styles.switchBtnActive]}
          >
            <Ionicons
              name="time-outline"
              size={16}
              color={mode === 'records' ? COLORS.primary : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.switchText,
                mode === 'records' && styles.switchTextActive,
              ]}
            >
              Activity Log
            </Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <LoadingState />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.primary}
            />
          }
        >
          {mode === 'ai-report' ? (
            <AiEventReportSection
              events={events}
              records={history}
              onPressEvent={(id) => router.push(`/event/${id}` as any)}
            />
          ) : role === 'student' ? (
            history.length === 0 ? (
              <EmptyState
                icon="time-outline"
                title="No attendance records yet"
                message="Scan an event QR code within 50m of the venue to record your attendance."
              />
            ) : (
              history.map((rec, idx) => {
                const matchedEvent = events.find((e) => e.id === rec.event_id);
                const when = rec.checked_in_at ?? rec.created_at;
                return (
                  <Pressable
                    key={rec.id ?? `${rec.event_id}-${idx}`}
                    style={styles.logCard}
                    onPress={() =>
                      rec.event_id && router.push(`/event/${rec.event_id}` as any)
                    }
                  >
                    <View style={styles.logTop}>
                      <View style={styles.logIcon}>
                        <Ionicons
                          name="checkmark-done"
                          size={18}
                          color={COLORS.success}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.logTitle} numberOfLines={1}>
                          {matchedEvent?.title || rec.event_title || 'Campus Event'}
                        </Text>
                        <Text style={styles.logMeta} numberOfLines={1}>
                          {matchedEvent?.venue || 'Campus Venue'}
                        </Text>
                      </View>
                      <Pill
                        label={rec.status ? String(rec.status) : 'Present'}
                        tone="success"
                      />
                    </View>
                    <Text style={styles.logTime}>
                      {when
                        ? `${formatDate(when)} · ${formatTime(when)}`
                        : 'Recorded'}
                    </Text>
                  </Pressable>
                );
              })
            )
          ) : (
            <>
              {excuses.length > 0 && (
                <View style={styles.excuseBox}>
                  <Text style={styles.sectionHeading}>
                    Excuse Submissions ({excuses.length})
                  </Text>
                  {excuses.slice(0, 5).map((ex, i) => (
                    <View key={ex.id ?? i} style={styles.excuseRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.excuseTitle} numberOfLines={1}>
                          {ex.student_name || ex.student_email || 'Student Excuse'}
                        </Text>
                        <Text style={styles.excuseReason} numberOfLines={2}>
                          {ex.reason || 'Submitted an excuse note'}
                        </Text>
                      </View>
                      <Pill
                        label={ex.status || 'pending'}
                        tone={ex.status === 'approved' ? 'success' : 'warning'}
                      />
                    </View>
                  ))}
                </View>
              )}

              <Text style={styles.sectionHeading}>Events ({events.length})</Text>
              {events.length === 0 ? (
                <EmptyState
                  icon="calendar-outline"
                  title="No events found"
                  message="Created or recorded events will show up here."
                />
              ) : (
                events.map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    attended={attendedIds.has(ev.id)}
                    showCount={role !== 'teacher'}
                    onPress={() => router.push(`/event/${ev.id}` as any)}
                  />
                ))
              )}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  switcher: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
  switchBtnActive: {
    backgroundColor: COLORS.primaryLight,
  },
  switchText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  switchTextActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 12,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
    marginBottom: 4,
  },
  logCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 8,
    ...SHADOW,
  },
  logTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  logMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  logTime: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  excuseBox: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 10,
    ...SHADOW,
  },
  excuseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  excuseTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  excuseReason: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});