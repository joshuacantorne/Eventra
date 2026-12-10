import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import EventCard from '@/components/EventCard';
import Reveal from '@/components/Reveal';
import FilterChips from '@/components/FilterChips';
import ScreenHeader from '@/components/ScreenHeader';
import SearchBar from '@/components/SearchBar';
import { EmptyState, LoadingState } from '@/components/StateViews';
import { COLORS, GRADIENTS } from '@/constants/colors';
import { getMyHistory } from '@/lib/attendance';
import { useAuth } from '@/lib/auth';
import { listEvents, type CloudEvent } from '@/lib/events';
import { eventPhase } from '@/lib/format';

type Filter = 'all' | 'live' | 'upcoming' | 'past' | 'open' | 'closed';

export default function EventsScreen() {
  const { user, role } = useAuth();
  const student = role === 'student';

  const [events, setEvents] = useState<CloudEvent[]>([]);
  const [attended, setAttended] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    if (!user) return;
    const list = await listEvents(role === 'teacher' ? { mine: user.id } : undefined);
    setEvents(list);
    if (student) {
      const h = await getMyHistory(user.id);
      setAttended(new Set(h.map((x) => x.event_id)));
    }
    setLoading(false);
    setRefreshing(false);
  }, [user, role, student]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return events
      .filter((e) => {
        const p = eventPhase(e);
        if (filter === 'live' && p !== 'live') return false;
        if (filter === 'upcoming' && p !== 'upcoming') return false;
        if (filter === 'past' && p !== 'ended' && p !== 'closed') return false;
        if (filter === 'open' && e.status !== 'open') return false;
        if (filter === 'closed' && e.status !== 'closed') return false;
        if (!s) return true;
        return (
          e.title.toLowerCase().includes(s) ||
          (e.venue ?? '').toLowerCase().includes(s) ||
          e.event_code.toLowerCase().includes(s)
        );
      })
      .sort((a, b) => {
        if (!student) return (b.start_time ?? '').localeCompare(a.start_time ?? '');
        const order = { live: 0, upcoming: 1, ended: 2, closed: 3 } as const;
        const d = order[eventPhase(a)] - order[eventPhase(b)];
        return d !== 0 ? d : (a.start_time ?? '').localeCompare(b.start_time ?? '');
      });
  }, [events, search, filter, student]);

  const options: { key: Filter; label: string }[] = student
    ? [
        { key: 'all', label: 'All' },
        { key: 'live', label: 'Live' },
        { key: 'upcoming', label: 'Upcoming' },
        { key: 'past', label: 'Past' },
      ]
    : [
        { key: 'all', label: 'All' },
        { key: 'open', label: 'Open' },
        { key: 'closed', label: 'Closed' },
      ];

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={student ? 'Events' : role === 'admin' ? 'All events' : 'My events'}
        subtitle={student ? 'Find what is happening at school' : 'Create, edit, close and monitor'}
      />
      {loading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(e) => e.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          ListHeaderComponent={
            <View style={{ marginBottom: 8 }}>
              <SearchBar value={search} onChangeText={setSearch} placeholder="Search title, venue or code" />
              <FilterChips options={options} value={filter} onChange={setFilter} />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title={events.length === 0 ? 'No events yet' : 'No matching events'}
              message={
                events.length === 0
                  ? student
                    ? 'Events created by teachers will appear here.'
                    : 'Tap the + button to create your first event.'
                  : 'Try a different search or filter.'
              }
            />
          }
          renderItem={({ item, index }) => (
            <Reveal index={index}>
              <EventCard
                event={item}
                attended={student && attended.has(item.id)}
                showCount={!student}
                onPress={() => router.push(`/event/${item.id}` as any)}
              />
            </Reveal>
          )}
        />
      )}

      {!student && (
        <Pressable style={styles.fabWrap} onPress={() => router.push('/event-form')} accessibilityLabel="Create event">
          <LinearGradient colors={GRADIENTS.action} style={styles.fab}>
            <Ionicons name="add" size={30} color="#FFFFFF" />
          </LinearGradient>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: 18, paddingBottom: 130 },
  fabWrap: { position: 'absolute', right: 20, bottom: 104 },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
});
