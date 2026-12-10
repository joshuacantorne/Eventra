import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '@/components/AppButton';
import Avatar from '@/components/Avatar';
import EventCard from '@/components/EventCard';
import NotificationModal from '@/components/NotificationModal';
import Reveal from '@/components/Reveal';
import Ring from '@/components/Ring';
import ScreenHeader from '@/components/ScreenHeader';
import StatCard from '@/components/StatCard';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import { getMyHistory } from '@/lib/attendance';
import { signOut, useAuth } from '@/lib/auth';
import { listEvents, type CloudEvent } from '@/lib/events';
import { listExcuseInbox } from '@/lib/excuses';
import { eventPhase, firstName, formatTime } from '@/lib/format';
import { passportOf } from '@/lib/insights';
import { getVerifiedCurrentLocation } from '@/lib/location';
import {
  getStudentNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '@/lib/notifications';
import { listProfiles } from '@/lib/profiles';
import {
  getAdminOverview,
  goalHint,
  studentStats,
  type AdminOverview,
  type StudentStats,
} from '@/lib/stats';

const PREF_NOTIFS_KEY = '@eventra_pref_notifs';
const PREF_VIBRATE_KEY = '@eventra_pref_vibrate';
const PREF_AUTO_SCAN_KEY = '@eventra_pref_auto_scan';
const PREF_COMPACT_KEY = '@eventra_pref_compact';

const open = (id: string) => router.push(`/event/${id}` as any);

export default function HomeScreen() {
  const { user, profile, role } = useAuth();
  const insets = useSafeAreaInsets();
  const name = firstName(profile?.full_name);
  const userId = user?.id;

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notifsEnabled, setNotifsEnabled] = useState(true);
  const [vibrateEnabled, setVibrateEnabled] = useState(true);
  const [autoScanEnabled, setAutoScanEnabled] = useState(false);
  const [compactCards, setCompactCards] = useState(false);
  const [locSummary, setLocSummary] = useState<string>('Tap to verify GPS for 50m scan');
  const [gpsActive, setGpsActive] = useState<boolean | null>(null);
  const [checkingLoc, setCheckingLoc] = useState(false);
  const [prefNotice, setPrefNotice] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(PREF_NOTIFS_KEY),
      AsyncStorage.getItem(PREF_VIBRATE_KEY),
      AsyncStorage.getItem(PREF_AUTO_SCAN_KEY),
      AsyncStorage.getItem(PREF_COMPACT_KEY),
    ])
      .then(([n, v, a, c]) => {
        if (n !== null) setNotifsEnabled(n === 'true');
        if (v !== null) setVibrateEnabled(v === 'true');
        if (a !== null) setAutoScanEnabled(a === 'true');
        if (c !== null) setCompactCards(c === 'true');
      })
      .catch(() => {});
  }, []);

  const persistPref = async (key: string, val: boolean) => {
    setPrefNotice(null);
    await AsyncStorage.setItem(key, String(val)).catch(() => {});
  };

  const toggleNotifs = async (val: boolean) => {
    setNotifsEnabled(val);
    await persistPref(PREF_NOTIFS_KEY, val);
  };

  const toggleVibrate = async (val: boolean) => {
    setVibrateEnabled(val);
    await persistPref(PREF_VIBRATE_KEY, val);
  };

  const toggleAutoScan = async (val: boolean) => {
    setAutoScanEnabled(val);
    await persistPref(PREF_AUTO_SCAN_KEY, val);
  };

  const toggleCompact = async (val: boolean) => {
    setCompactCards(val);
    await persistPref(PREF_COMPACT_KEY, val);
  };

  const resetDefaults = async () => {
    setNotifsEnabled(true);
    setVibrateEnabled(true);
    setAutoScanEnabled(false);
    setCompactCards(false);
    await Promise.all([
      AsyncStorage.setItem(PREF_NOTIFS_KEY, 'true'),
      AsyncStorage.setItem(PREF_VIBRATE_KEY, 'true'),
      AsyncStorage.setItem(PREF_AUTO_SCAN_KEY, 'false'),
      AsyncStorage.setItem(PREF_COMPACT_KEY, 'false'),
    ]).catch(() => {});
    setPrefNotice('Preferences reset to defaults.');
  };

  const checkGps = async () => {
    setCheckingLoc(true);
    setPrefNotice(null);
    const res = await getVerifiedCurrentLocation();
    setCheckingLoc(false);
    if (res.ok && res.coords) {
      const acc = res.coords.accuracy ? ` (±${Math.round(res.coords.accuracy)}m)` : '';
      setGpsActive(true);
      setLocSummary(`GPS Active${acc}`);
    } else {
      setGpsActive(false);
      setLocSummary(res.message ?? 'Location is turned off');
    }
  };

  const loadNotifications = useCallback(async () => {
    if (role !== 'student' || !userId) return;
    const list = await getStudentNotifications(userId);
    setNotifications(list);
  }, [role, userId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (role === 'student' && userId) {
        getStudentNotifications(userId).then((list) => {
          if (active) setNotifications(list);
        });
      }
      return () => {
        active = false;
      };
    }, [role, userId])
  );

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAllRead = async () => {
    if (!userId) return;
    await markAllNotificationsRead(userId);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleSelectNotif = async (item: AppNotification) => {
    await markNotificationRead(item.id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
    );
  };

  const settingsModal = (
    <Modal
      visible={settingsOpen}
      animationType="slide"
      transparent
      onRequestClose={() => setSettingsOpen(false)}
    >
      <Pressable style={styles.backdrop} onPress={() => setSettingsOpen(false)}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />

          <View style={styles.sheetHead}>
            <View>
              <Text style={styles.sheetTitle}>Quick Settings</Text>
              <Text style={styles.sheetSub}>
                {profile?.full_name || profile?.email || 'Account'} · {role.toUpperCase()}
              </Text>
            </View>
            <Pressable onPress={() => setSettingsOpen(false)} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={20} color={COLORS.textPrimary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 14 }}>
            <LinearGradient
              colors={GRADIENTS.hero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.brandBanner}
            >
              <View style={styles.brandGlow} />
              <View style={styles.brandTopRow}>
                <View style={styles.brandMarkWrap}>
                  <Ionicons name="sparkles" size={18} color="#FFFFFF" />
                  <Text style={styles.brandWordmark}>EVENTRA</Text>
                </View>
                <View style={styles.liveTag}>
                  <View
                    style={[
                      styles.liveTagDot,
                      gpsActive === false && { backgroundColor: '#F87171' },
                    ]}
                  />
                  <Text style={styles.liveTagText}>
                    {gpsActive === true ? 'GPS READY' : '50M GEOFENCE'}
                  </Text>
                </View>
              </View>

              <Text style={styles.brandTagline}>
                Scan fast. Verify 50m. Own every event.
              </Text>
              <Text style={styles.brandCopy}>
                Real-time QR check-ins, instant attendance streaks, and zero-hassle event tracking built for campus life.
              </Text>

              <View style={styles.brandMetaRow}>
                <View style={styles.metaChip}>
                  <Ionicons name="qr-code-outline" size={13} color="#FFFFFF" />
                  <Text style={styles.metaChipText}>QR Check-In</Text>
                </View>
                <View style={styles.metaChip}>
                  <Ionicons
                    name={notifsEnabled ? 'notifications' : 'notifications-off'}
                    size={13}
                    color="#FFFFFF"
                  />
                  <Text style={styles.metaChipText}>
                    Alerts {notifsEnabled ? 'On' : 'Off'}
                  </Text>
                </View>
                <View style={styles.metaChip}>
                  <Ionicons name="shield-checkmark-outline" size={13} color="#FFFFFF" />
                  <Text style={styles.metaChipText}>v1.0.0</Text>
                </View>
              </View>
            </LinearGradient>

            {!!prefNotice && (
              <View style={styles.noticePill}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
                <Text style={styles.noticePillText}>{prefNotice}</Text>
              </View>
            )}

            <View style={styles.modalCard}>
              <Text style={styles.groupLabel}>Preferences</Text>

              <View style={styles.settingRow}>
                <View style={styles.rowIcon}>
                  <Ionicons name="notifications-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Event & Excuse Alerts</Text>
                  <Text style={styles.rowDesc}>Show live event and status updates</Text>
                </View>
                <Switch
                  value={notifsEnabled}
                  onValueChange={toggleNotifs}
                  trackColor={{ true: COLORS.primary }}
                />
              </View>

              <View style={[styles.settingRow, styles.divider]}>
                <View style={styles.rowIcon}>
                  <Ionicons name="phone-portrait-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Scan Vibration</Text>
                  <Text style={styles.rowDesc}>Vibrate on QR check-in or error</Text>
                </View>
                <Switch
                  value={vibrateEnabled}
                  onValueChange={toggleVibrate}
                  trackColor={{ true: COLORS.primary }}
                />
              </View>

              <View style={[styles.settingRow, styles.divider]}>
                <View style={styles.rowIcon}>
                  <Ionicons name="qr-code-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Quick Scan Shortcut</Text>
                  <Text style={styles.rowDesc}>Highlight fast QR check-in workflow</Text>
                </View>
                <Switch
                  value={autoScanEnabled}
                  onValueChange={toggleAutoScan}
                  trackColor={{ true: COLORS.primary }}
                />
              </View>

              <View style={[styles.settingRow, styles.divider]}>
                <View style={styles.rowIcon}>
                  <Ionicons name="layers-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Compact Feed Mode</Text>
                  <Text style={styles.rowDesc}>Save compact layout preference</Text>
                </View>
                <Switch
                  value={compactCards}
                  onValueChange={toggleCompact}
                  trackColor={{ true: COLORS.primary }}
                />
              </View>
            </View>

            <View style={styles.modalCard}>
              <Text style={styles.groupLabel}>Location & Device</Text>

              <Pressable style={styles.settingRow} onPress={checkGps} disabled={checkingLoc}>
                <View style={styles.rowIcon}>
                  <Ionicons name="navigate-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>
                    {checkingLoc ? 'Checking Location…' : 'Check 50m Geofence GPS'}
                  </Text>
                  <Text style={styles.rowDesc}>{locSummary}</Text>
                </View>
                <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
              </Pressable>

              {Platform.OS !== 'web' && (
                <Pressable
                  style={[styles.settingRow, styles.divider]}
                  onPress={() => {
                    setSettingsOpen(false);
                    void Linking.openSettings();
                  }}
                >
                  <View style={styles.rowIcon}>
                    <Ionicons name="cog-outline" size={18} color={COLORS.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>Device App Permissions</Text>
                    <Text style={styles.rowDesc}>Camera, Location, and Photos</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                </Pressable>
              )}
            </View>

            <View style={styles.modalCard}>
              <Text style={styles.groupLabel}>Account & Tools</Text>

              <Pressable
                style={styles.settingRow}
                onPress={() => {
                  setSettingsOpen(false);
                  router.push('/profile');
                }}
              >
                <View style={styles.rowIcon}>
                  <Ionicons name="person-circle-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Profile, Badges & Password</Text>
                  <Text style={styles.rowDesc}>Edit name, photo, or reset password</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
              </Pressable>

              <Pressable
                style={[styles.settingRow, styles.divider]}
                onPress={() => {
                  setSettingsOpen(false);
                  router.push('/scan');
                }}
              >
                <View style={styles.rowIcon}>
                  <Ionicons name="scan-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Open QR Scanner</Text>
                  <Text style={styles.rowDesc}>Jump straight to event check-in</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
              </Pressable>

              <Pressable
                style={[styles.settingRow, styles.divider]}
                onPress={() => void resetDefaults()}
              >
                <View style={styles.rowIcon}>
                  <Ionicons name="arrow-undo-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Reset Preferences</Text>
                  <Text style={styles.rowDesc}>Restore default toggles & layout</Text>
                </View>
                <Ionicons name="refresh" size={18} color={COLORS.textMuted} />
              </Pressable>
            </View>

            <View style={{ marginTop: 4 }}>
              <AppButton
                theme="danger"
                title="Sign Out"
                icon="log-out-outline"
                onPress={async () => {
                  setSettingsOpen(false);
                  await signOut();
                }}
                compact
              />
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );

  if (role === 'student') {
    return (
      <View style={styles.root}>
        <LinearGradient
          colors={GRADIENTS.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.studentHeader, { paddingTop: insets.top + 14 }]}
        >
          <View style={styles.decorCircle1} />
          <View style={styles.decorCircle2} />

          <View style={styles.studentTopBar}>
            <Pressable
              style={styles.userCluster}
              onPress={() => router.push('/profile')}
              accessibilityLabel="Open profile"
            >
              <Avatar uri={profile?.avatar_url} name={profile?.full_name} size={48} ring />
              <View style={{ flex: 1 }}>
                <Text style={styles.greetingLabel}>STUDENT PORTAL</Text>
                <Text style={styles.studentGreeting} numberOfLines={1}>
                  Hi, {name}
                </Text>
              </View>
            </Pressable>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                style={styles.bellBtn}
                onPress={() => setSettingsOpen(true)}
                accessibilityLabel="Settings"
              >
                <Ionicons name="settings-outline" size={21} color="#FFFFFF" />
              </Pressable>

              <Pressable
                style={styles.bellBtn}
                onPress={() => setNotifOpen(true)}
                accessibilityLabel="Notifications"
              >
                <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
                {unreadCount > 0 && (
                  <View style={styles.bellBadge}>
                    <Text style={styles.bellBadgeText}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>
        </LinearGradient>

        <StudentHome onRefreshExtra={loadNotifications} />

        <NotificationModal
          visible={notifOpen}
          notifications={notifications}
          onClose={() => setNotifOpen(false)}
          onMarkAllRead={handleMarkAllRead}
          onSelect={handleSelectNotif}
        />
        {settingsModal}
      </View>
    );
  }

  const subtitle =
    role === 'admin' ? 'Control center & approvals' : 'Your teaching dashboard';

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={`Hi, ${name}`}
        subtitle={subtitle}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              style={styles.headerGearBtn}
              onPress={() => setSettingsOpen(true)}
              accessibilityLabel="Settings"
            >
              <Ionicons name="settings-outline" size={20} color={COLORS.textPrimary} />
            </Pressable>
            <Pressable onPress={() => router.push('/profile')}>
              <Avatar uri={profile?.avatar_url} name={profile?.full_name} size={46} ring />
            </Pressable>
          </View>
        }
      />
      {role === 'admin' ? <AdminHome /> : <TeacherHome />}
      {settingsModal}
    </View>
  );
}

