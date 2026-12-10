import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLORS, SHADOW } from '@/constants/colors';
import { relativeTo } from '@/lib/format';
import type { AppNotification } from '@/lib/notifications';

const TYPE_META = {
  event: { icon: 'radio', bg: COLORS.primaryLight, fg: COLORS.primary },
  success: { icon: 'checkmark-circle', bg: COLORS.successBg, fg: COLORS.success },
  warning: { icon: 'alert-circle', bg: COLORS.warningBg, fg: COLORS.warning },
  info: { icon: 'notifications', bg: COLORS.infoBg, fg: COLORS.info },
} as const;

type Props = {
  visible: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelect: (item: AppNotification) => void;
};

export default function NotificationModal({
  visible,
  notifications,
  onClose,
  onMarkAllRead,
  onSelect,
}: Props) {
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Notifications</Text>
              <Text style={styles.subtitle}>
                {unreadCount > 0 ? `${unreadCount} unread update${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {unreadCount > 0 && (
                <Pressable style={styles.markBtn} onPress={onMarkAllRead}>
                  <Text style={styles.markText}>Mark all read</Text>
                </Pressable>
              )}
              <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {notifications.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="notifications-off-outline" size={44} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>No notifications yet</Text>
                <Text style={styles.emptySub}>
                  Live events, check-in reminders, and excuse updates will appear here.
                </Text>
              </View>
            ) : (
              notifications.map((n) => {
                const meta = TYPE_META[n.type] ?? TYPE_META.info;
                return (
                  <Pressable
                    key={n.id}
                    style={[styles.item, !n.is_read && styles.itemUnread]}
                    onPress={() => {
                      onSelect(n);
                      onClose();
                      if (n.event_id) {
                        router.push(`/event/${n.event_id}` as any);
                      }
                    }}
                  >
                    <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>
                      <Ionicons name={meta.icon as any} size={20} color={meta.fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.rowTop}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {n.title}
                        </Text>
                        {!n.is_read && <View style={styles.dot} />}
                      </View>
                      <Text style={styles.itemBody}>{n.body}</Text>
                      <Text style={styles.itemTime}>{relativeTo(n.created_at)}</Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    maxHeight: '80%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderDark,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  markBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  markText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    maxHeight: 460,
  },
  item: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    ...SHADOW,
  },
  itemUnread: {
    borderLeftWidth: 3.5,
    borderLeftColor: COLORS.primary,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  itemBody: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  itemTime: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 5,
    fontWeight: '600',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
});