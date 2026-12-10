import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { COLORS, GRADIENTS } from '@/constants/colors';

type Props = {
  title: string;
  icon?: keyof typeof Ionicons.glyphMap;
  theme?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: ViewStyle;
  onPress: () => void;
};

export default function AppButton({
  title,
  icon,
  theme = 'secondary',
  disabled,
  loading,
  compact,
  style,
  onPress,
}: Props) {
  const off = disabled || loading;
  const filled = theme === 'primary' || theme === 'danger';
  const fg = filled ? '#FFFFFF' : theme === 'ghost' ? COLORS.primary : COLORS.textPrimary;
  const pad = compact ? 11 : 15;

  const content = loading ? (
    <ActivityIndicator color={fg} />
  ) : (
    <>
      {icon && <Ionicons name={icon} size={compact ? 18 : 20} color={fg} style={styles.icon} />}
      <Text style={[styles.label, { color: fg, fontSize: compact ? 14 : 15.5 }]}>{title}</Text>
    </>
  );

  return (
    <View style={[styles.outer, off && { opacity: 0.55 }, style]}>
      <Pressable
        onPress={onPress}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={({ pressed }) => [pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}
      >
        {filled ? (
          <LinearGradient
            colors={theme === 'danger' ? GRADIENTS.danger : GRADIENTS.action}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.inner, { paddingVertical: pad }]}
          >
            {content}
          </LinearGradient>
        ) : (
          <View
            style={[
              styles.inner,
              { paddingVertical: pad },
              theme === 'secondary' && styles.secondary,
              theme === 'ghost' && styles.ghost,
            ]}
          >
            {content}
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { width: '100%', marginBottom: 10, borderRadius: 14, overflow: 'hidden' },
  inner: {
    borderRadius: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  secondary: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  ghost: { backgroundColor: COLORS.primaryLight },
  icon: { marginRight: 8 },
  label: { fontWeight: '700', letterSpacing: 0.2 },
});