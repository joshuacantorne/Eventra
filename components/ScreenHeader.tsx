import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GRADIENTS } from '@/constants/colors';

type Props = { title: string; subtitle?: string; right?: ReactNode; children?: ReactNode };

export default function ScreenHeader({ title, subtitle, right, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={GRADIENTS.hero}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.wrap, { paddingTop: insets.top + 14 }]}
    >
      <View style={styles.bubbleA} />
      <View style={styles.bubbleB} />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
        {right}
      </View>
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 26, fontWeight: '800', color: '#FFFFFF' },
  subtitle: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 3 },
  bubbleA: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -50,
    top: -60,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  bubbleB: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    left: -30,
    bottom: -40,
    backgroundColor: 'rgba(34,211,238,0.18)',
  },
});
