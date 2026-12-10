import { supabase } from './supabase';
import { listEvents } from './events';
import { getMyHistory } from './attendance';
import { listMyExcuses } from './excuses';
import { eventPhase, relativeTo } from './format';

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'success' | 'warning' | 'event';
  event_id?: string | null;
  is_read: boolean;
  created_at: string;
};

export async function getStudentNotifications(userId: string): Promise<AppNotification[]> {
  const items: AppNotification[] = [];

  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, body, type, event_id, is_read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);
    if (!error && data) {
      items.push(...(data as AppNotification[]));
    }
  } catch {
    // ignore if table not yet created
  }

  try {
    const [events, history, excuses] = await Promise.all([
      listEvents(),
      getMyHistory(userId),
      listMyExcuses(userId),
    ]);
    const attendedIds = new Set(history.map((h) => h.event_id));

    for (const ev of events) {
      const phase = eventPhase(ev);
      if (phase === 'live' && !attendedIds.has(ev.id)) {
        items.push({
          id: `live-${ev.id}`,
          title: `Live now: ${ev.title}`,
          body: `Open for check-in at ${ev.venue || 'campus'}. Be within 50m of the venue to scan.`,
          type: 'event',
          event_id: ev.id,
          is_read: false,
          created_at: ev.start_time ?? ev.created_at,
        });
      } else if (phase === 'upcoming' && !attendedIds.has(ev.id)) {
        items.push({
          id: `up-${ev.id}`,
          title: `Upcoming: ${ev.title}`,
          body: `Starts ${relativeTo(ev.start_time)} · ${ev.venue || 'Venue TBA'}`,
          type: 'info',
          event_id: ev.id,
          is_read: true,
          created_at: ev.created_at,
        });
      }
    }

    for (const x of excuses) {
      if (x.status !== 'pending') {
        items.push({
          id: `exc-${x.id}`,
          title: x.status === 'approved' ? 'Excuse request approved' : 'Excuse request declined',
          body: `${x.event?.title ?? 'Event'} — your excuse request was ${x.status}.`,
          type: x.status === 'approved' ? 'success' : 'warning',
          event_id: x.event_id,
          is_read: false,
          created_at: x.created_at,
        });
      }
    }
  } catch {
    // ignore
  }

  const seen = new Set<string>();
  return items.filter((it) => {
    if (seen.has(it.id)) return false;
    seen.add(it.id);
    return true;
  });
}

export async function markNotificationRead(id: string): Promise<void> {
  if (id.startsWith('live-') || id.startsWith('up-') || id.startsWith('exc-')) return;
  try {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  } catch {
    // ignore
  }
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  try {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
  } catch {
    // ignore
  }
}