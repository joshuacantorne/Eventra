import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/colors';
import type { Bucket } from '@/lib/insights';

// "Arrival pulse": when do students actually show up, relative to the start time?
export default function ArrivalChart({ data }: { data: Bucket[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <View style={styles.row}>
      {data.map((d, i) => (
        <View key={d.label} style={styles.col}>
          <Text style={styles.count}>{d.count || ''}</Text>
          <View style={styles.track}>
            <View
              style={[
                styles.bar,
                { height: `${(d.count / max) * 100}%`, backgroundColor: i >= 3 ? '#F59E0B' : COLORS.primary },
              ]}
            />
          </View>
          <Text style={styles.label}>{d.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  col: { flex: 1, alignItems: 'center' },
  track: { width: '100%', height: 90, justifyContent: 'flex-end', backgroundColor: COLORS.primaryLight, borderRadius: 8, overflow: 'hidden' },
  bar: { width: '100%', borderRadius: 8, minHeight: 0 },
  count: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary, height: 16 },
  label: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary, marginTop: 5 },
});
