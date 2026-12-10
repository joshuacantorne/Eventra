import { supabase } from './supabase';
import { eventPhase } from './format';
import type { CloudEvent } from './events';
import type { AttendanceRow } from './attendance';

export type StudentStats = {
  rate: number; // % of finished events attended
  attended: number;
  late: number;
  streak: number; // consecutive finished events attended, most recent first
  finished: number;
  attendedFinished: number;
};

export function studentStats(events: CloudEvent[], history: AttendanceRow[]): StudentStats {
  const attendedIds = new Set(history.map((h) => h.event_id));
  const finished = events
    .filter((e) => {
      const p = eventPhase(e);
      return p === 'ended' || p === 'closed';
    })
    .sort((a, b) => (b.start_time ?? '').localeCompare(a.start_time ?? ''));

  const attendedFinishedCount = finished.filter((e) => attendedIds.has(e.id)).length;
  let streak = 0;
  for (const e of finished) {
    if (attendedIds.has(e.id)) streak++;
    else break;
  }
  const rate = finished.length
    ? Math.round((attendedFinishedCount / finished.length) * 100)
    : history.length > 0
      ? 100
      : 0;

  return {
    rate,
    attended: history.length,
    late: history.filter((h) => h.status === 'late').length,
    streak,
    finished: finished.length,
    attendedFinished: attendedFinishedCount,
  };
}

export type AdminOverview = {
  users: number;
  students: number;
  teachers: number;
  admins: number;
  inactive: number;
  events: number;
  openEvents: number;
  checkinsToday: number;
  checkinsTotal: number;
};

async function count(q: PromiseLike<{ count: number | null }>): Promise<number> {
  const r = await q;
  return r.count ?? 0;
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const head = { count: 'exact' as const, head: true };
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [users, students, teachers, admins, inactive, events, openEvents, todayN, total] =
    await Promise.all([
      count(supabase.from('profiles').select('id', head)),
      count(supabase.from('profiles').select('id', head).eq('role', 'student')),
      count(supabase.from('profiles').select('id', head).eq('role', 'teacher')),
      count(supabase.from('profiles').select('id', head).eq('role', 'admin')),
      count(supabase.from('profiles').select('id', head).eq('is_active', false)),
      count(supabase.from('events').select('id', head)),
      count(supabase.from('events').select('id', head).eq('status', 'open')),
      count(
        supabase.from('attendance').select('id', head).gte('scanned_at', today.toISOString())
      ),
      count(supabase.from('attendance').select('id', head)),
    ]);

  return {
    users,
    students,
    teachers,
    admins,
    inactive,
    events,
    openEvents,
    checkinsToday: todayN,
    checkinsTotal: total,
  };
}

// Friendly "what do I need to do" line for a 90% attendance goal.
export function goalHint(s: StudentStats, target = 90): string {
  if (s.finished === 0) return 'Check in to events to start building your record.';
  const t = target / 100;
  if (s.rate >= target) {
    const canMiss = Math.floor(s.attendedFinished / t - s.finished);
    return canMiss > 0
      ? `You can miss ${canMiss} more event${canMiss > 1 ? 's' : ''} and still stay above ${target}%.`
      : `Perfect: attend the next one to stay above ${target}%.`;
  }
  const need = Math.ceil((t * s.finished - s.attendedFinished) / (1 - t));
  return `Attend the next ${need} event${need > 1 ? 's' : ''} in a row to reach ${target}%.`;
}
