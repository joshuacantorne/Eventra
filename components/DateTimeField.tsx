import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/colors';

type Props = { label: string; value: Date; onChange: (d: Date) => void };

function fmt(d: Date) {
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}  ·  ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

export default function DateTimeField({ label, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [part, setPart] = useState<'date' | 'time'>('date');
  const [temp, setTemp] = useState<Date>(value);
  const android = Platform.OS === 'android';

  const handle = (e: DateTimePickerEvent, selected?: Date) => {
    if (e.type === 'dismissed' || !selected) {
      setOpen(false);
      setPart('date');
      return;
    }
    if (!android) {
      onChange(selected); // iOS: live update, closed with the Done button
      return;
    }
    if (part === 'date') {
      const next = new Date(value);
      next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      setTemp(next);
      setPart('time');
    } else {
      const next = new Date(temp);
      next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      onChange(next);
      setOpen(false);
      setPart('date');
    }
  };

  return (
    <View style={{ marginTop: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={styles.field}
        onPress={() => {
          setTemp(value);
          setPart('date');
          setOpen(true);
        }}
      >
        <Ionicons name="calendar-outline" size={20} color={COLORS.primary} />
        <Text style={styles.value}>{fmt(value)}</Text>
        <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
      </Pressable>
      {open && (
        <View>
          <DateTimePicker
            value={android && part === 'time' ? temp : value}
            mode={android ? part : 'datetime'}
            display={android ? 'default' : 'spinner'}
            onChange={handle}
          />
          {!android && (
            <Pressable style={styles.done} onPress={() => setOpen(false)}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  value: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.textPrimary },
  done: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 16 },
  doneText: { color: COLORS.primary, fontWeight: '800', fontSize: 15 },
});
