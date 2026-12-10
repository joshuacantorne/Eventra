import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { TONES, type Tone } from '@/components/Pill';

const ICONS: Record<Tone, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  warning: 'warning',
  danger: 'alert-circle',
  info: 'information-circle',
  primary: 'information-circle',
  neutral: 'information-circle',
};

// Inline feedback for success / error / info messages.
export default function Banner({ message, tone = 'info' }: { message: string; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <View style={[styles.box, { backgroundColor: t.bg }]}>
      <Ionicons name={ICONS[tone]} size={20} color={t.fg} />
      <Text style={[styles.text, { color: t.fg }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 12,
    gap: 10,
    marginVertical: 8,
  },
  text: { flex: 1, fontSize: 14, fontWeight: '600', lineHeight: 19 },
});
