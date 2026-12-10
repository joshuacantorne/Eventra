import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { TONES, type Tone } from '@/components/Pill';
import { COLORS, SHADOW } from '@/constants/colors';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  value: string | number;
  label: string;
  tone?: Tone;
};

export default function StatCard({ icon, value, label, tone = 'info' }: Props) {
  const t = TONES[tone];
  return (
    <View style={styles.card}>
      <View style={[styles.iconWrap, { backgroundColor: t.bg }]}>
        <Ionicons name={icon} size={18} color={t.fg} />
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 100,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    ...SHADOW,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  value: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary },
  label: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2, fontWeight: '600' },
});
