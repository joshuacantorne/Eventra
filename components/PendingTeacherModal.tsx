import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import AppButton from './AppButton';
import { COLORS, GRADIENTS, SHADOW } from '@/constants/colors';
import { refreshProfile, signOut, useAuth } from '@/lib/auth';

export default function PendingTeacherModal() {
  const { session, profile, isPendingTeacher, isRejectedTeacher } = useAuth();
  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const visible = !!session && (isPendingTeacher || isRejectedTeacher);
  if (!visible) return null;

  const handleRefresh = async () => {
    setChecking(true);
    setStatusMsg(null);
    await refreshProfile();
    setChecking(false);
    setStatusMsg('Still awaiting administrator approval. Please check again shortly.');
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={() => {}}>
      <LinearGradient colors={GRADIENTS.hero} style={styles.backdrop}>
        <View style={styles.card}>
          <View
            style={[
              styles.iconRing,
              { backgroundColor: isRejectedTeacher ? COLORS.dangerBg : COLORS.warningBg },
            ]}
          >
            <Ionicons
              name={isRejectedTeacher ? 'close-circle' : 'hourglass'}
              size={44}
              color={isRejectedTeacher ? COLORS.danger : COLORS.warning}
            />
          </View>

          <View
            style={[
              styles.badge,
              { backgroundColor: isRejectedTeacher ? COLORS.dangerBg : COLORS.warningBg },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: isRejectedTeacher ? COLORS.danger : COLORS.warning },
              ]}
            >
              {isRejectedTeacher ? 'ACCOUNT DECLINED' : 'PENDING APPROVAL'}
            </Text>
          </View>

          <Text style={styles.title}>
            {isRejectedTeacher ? 'Teacher Access Declined' : 'Account Pending Approval'}
          </Text>

          <Text style={styles.message}>
            {isRejectedTeacher
              ? `Hi ${profile?.full_name || 'Teacher'}, your teacher account request was declined by an administrator. Please contact your school admin for assistance.`
              : `Hi ${profile?.full_name || 'Teacher'}! Your teacher account (${profile?.email ?? ''}) is currently pending administrator verification. You cannot access teacher tools until an admin approves your account.`}
          </Text>

          {!!statusMsg && !isRejectedTeacher && (
            <View style={styles.hintBox}>
              <Ionicons name="information-circle-outline" size={16} color={COLORS.primary} />
              <Text style={styles.hintText}>{statusMsg}</Text>
            </View>
          )}

          <View style={styles.actions}>
            {!isRejectedTeacher && (
              <AppButton
                theme="primary"
                title="Check Approval Status"
                icon="refresh-outline"
                loading={checking}
                onPress={handleRefresh}
              />
            )}
            <AppButton
              theme="danger"
              title="Sign Out"
              icon="log-out-outline"
              onPress={() => signOut()}
            />
          </View>
        </View>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.card,
    borderRadius: 28,
    padding: 26,
    alignItems: 'center',
    ...SHADOW,
  },
  iconRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 10,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  message: {
    fontSize: 14.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 10,
    marginTop: 14,
    width: '100%',
  },
  hintText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  actions: {
    width: '100%',
    marginTop: 20,
    gap: 4,
  },
});