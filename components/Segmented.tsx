import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/colors';

type Props<T extends string> = {
  options: { key: T; label: string; icon?: keyof typeof Ionicons.glyphMap }[];
  value: T;
  onChange: (k: T) => void;
  onDark?: boolean;
};

export default function Segmented<T extends string>({ options, value, onChange, onDark }: Props<T>) {
  return (
    <View style={[styles.wrap, onDark && styles.wrapDark]}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} style={[styles.item, active && styles.itemActive]}>
            {o.icon && (
              <Ionicons
                name={o.icon}
                size={15}
                color={active ? COLORS.primary : onDark ? 'rgba(255,255,255,0.85)' : COLORS.textSecondary}
              />
            )}
            <Text
              style={[
                styles.text,
                { color: onDark ? 'rgba(255,255,255,0.85)' : COLORS.textSecondary },
                active && { color: COLORS.primary },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', backgroundColor: COLORS.surfaceTint, borderRadius: 14, padding: 4 },
  wrapDark: { backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 16 },
  item: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 11 },
  itemActive: { backgroundColor: '#FFFFFF' },
  text: { fontSize: 13, fontWeight: '800' },
});
