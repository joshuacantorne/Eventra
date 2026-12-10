import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/colors';

export type SheetOption = {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  danger?: boolean;
  onPress: () => void;
};

type Props = {
  visible: boolean;
  title?: string;
  subtitle?: string;
  options?: SheetOption[];
  onClose: () => void;
  children?: ReactNode;
};

// Bottom sheet used for quick actions and small forms.
export default function ActionSheet({ visible, title, subtitle, options, onClose, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        {!!title && <Text style={styles.title}>{title}</Text>}
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 480 }}>
          {options?.map((o) => (
            <Pressable
              key={o.label}
              style={({ pressed }) => [styles.option, pressed && { backgroundColor: COLORS.surfaceTint }]}
              onPress={() => {
                onClose();
                o.onPress();
              }}
            >
              {o.icon && (
                <Ionicons name={o.icon} size={20} color={o.danger ? COLORS.danger : COLORS.primary} />
              )}
              <Text style={[styles.optionText, o.danger && { color: COLORS.danger }]}>{o.label}</Text>
            </Pressable>
          ))}
          {children}
        </ScrollView>
        <Pressable style={styles.cancel} onPress={onClose}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: COLORS.overlay },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.border,
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2, marginBottom: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  optionText: { fontSize: 16, fontWeight: '600', color: COLORS.textPrimary },
  cancel: { alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  cancelText: { fontSize: 16, fontWeight: '700', color: COLORS.textSecondary },
});
