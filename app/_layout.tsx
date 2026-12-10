import { Stack, router, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';

import Logo from '@/components/Logo';
import PendingTeacherModal from '@/components/PendingTeacherModal';
import { COLORS } from '@/constants/colors';
import { initAuth, useAuth } from '@/lib/auth';

export default function RootLayout() {
  const { session, loading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    initAuth();
  }, []);

  const first = segments[0] as string | undefined;
  const inAuth = first === 'login' || first === 'register';

  useEffect(() => {
    if (loading) return;
    if (!session && !inAuth) {
      router.replace('/login');
    } else if (session && inAuth) {
      router.replace('/(tabs)');
    }
  }, [session, loading, inAuth]);

  if (loading) {
    return (
      <View style={styles.splash}>
        <StatusBar barStyle="light-content" />
        <Logo size={96} />
        <Text style={styles.brand}>EVENTRA</Text>
        <ActivityIndicator color="#FFFFFF" style={{ marginTop: 24 }} />
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content" />
      <PendingTeacherModal />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="event/[id]"
          options={{
            headerShown: true,
            title: 'Event',
            headerStyle: { backgroundColor: COLORS.navy },
            headerTintColor: '#FFFFFF',
            headerTitleStyle: { fontWeight: '800' },
          }}
        />
        <Stack.Screen
          name="event-form"
          options={{
            headerShown: true,
            presentation: 'modal',
            title: 'Event',
            headerStyle: { backgroundColor: COLORS.navy },
            headerTintColor: '#FFFFFF',
            headerTitleStyle: { fontWeight: '800' },
          }}
        />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: COLORS.navy, alignItems: 'center', justifyContent: 'center' },
  brand: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', letterSpacing: 2, marginTop: 16 },
});