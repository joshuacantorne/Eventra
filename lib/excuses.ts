import { supabase } from './supabase';

export type ExcuseStatus = 'pending' | 'approved' | 'declined';

export type Excuse = {
  id: string;
  event_id: string;
  student_id: string;
  reason: string;
  status: ExcuseStatus;
  created_at: string;
  reviewed_at: string | null;
  event?: { title: string; start_time: string | null } | null;
  student?: { full_name: string | null; email: string | null; avatar_url: string | null } | null;
};

const COLS = 'id, event_id, student_id, reason, status, created_at, reviewed_at, events ( title, start_time )';

function map(data: any[] | null): Excuse[] {
  return (data ?? []).map((r) => {
    const { events, ...rest } = r;
    return { ...rest, event: events ?? null } as Excuse;
  });
}

export async function listMyExcuses(studentId: string): Promise<Excuse[]> {
  const { data, error } = await supabase
    .from('excuse_requests')
    .select(COLS)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  return error ? [] : map(data);
}

// Teacher: requests for their events. Admin: everything. (RLS decides.)
export async function listExcuseInbox(opts?: { eventId?: string; pendingOnly?: boolean }): Promise<Excuse[]> {
  let q = supabase.from('excuse_requests').select(COLS).order('created_at', { ascending: false }).limit(100);
  if (opts?.eventId) q = q.eq('event_id', opts.eventId);
  if (opts?.pendingOnly ?? true) q = q.eq('status', 'pending');
  const { data, error } = await q;
  if (error) return [];
  const rows = map(data);
  const ids = Array.from(new Set(rows.map((r) => r.student_id)));
  if (ids.length === 0) return rows;
  const { data: profs } = await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', ids);
  const m = new Map<string, any>((profs ?? []).map((p: any) => [p.id, p]));
  return rows.map((r) => ({ ...r, student: m.get(r.student_id) ?? null }));
}

export async function requestExcuse(eventId: string, reason: string): Promise<{ error: string | null }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'You are not signed in.' };
  const text = reason.trim();
  if (text.length < 5 || text.length > 300) return { error: 'Reason must be 5-300 characters.' };
  const { error } = await supabase
    .from('excuse_requests')
    .insert({ event_id: eventId, student_id: user.id, reason: text });
  if (error) {
    return {
      error:
        error.code === '23505'
          ? 'You already sent a request for this event.'
          : error.code === '42501'
            ? 'You cannot request an excuse for an event you attended.'
            : error.message,
    };
  }
  return { error: null };
}

export async function reviewExcuse(id: string, approve: boolean): Promise<{ error: string | null }> {
  const { data, error } = await supabase.rpc('review_excuse', { p_id: id, p_approve: approve });
  if (error) return { error: error.message };
  const r = data as any;
  return r?.ok ? { error: null } : { error: r?.message ?? 'Could not review the request.' };
}
