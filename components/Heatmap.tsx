import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/colors';

type Props = { counts: number[]; max: number; weeks: number; start: Date };

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// Calendar heatmap: columns = weeks, rows = Mon..Sun. Brighter = more check-ins.
export default function Heatmap({ counts, max, weeks, start }: Props) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return (
    <View>
      <View style={styles.grid}>
        <View style={styles.dayCol}>
          {DAYS.map((d, i) => (
            <Text key={i} style={styles.dayLabel}>
              {i % 2 === 0 ? d : ''}
            </Text>
          ))}
        </View>
        {Array.from({ length: weeks }).map((_, w) => (
          <View key={w} style={styles.col}>
            {Array.from({ length: 7 }).map((__, d) => {
              const idx = w * 7 + d;
              const date = new Date(start);
              date.setDate(start.getDate() + idx);
              const future = date.getTime() > today.getTime();
              const v = counts[idx] ?? 0;
              const a = v === 0 ? 0 : 0.25 + 0.75 * (v / max);
              return (
                <View
                  key={d}
                  style={[
                    styles.cell,
                    { backgroundColor: v === 0 ? COLORS.primaryLight : COLORS.primary, opacity: future ? 0.25 : v === 0 ? 1 : a },
                    date.getTime() === today.getTime() && styles.today,
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <Text style={styles.legendText}>Less</Text>
        {[0, 0.3, 0.55, 0.8, 1].map((o, i) => (
          <View key={i} style={[styles.cell, styles.legendCell, { backgroundColor: o === 0 ? COLORS.primaryLight : COLORS.primary, opacity: o === 0 ? 1 : o }]} />
        ))}
        <Text style={styles.legendText}>More</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dayCol: { gap: 6, justifyContent: 'space-between' },
  dayLabel: { height: 26, lineHeight: 26, fontSize: 10, fontWeight: '800', color: COLORS.textMuted, width: 12 },
  col: { gap: 6 },
  cell: { width: 26, height: 26, borderRadius: 8 },
  today: { borderWidth: 2, borderColor: COLORS.navy },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12 },
  legendCell: { width: 14, height: 14, borderRadius: 4 },
  legendText: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '700' },
});
