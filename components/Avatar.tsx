import { Image, StyleSheet, Text, View } from 'react-native';

import { initials } from '@/lib/format';

const BG = ['#2F5BFF', '#1E3FD6', '#0EA5E9', '#4F46E5', '#0891B2', '#3B82F6'];

function pick(name?: string | null) {
  const s = name ?? '';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
  return BG[h % BG.length];
}

type Props = { uri?: string | null; name?: string | null; size?: number; ring?: boolean };

export default function Avatar({ uri, name, size = 44, ring }: Props) {
  const base = {
    width: size,
    height: size,
    borderRadius: size / 2,
    ...(ring ? { borderWidth: 3, borderColor: '#FFFFFF' } : null),
  };
  if (uri) return <Image source={{ uri }} style={base} />;
  return (
    <View style={[styles.fallback, base, { backgroundColor: pick(name) }]}>
      <Text style={[styles.text, { fontSize: size * 0.38 }]}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#FFFFFF', fontWeight: '800' },
});
