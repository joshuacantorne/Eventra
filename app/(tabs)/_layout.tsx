import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { COLORS, GRADIENTS } from '@/constants/colors';
import { useAuth } from '@/lib/auth';

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(active: IconName, idle: IconName) {
  return ({ color, focused }: { color: import('react-native').ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? active : idle} color={color} size={24} />
  );
}

export default function TabLayout() {
  const { role } = useAuth();
  const student = role === 'student';
  const admin = role === 'admin';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.navTextInactive,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarStyle: {
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: 12,
          borderRadius: 26,
          backgroundColor: COLORS.card,
          borderTopWidth: 0,
          paddingTop: 6,
          shadowColor: COLORS.primaryDark,
          shadowOpacity: 0.22,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: tabIcon('home', 'home-outline') }}
      />

      <Tabs.Screen
        name="events"
        options={{
          title: student ? 'Events' : 'Manage',
          tabBarIcon: tabIcon(
            student ? 'calendar' : 'albums',
            student ? 'calendar-outline' : 'albums-outline'
          ),
        }}
      />

      <Tabs.Screen
        name="scan"
        options={{
          title: 'Scan',
          tabBarItemStyle: student ? undefined : { display: 'none' },
          tabBarIcon: ({ focused }) => (
            <View style={styles.scanWrap}>
              <LinearGradient
                colors={GRADIENTS.action}
                style={[styles.scan, focused && styles.scanFocused]}
              >
                <Ionicons name="qr-code" size={24} color="#FFFFFF" />
              </LinearGradient>
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="history"
        options={{
          title: student ? 'History' : 'Records',
          tabBarIcon: tabIcon(
            student ? 'time' : 'document-text',
            student ? 'time-outline' : 'document-text-outline'
          ),
        }}
      />

      <Tabs.Screen
        name="users"
        options={{
          title: 'Users',
          tabBarItemStyle: admin ? undefined : { display: 'none' },
          tabBarIcon: tabIcon('people', 'people-outline'),
        }}
      />

      <Tabs.Screen
        name="admin"
        options={{
          title: 'Control',
          tabBarItemStyle: admin ? undefined : { display: 'none' },
          tabBarIcon: tabIcon('shield-checkmark', 'shield-checkmark-outline'),
        }}
      />

      <Tabs.Screen
        name="teacher"
        options={{
          href: null,
          tabBarItemStyle: { display: 'none' },
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: tabIcon('person-circle', 'person-circle-outline'),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scanWrap: { marginTop: -16 },
  scan: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  scanFocused: { borderWidth: 3, borderColor: COLORS.primaryLight },
});