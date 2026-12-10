import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/colors';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

export const TONES: Record<Tone, { bg: string; fg: string }> = {
  success: { bg: COLORS.successBg, fg: COLORS.success },
  warning: { bg: COLORS.warningBg, fg: COLORS.warning },
  danger: { bg: COLORS.dangerBg, fg: COLORS.danger },
  info: { bg: COLORS.infoBg, fg: COLORS.info },
  primary: { bg: COLORS.primary, fg: '#FFFFFF' },
  neutral: { bg: COLORS.surfaceTint, fg: COLORS.textSecondary },
};

type Props = { label: string; tone?: Tone; icon?: keyof typeof Ionicons.glyphMap };

export default function Pill({ label, tone = 'neutral', icon }: Props) {
  const t = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      {icon && <Ionicons name={icon} size={12} color={t.fg} style={{ marginRight: 4 }} />}
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: { fontSize: 12, fontWeight: '700' },
});