function useLoader<T>(fn: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    setData(await fn());
    setLoading(false);
    setRefreshing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  return {
    data,
    loading,
    refreshing,
    refresh: () => {
      setRefreshing(true);
      load();
    },
  };
}

function StudentHome({ onRefreshExtra }: { onRefreshExtra?: () => void }) {
  const { user } = useAuth();
  const { data, loading, refreshing, refresh } = useLoader(async () => {
    const [events, history] = await Promise.all([listEvents(), getMyHistory(user!.id)]);
    return {
      events,
      history,
      stats: studentStats(events, history),
      passport: passportOf(history, events),
      attended: new Set(history.map((h) => h.event_id)),
    };
  });

  if (loading || !data) return <LoadingState />;

  const live = data.events.filter((e) => eventPhase(e) === 'live');
  const upcoming = data.events
    .filter((e) => eventPhase(e) === 'upcoming')
    .sort((a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? ''))
    .slice(0, 4);
  const s: StudentStats = data.stats;
  const earnedBadges = data.passport.badges.filter((b) => b.earned).length;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            refresh();
            onRefreshExtra?.();
          }}
          tintColor={COLORS.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <Reveal>
        {live.length > 0 ? (
          <Pressable style={styles.liveSpotlight} onPress={() => open(live[0].id)}>
            <View style={styles.liveSpotlightTop}>
              <View style={styles.liveDotPill}>
                <View style={styles.liveDot} />
                <Text style={styles.liveDotText}>LIVE NOW · 50M GEOFENCE</Text>
              </View>
              <Ionicons name="arrow-forward-circle" size={24} color={COLORS.primary} />
            </View>
            <Text style={styles.liveSpotlightTitle} numberOfLines={1}>
              {live[0].title}
            </Text>
            <Text style={styles.liveSpotlightMeta} numberOfLines={1}>
              {live[0].venue || 'Campus Venue'} · Ends {formatTime(live[0].end_time)}
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.rateCard}>
          <Ring value={s.rate} size={96} />
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={styles.rateTitle} numberOfLines={1}>
              Attendance Pulse
            </Text>
            <Pressable style={styles.levelChip} onPress={() => router.push('/profile')}>
              <Ionicons name="ribbon" size={12} color={COLORS.primary} />
              <Text style={styles.levelChipText} numberOfLines={1}>
                Lv {data.passport.level} · {earnedBadges} Badges
              </Text>
            </Pressable>
            <View style={styles.row}>
              <MiniStat icon="checkmark-done" value={s.attended} label="Attended" />
              <MiniStat icon="flame" value={s.streak} label="Streak" />
              <MiniStat icon="alarm" value={s.late} label="Late" />
            </View>
          </View>
        </View>
        <Text style={styles.goal}>{goalHint(s)}</Text>
      </Reveal>

      <AppButton
        theme="primary"
        title="Scan Event QR Code"
        icon="qr-code-outline"
        onPress={() => router.push('/scan')}
      />

      <View style={styles.quickGrid}>
        <QuickTile
          icon="calendar-outline"
          label="Events"
          color="#2563EB"
          bg="#EFF6FF"
          onPress={() => router.push('/events')}
        />
        <QuickTile
          icon="time-outline"
          label="History"
          color="#059669"
          bg="#D1FAE5"
          onPress={() => router.push('/history')}
        />
        <QuickTile
          icon="ribbon-outline"
          label="Badges"
          color="#D97706"
          bg="#FEF3C7"
          onPress={() => router.push('/profile')}
        />
      </View>

      <Text style={styles.section}>Happening now</Text>
      {live.length === 0 ? (
        <EmptyState
          icon="moon-outline"
          title="Nothing live right now"
          message="When a teacher opens an event it will appear here."
        />
      ) : (
        live.map((e, i) => (
          <Reveal key={e.id} index={i}>
            <EventCard
              event={e}
              attended={data.attended.has(e.id)}
              onPress={() => open(e.id)}
            />
          </Reveal>
        ))
      )}

      {upcoming.length > 0 && (
        <>
          <Text style={styles.section}>Coming up</Text>
          {upcoming.map((e) => (
            <EventCard
              key={e.id}
              event={e}
              attended={data.attended.has(e.id)}
              onPress={() => open(e.id)}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

function QuickTile({
  icon,
  label,
  color,
  bg,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  bg: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.quickTile} onPress={onPress}>
      <View style={[styles.quickIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

function MiniStat({
  icon,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: number;
  label: string;
}) {
  return (
    <View style={styles.mini}>
      <Ionicons name={icon} size={14} color={COLORS.primary} />
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

function TeacherHome() {
  const { user } = useAuth();
  const { data: all, loading, refreshing, refresh } = useLoader(async () => {
    const [events, pending] = await Promise.all([
      listEvents({ mine: user!.id }),
      listExcuseInbox({ pendingOnly: true }),
    ]);
    return { events, pending: pending.length };
  });

  if (loading || !all) return <LoadingState />;
  const data = all.events;
  const live = data.filter((e) => eventPhase(e) === 'live');
  const upcoming = data.filter((e) => eventPhase(e) === 'upcoming').length;
  const total = data.reduce((n, e) => n + (e.checkins ?? 0), 0);
  const recent = data.filter((e) => eventPhase(e) !== 'live').slice(0, 3);

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.row}>
        <StatCard icon="albums" value={data.length} label="My events" />
        <StatCard icon="radio" value={live.length} label="Live now" tone="success" />
        <StatCard icon="people" value={total} label="Check-ins" tone="warning" />
      </View>
      <View style={{ height: 12 }} />
      <AppButton
        theme="primary"
        title="Create a new event"
        icon="add-circle-outline"
        onPress={() => router.push('/event-form')}
      />
      {all.pending > 0 && (
        <Pressable style={styles.notice} onPress={() => router.push('/history')}>
          <Ionicons name="mail-unread" size={20} color={COLORS.warning} />
          <Text style={styles.noticeText}>
            {all.pending} excuse request{all.pending > 1 ? 's' : ''} waiting for your review
          </Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.warning} />
        </Pressable>
      )}
      {upcoming > 0 && (
        <Text style={styles.hint}>
          {upcoming} upcoming event{upcoming > 1 ? 's' : ''} scheduled
        </Text>
      )}

      <Text style={styles.section}>Live monitor</Text>
      {live.length === 0 ? (
        <EmptyState
          icon="pulse-outline"
          title="No live events"
          message="Start an event to watch students check in within 50m in real time."
        />
      ) : (
        live.map((e) => <EventCard key={e.id} event={e} showCount onPress={() => open(e.id)} />)
      )}

      {recent.length > 0 && (
        <>
          <Text style={styles.section}>Recent events</Text>
          {recent.map((e) => (
            <EventCard key={e.id} event={e} showCount onPress={() => open(e.id)} />
          ))}
        </>
      )}
    </ScrollView>
  );
}

function AdminHome() {
  const { data, loading, refreshing, refresh } = useLoader(async () => {
    const [overview, events, pendingTeachers] = await Promise.all([
      getAdminOverview(),
      listEvents(),
      listProfiles({ role: 'teacher', approval_status: 'pending' }),
    ]);
    return { overview, events, pendingTeachers: pendingTeachers.length };
  });

  if (loading || !data) return <LoadingState />;
  const o: AdminOverview = data.overview;
  const top: CloudEvent[] = [...data.events]
    .sort((a, b) => (b.checkins ?? 0) - (a.checkins ?? 0))
    .slice(0, 5);
  const max = Math.max(1, ...top.map((e) => e.checkins ?? 0));

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      {data.pendingTeachers > 0 && (
        <Pressable style={styles.notice} onPress={() => router.push('/users')}>
          <Ionicons name="hourglass" size={20} color={COLORS.warning} />
          <Text style={styles.noticeText}>
            {data.pendingTeachers} teacher account{data.pendingTeachers > 1 ? 's' : ''} pending your approval
          </Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.warning} />
        </Pressable>
      )}

      <View style={styles.row}>
        <StatCard icon="people" value={o.users} label="Users" />
        <StatCard icon="school" value={o.students} label="Students" tone="success" />
        <StatCard icon="easel" value={o.teachers} label="Teachers" tone="warning" />
      </View>
      <View style={[styles.row, { marginTop: 10 }]}>
        <StatCard icon="radio" value={o.openEvents} label="Open events" tone="success" />
        <StatCard icon="today" value={o.checkinsToday} label="Check-ins today" />
        <StatCard icon="checkmark-done" value={o.checkinsTotal} label="All check-ins" tone="warning" />
      </View>

      <Text style={styles.section}>Most attended events</Text>
      <View style={styles.barCard}>
        {top.length === 0 ? (
          <Text style={styles.hint}>No events yet.</Text>
        ) : (
          top.map((e) => (
            <Pressable key={e.id} onPress={() => open(e.id)} style={{ marginBottom: 12 }}>
              <View style={styles.barLabelRow}>
                <Text style={styles.barTitle} numberOfLines={1}>
                  {e.title}
                </Text>
                <Text style={styles.barValue}>{e.checkins ?? 0}</Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${((e.checkins ?? 0) / max) * 100}%` }]} />
              </View>
            </Pressable>
          ))
        )}
      </View>

      <Text style={styles.section}>Quick actions</Text>
      <AppButton theme="ghost" title="Manage users & teacher approvals" icon="people-outline" onPress={() => router.push('/users')} />
      <AppButton theme="ghost" title="Manage all events" icon="albums-outline" onPress={() => router.push('/events')} />
      <AppButton theme="ghost" title="Attendance records & reports" icon="document-text-outline" onPress={() => router.push('/history')} />
      {o.inactive > 0 && (
        <Text style={styles.hint}>
          {o.inactive} deactivated account{o.inactive > 1 ? 's' : ''}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  studentHeader: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
  },
  decorCircle1: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    right: -55,
    top: -65,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  decorCircle2: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    left: -35,
    bottom: -45,
    backgroundColor: 'rgba(6,182,212,0.18)',
  },
  studentTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  userCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  greetingLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.75)',
  },
  studentGreeting: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 1,
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerGearBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    borderWidth: 2,
    borderColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  content: { padding: 18, paddingBottom: 130 },
  row: { flexDirection: 'row', gap: 8 },
  section: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginTop: 18, marginBottom: 10 },
  goal: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginTop: -6, marginBottom: 14, fontWeight: '600' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.warningBg, borderRadius: 14, padding: 12, marginBottom: 12 },
  noticeText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: COLORS.warning },
  hint: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginTop: 4 },
  liveSpotlight: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
    ...SHADOW,
  },
  liveSpotlightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  liveDotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.successBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  liveDotText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.success,
    letterSpacing: 0.6,
  },
  liveSpotlightTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  liveSpotlightMeta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOW,
  },
  rateTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  levelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  levelChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  mini: { flex: 1, alignItems: 'center', backgroundColor: COLORS.surfaceTint, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 4 },
  miniValue: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginTop: 2 },
  miniLabel: { fontSize: 10.5, color: COLORS.textSecondary, fontWeight: '700' },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  quickTile: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOW,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  barCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, ...SHADOW },
  barLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  barTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginRight: 8 },
  barValue: { fontSize: 14, fontWeight: '800', color: COLORS.primary },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: COLORS.primaryLight, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    maxHeight: '88%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderDark,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary },
  sheetSub: { fontSize: 12.5, color: COLORS.textSecondary, fontWeight: '600', marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBanner: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 12,
    overflow: 'hidden',
    ...SHADOW,
  },
  brandGlow: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    right: -40,
    top: -45,
    backgroundColor: 'rgba(6, 182, 212, 0.25)',
  },
  brandTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandMarkWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandWordmark: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.5,
    color: '#FFFFFF',
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  liveTagText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#FFFFFF',
  },
  brandTagline: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 10,
  },
  brandCopy: {
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.84)',
    marginTop: 4,
  },
  brandMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  metaChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  noticePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.successBg,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    marginBottom: 12,
  },
  noticePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.success,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOW,
  },
  groupLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary },
  rowDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
});