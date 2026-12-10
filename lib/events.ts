import { supabase } from './supabase';

export type EventStatus = 'open' | 'closed';

export type CloudEvent = {
  id: string;
  event_code: string;
  title: string;
  description: string | null;
  venue: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number;
  start_time: string | null;
  end_time: string | null;
  status: EventStatus;
  late_after_minutes: number;
  rotating_qr: boolean;
  created_by: string | null;
  created_at: string;
  checkins?: number;
};

export type EventInput = {
  event_code: string;
  title: string;
  description: string | null;
  venue: string;
  latitude: number | null;
  longitude: number | null;
  radius_meters?: number;
  start_time: string;
  end_time: string;
  late_after_minutes: number;
  rotating_qr: boolean;
};

export function generateEventCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let tail = '';
  for (let i = 0; i < 4; i++) tail += chars[Math.floor(Math.random() * chars.length)];
  return `EVT-${new Date().getFullYear()}-${tail}`;
}

export async function listEvents(opts?: { mine?: string }): Promise<CloudEvent[]> {
  let q = supabase
    .from('events')
    .select('*, attendance(count)')
    .order('start_time', { ascending: false });
  if (opts?.mine) q = q.eq('created_by', opts.mine);
  const { data, error } = await q;
  if (error || !data) return [];
  return (data as any[]).map((row) => {
    const { attendance, ...rest } = row;
    return {
      ...rest,
      latitude: rest.latitude ?? null,
      longitude: rest.longitude ?? null,
      radius_meters: rest.radius_meters ?? 50,
      checkins: attendance?.[0]?.count ?? 0,
    } as CloudEvent;
  });
}

export async function getEvent(id: string): Promise<CloudEvent | null> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return {
    ...(data as any),
    latitude: (data as any).latitude ?? null,
    longitude: (data as any).longitude ?? null,
    radius_meters: (data as any).radius_meters ?? 50,
  } as CloudEvent;
}

export async function getEventByCode(code: string): Promise<CloudEvent | null> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('event_code', code.trim().toUpperCase())
    .maybeSingle();
  if (error || !data) return null;
  return {
    ...(data as any),
    latitude: (data as any).latitude ?? null,
    longitude: (data as any).longitude ?? null,
    radius_meters: (data as any).radius_meters ?? 50,
  } as CloudEvent;
}

export async function createEvent(
  input: EventInput
): Promise<{ data: CloudEvent | null; error: string | null }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'You are not signed in.' };

  const payload = {
    ...input,
    radius_meters: input.radius_meters ?? 50,
    status: 'open',
    created_by: user.id,
  };

  let { data, error } = await supabase
    .from('events')
    .insert(payload)
    .select('*')
    .single();

  if (error && /column .* does not exist/i.test(error.message)) {
    const { latitude: _lat, longitude: _lon, radius_meters: _rad, ...legacy } = payload;
    const retry = await supabase.from('events').insert(legacy).select('*').single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return {
      data: null,
      error:
        error.code === '23505'
          ? 'That event code is already used. Generate a new one.'
          : error.message,
    };
  }
  return { data: data as CloudEvent, error: null };
}

export async function updateEvent(
  id: string,
  patch: Partial<Omit<EventInput, 'event_code'>>
): Promise<{ error: string | null }> {
  let { error } = await supabase.from('events').update(patch).eq('id', id);
  if (error && /column .* does not exist/i.test(error.message)) {
    const { latitude: _lat, longitude: _lon, radius_meters: _rad, ...legacy } = patch as any;
    const retry = await supabase.from('events').update(legacy).eq('id', id);
    error = retry.error;
  }
  return { error: error?.message ?? null };
}

export async function setEventStatus(
  id: string,
  status: EventStatus
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('events').update({ status }).eq('id', id);
  return { error: error?.message ?? null };
}

export async function deleteEvent(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('events').delete().eq('id', id);
  if (error) {
    return {
      error:
        error.code === '23503'
          ? 'This event already has attendance records. Close it instead, or remove its records first.'
          : error.message,
    };
  }
  return { error: null };
}

export async function getQrToken(
  eventId: string
): Promise<{ token: string; expires_in: number } | null> {
  const { data, error } = await supabase.rpc('event_qr_token', { p_event_id: eventId });
  if (error || !data || !(data as any).ok) return null;
  const r = data as any;
  return { token: String(r.token), expires_in: Number(r.expires_in) || 30 };
}