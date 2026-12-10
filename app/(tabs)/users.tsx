import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import ActionSheet from '@/components/ActionSheet';
import AppButton from '@/components/AppButton';
import Avatar from '@/components/Avatar';
import FilterChips from '@/components/FilterChips';
import Pill from '@/components/Pill';
import ScreenHeader from '@/components/ScreenHeader';
import SearchBar from '@/components/SearchBar';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, SHADOW } from '@/constants/colors';
import { useAuth } from '@/lib/auth';
import {
  adminUpdateProfile,
  listProfiles,
  type ApprovalStatus,
  type Profile,
  type Role,
} from '@/lib/profiles';

const ROLE_TONE = { student: 'info', teacher: 'warning', admin: 'primary' } as const;
const APPROVAL_TONE = { approved: 'success', pending: 'warning', rejected: 'danger' } as const;
const ROLES: Role[] = ['student', 'teacher', 'admin'];
const APPROVALS: ApprovalStatus[] = ['pending', 'approved', 'rejected'];

export default function UsersScreen() {
  const { user, role } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | Role>('all');
  const [selected, setSelected] = useState<Profile | null>(null);
  const [newRole, setNewRole] = useState<Role>('student');
  const [approval, setApproval] = useState<ApprovalStatus>('approved');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setUsers(await listProfiles({ limit: 500 }));
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'pending' && u.approval_status !== 'pending') return false;
      if (filter !== 'all' && filter !== 'pending' && u.role !== filter) return false;
      if (!s) return true;
      return (
        (u.full_name ?? '').toLowerCase().includes(s) ||
        (u.email ?? '').toLowerCase().includes(s)
      );
    });
  }, [users, search, filter]);

  if (role !== 'admin') {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Users" />
        <EmptyState
          icon="lock-closed-outline"
          title="Administrators only"
          message="You do not have permission to manage users."
        />
      </View>
    );
  }

  const openUser = (u: Profile) => {
    setSelected(u);
    setNewRole(u.role);
    setApproval(u.approval_status ?? 'approved');
    setActive(u.is_active);
  };

  const isSelf = selected?.id === user?.id;

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    const { error } = await adminUpdateProfile(selected.id, {
      role: newRole,
      approval_status: approval,
      is_active: active,
    });
    setSaving(false);
    if (error) return Alert.alert('Could not save', error);
    setSelected(null);
    load();
  };

  const pendingCount = users.filter((u) => u.approval_status === 'pending').length;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Manage users"
        subtitle={
          pendingCount > 0
            ? `${users.length} accounts · ${pendingCount} pending approval`
            : `${users.length} accounts`
        }
      />
      {loading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(u) => u.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          ListHeaderComponent={
            <View style={{ marginBottom: 8 }}>
              <SearchBar value={search} onChangeText={setSearch} placeholder="Search name or email" />
              <FilterChips
                options={[
                  { key: 'all', label: 'All' },
                  { key: 'pending', label: pendingCount ? `Pending (${pendingCount})` : 'Pending' },
                  { key: 'student', label: 'Students' },
                  { key: 'teacher', label: 'Teachers' },
                  { key: 'admin', label: 'Admins' },
                ]}
                value={filter}
                onChange={setFilter}
              />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No users found"
              message="Try a different search or filter."
            />
          }
          renderItem={({ item }) => (
            <Pressable
              style={[styles.card, !item.is_active && { opacity: 0.6 }]}
              onPress={() => openUser(item)}
            >
              <Avatar uri={item.avatar_url} name={item.full_name} size={46} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.full_name || 'No name'}
                  {item.id === user?.id ? '  (you)' : ''}
                </Text>
                <Text style={styles.email} numberOfLines={1}>
                  {item.email}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Pill label={item.role} tone={ROLE_TONE[item.role]} />
                  {item.role === 'teacher' && (
                    <Pill
                      label={item.approval_status}
                      tone={APPROVAL_TONE[item.approval_status]}
                    />
                  )}
                  {!item.is_active && <Pill label="Deactivated" tone="danger" />}
                </View>
              </View>
            </Pressable>
          )}
        />
      )}

      <ActionSheet
        visible={!!selected}
        title={selected?.full_name || 'User'}
        subtitle={selected?.email}
        onClose={() => setSelected(null)}
      >
        <Text style={styles.sheetLabel}>Role</Text>
        <View style={styles.roleRow}>
          {ROLES.map((r) => (
            <Pressable
              key={r}
              disabled={isSelf}
              onPress={() => setNewRole(r)}
              style={[
                styles.roleChip,
                newRole === r && styles.roleChipActive,
                isSelf && { opacity: 0.5 },
              ]}
            >
              <Text style={[styles.roleText, newRole === r && { color: '#FFFFFF' }]}>{r}</Text>
            </Pressable>
          ))}
        </View>

        {newRole === 'teacher' && (
          <>
            <Text style={styles.sheetLabel}>Teacher Approval Status</Text>
            <View style={styles.roleRow}>
              {APPROVALS.map((st) => (
                <Pressable
                  key={st}
                  disabled={isSelf}
                  onPress={() => setApproval(st)}
                  style={[
                    styles.roleChip,
                    approval === st && styles.roleChipActive,
                    isSelf && { opacity: 0.5 },
                  ]}
                >
                  <Text style={[styles.roleText, approval === st && { color: '#FFFFFF' }]}>
                    {st}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sheetLabel}>Account active</Text>
            <Text style={styles.email}>
              Deactivated users are signed out and cannot sign in.
            </Text>
          </View>
          <Switch
            value={active}
            onValueChange={setActive}
            disabled={isSelf}
            trackColor={{ true: COLORS.primary }}
          />
        </View>
        {isSelf && (
          <Text style={styles.note}>You cannot change your own role or deactivate yourself.</Text>
        )}
        <View style={{ marginTop: 16 }}>
          <AppButton
            theme="primary"
            title="Save changes"
            icon="save-outline"
            loading={saving}
            disabled={isSelf}
            onPress={save}
          />
        </View>
      </ActionSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: 18, paddingBottom: 130 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    ...SHADOW,
  },
  name: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  email: { fontSize: 12.5, color: COLORS.textSecondary },
  sheetLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 12,
    marginBottom: 6,
  },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  roleChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  roleText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'capitalize',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  note: { fontSize: 12, color: COLORS.warning, fontWeight: '600', marginTop: 8 },
});