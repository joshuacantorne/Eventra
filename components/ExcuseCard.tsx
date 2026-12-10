import { StyleSheet, Text, View } from 'react-native';

import AppButton from '@/components/AppButton';
import Avatar from '@/components/Avatar';
import { COLORS, SHADOW } from '@/constants/colors';
import type { Excuse } from '@/lib/excuses';
import { formatDate } from '@/lib/format';

type Props = {
  excuse: Excuse;
  busy?: boolean;
  onApprove: () => void;
  onDecline: () => void;
};

// One pending excuse request with approve / decline buttons.
export default function ExcuseCard({ excuse, busy, onApprove, onDecline }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Avatar uri={excuse.student?.avatar_url} name={excuse.student?.full_name} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {excuse.student?.full_name || excuse.student?.email || 'Student'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {excuse.event?.title ?? 'Event'} · {formatDate(excuse.created_at)}
          </Text>
        </View>
      </View>
      <Text style={styles.reason}>“{excuse.reason}”</Text>
      <View style={styles.actions}>
        <View style={{ flex: 1 }}>
          <AppButton title="Decline" icon="close" onPress={onDecline} disabled={busy} compact />
        </View>
        <View style={{ flex: 1 }}>
          <AppButton theme="primary" title="Approve" icon="checkmark" onPress={onApprove} loading={busy} compact />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.card, borderRadius: 18, padding: 14, marginBottom: 10, ...SHADOW },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  meta: { fontSize: 12.5, color: COLORS.textSecondary },
  reason: { fontSize: 14, color: COLORS.textPrimary, lineHeight: 20, marginTop: 10, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
