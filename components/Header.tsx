import { StyleSheet, Text, View } from 'react-native';

import Logo from '@/components/Logo';

type Props = { title?: string; subtitle?: string; light?: boolean };

// Brand header used on the login / register screens.
export default function Header({
  title = 'EVENTRA',
  subtitle = 'Smart school event attendance',
  light = true,
}: Props) {
  return (
    <View style={styles.container}>
      <Logo size={76} />
      <Text style={[styles.title, light && { color: '#FFFFFF' }]}>{title}</Text>
      {!!subtitle && (
        <Text style={[styles.subtitle, light && { color: 'rgba(255,255,255,0.78)' }]}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 12 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: 1, marginTop: 14 },
  subtitle: { fontSize: 14, marginTop: 4 },
});