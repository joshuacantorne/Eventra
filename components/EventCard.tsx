import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Pill from '@/components/Pill';
import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import type { CloudEvent } from '@/lib/events';
import { PHASE_META, dayNumber, eventPhase, formatTime, monthShort } from '@/lib/format';

type Props = {
  event: CloudEvent;
  attended?: boolean; // student view: already checked in
  showCount?: boolean; // teacher/admin view: show number of check-ins
  onPress: () => void;
};

export default function EventCard({ event, attended, showCount, onPress }: Props) {
  const phase = eventPhase(event);
  const meta = PHASE_META[phase];
  const dim = phase === 'ended' || phase === 'closed';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
      accessibilityLabel={`${event.title}, ${meta.label}`}
    >
      <LinearGradient
        colors={dim ? ['#94A3B8', '#64748B'] : GRADIENTS.action}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.date}
      >
        <Text style={styles.month}>{monthShort(event.start_time)}</Text>
        <Text style={styles.day}>{dayNumber(event.start_time)}</Text>
      </LinearGradient>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {event.title}
        </Text>
        <View style={styles.meta}>
          <Ionicons name="location-outline" size={13} color={COLORS.textSecondary} />
          <Text style={styles.metaText} numberOfLines={1}>
            {event.venue || 'No venue'}
          </Text>
        </View>
        <View style={styles.meta}>
          <Ionicons name="time-outline" size={13} color={COLORS.textSecondary} />
          <Text style={styles.metaText}>
            {formatTime(event.start_time)} – {formatTime(event.end_time)}
          </Text>
        </View>
        <View style={styles.pills}>
          <Pill label={meta.label} tone={meta.tone} />
          {attended && <Pill label="Checked in" tone="success" icon="checkmark" />}
          {showCount && <Pill label={`${event.checkins ?? 0} in`} tone="primary" icon="people" />}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    ...SHADOW,
  },
  date: { width: 56, height: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  month: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  day: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', marginTop: -2 },
  body: { flex: 1 },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  metaText: { fontSize: 12.5, color: COLORS.textSecondary, flexShrink: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
});
