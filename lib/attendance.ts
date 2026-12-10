import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import { getEventByCode } from './events';
import {
  ALLOWED_RADIUS_METERS,
  getVerifiedCurrentLocation,
  haversineDistanceMeters,
  type Coords,
} from './location';
import { parseQRPayload } from './qr';
import { supabase } from './supabase';

export type AttStatus = 'present' | 'late' | 'excused';

export type AttendanceRow = {
  id: string;
  event_id: string;
  student_id: string;
  status: AttStatus;
  scanned_at: string;
  receipt_code?: string | null;
  distance_meters?: number | null;
  event?: {
    title: string;
    event_code: string;
    venue: string | null;
    start_time: string | null;
    end_time?: string | null;
  } | null;
  student?: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  } | null;
};

export type RegisterCode =
  | 'ok'
  | 'invalid'
  | 'closed'
  | 'not_started'
  | 'ended'
  | 'duplicate'
  | 'expired'
  | 'unauthorized'
  | 'location_off'
  | 'out_of_range'
  | 'error';

export type RegisterResult = {
  ok: boolean;
  code: RegisterCode;
  message: string;
  eventTitle?: string;
  status?: AttStatus;
  receipt?: string;
  distanceMeters?: number;
};

export async function registerAttendance(
  raw: string,
  pin?: string,
  preFetchedCoords?: Coords | null
): Promise<RegisterResult> {
  const parsed = parseQRPayload(raw);
  if (!parsed.ok) return { ok: false, code: 'invalid', message: parsed.message };

  let coords = preFetchedCoords ?? null;
  if (!coords) {
    const loc = await getVerifiedCurrentLocation();
    if (!loc.ok || !loc.coords) {
      return {
        ok: false,
        code: 'location_off',
        message: loc.message ?? 'Turn on your Location (GPS) before scanning.',
      };
    }
    coords = loc.coords;
  }

  const event = await getEventByCode(parsed.code);
  if (!event) {
    return { ok: false, code: 'invalid', message: 'Event not found. Check the QR code.' };
  }

  let measuredDistance: number | undefined;
  if (event.latitude != null && event.longitude != null) {
    const maxRadius = event.radius_meters || ALLOWED_RADIUS_METERS;
    const dist = haversineDistanceMeters(
      coords.latitude,
      coords.longitude,
      event.latitude,
      event.longitude
    );
    measuredDistance = Math.round(dist);
    if (dist > maxRadius) {
      return {
        ok: false,
        code: 'out_of_range',
        eventTitle: event.title,
        distanceMeters: measuredDistance,
        message: `You are ${measuredDistance}m away from "${event.venue || event.title}". You must be within ${maxRadius}m of the teacher's selected location to check in.`,
      };
    }
  }

  const { data, error } = await supabase.rpc('register_attendance', {
    p_event_code: parsed.code,
    p_token: parsed.token ?? (pin?.trim() ? pin.trim().toUpperCase() : null),
  });
  if (error || !data) {
    return {
      ok: false,
      code: 'error',
      message: error?.message ?? 'Could not record attendance. Check your connection.',
    };
  }
  const r = data as any;

  if (r.ok && measuredDistance !== undefined) {
    const { data: uData } = await supabase.auth.getUser();
    if (uData.user) {
      await supabase
        .from('attendance')
        .update({
          scan_latitude: coords.latitude,
          scan_longitude: coords.longitude,
          distance_meters: measuredDistance,
        })
        .eq('event_id', event.id)
        .eq('student_id', uData.user.id);
    }
  }

  return {
    ok: !!r.ok,
    code: (r.code ?? 'error') as RegisterCode,
    message: r.message ?? '',
    eventTitle: r.event_title ?? event.title,
    status: r.status ?? undefined,
    receipt: r.receipt ?? undefined,
    distanceMeters: measuredDistance,
  };
}

async function attachStudents(rows: AttendanceRow[]): Promise<AttendanceRow[]> {
  const ids = Array.from(new Set(rows.map((r) => r.student_id)));
  if (ids.length === 0) return rows;
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name, email, avatar_url')
    .in('id', ids);
  const map = new Map<string, any>((data ?? []).map((p: any) => [p.id, p]));
  return rows.map((r) => ({ ...r, student: map.get(r.student_id) ?? null }));
}

const EVENT_JOIN = 'events ( title, event_code, venue, start_time, end_time )';

function mapRows(data: any[] | null): AttendanceRow[] {
  return (data ?? []).map((r) => {
    const { events, ...rest } = r;
    return { ...rest, event: events ?? null } as AttendanceRow;
  });
}

export async function getMyHistory(studentId: string): Promise<AttendanceRow[]> {
  const { data, error } = await supabase
    .from('attendance')
    .select(`id, event_id, student_id, status, scanned_at, receipt_code, ${EVENT_JOIN}`)
    .eq('student_id', studentId)
    .order('scanned_at', { ascending: false });
  if (error) return [];
  return mapRows(data);
}

export async function getEventAttendance(eventId: string): Promise<AttendanceRow[]> {
  const { data, error } = await supabase
    .from('attendance')
    .select('id, event_id, student_id, status, scanned_at, receipt_code')
    .eq('event_id', eventId)
    .order('scanned_at', { ascending: false });
  if (error) return [];
  return attachStudents((data ?? []) as AttendanceRow[]);
}

export async function getAllAttendance(limit = 300): Promise<AttendanceRow[]> {
  const { data, error } = await supabase
    .from('attendance')
    .select(`id, event_id, student_id, status, scanned_at, receipt_code, ${EVENT_JOIN}`)
    .order('scanned_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return attachStudents(mapRows(data));
}

export async function getStatusCounts(
  eventIds: string[]
): Promise<Record<string, { present: number; late: number; excused: number }>> {
  const out: Record<string, { present: number; late: number; excused: number }> = {};
  if (eventIds.length === 0) return out;
  const { data } = await supabase
    .from('attendance')
    .select('event_id, status')
    .in('event_id', eventIds);
  (data ?? []).forEach((r: any) => {
    const o = (out[r.event_id] ??= { present: 0, late: 0, excused: 0 });
    o[r.status as AttStatus] = (o[r.status as AttStatus] ?? 0) + 1;
  });
  return out;
}

export async function setAttendanceStatus(id: string, status: AttStatus) {
  const { error } = await supabase.from('attendance').update({ status }).eq('id', id);
  return { error: error?.message ?? null };
}

export async function removeAttendance(id: string) {
  const { error } = await supabase.from('attendance').delete().eq('id', id);
  return { error: error?.message ?? null };
}

export async function manualCheckIn(
  eventId: string,
  studentId: string,
  status: AttStatus = 'present'
) {
  const { error } = await supabase
    .from('attendance')
    .insert({ event_id: eventId, student_id: studentId, status });
  if (error) {
    return {
      error:
        error.code === '23505'
          ? 'That student is already checked in.'
          : error.message,
    };
  }
  return { error: null };
}

export function attendanceToCSV(rows: AttendanceRow[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = [
    'Student Name',
    'Email',
    'Event Title',
    'Event Code',
    'Venue',
    'Date',
    'Time',
    'Status',
    'Receipt Code',
  ];
  const lines = rows.map((r) => {
    const d = new Date(r.scanned_at);
    return [
      r.student?.full_name ?? 'Unknown',
      r.student?.email ?? '',
      r.event?.title ?? '',
      r.event?.event_code ?? '',
      r.event?.venue ?? '',
      d.toLocaleDateString(),
      d.toLocaleTimeString(),
      r.status.toUpperCase(),
      r.receipt_code ?? '',
    ]
      .map((c) => esc(String(c)))
      .join(',');
  });
  return [header.map(esc).join(','), ...lines].join('\n');
}

export async function downloadCSVFile(
  filenameBase: string,
  csvContent: string
): Promise<{ ok: boolean; error?: string }> {
  const safeName =
    filenameBase.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'attendance';
  const filename = `${safeName}.csv`;

  try {
    if (Platform.OS === 'web') {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return { ok: true };
    }

    const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!dir) {
      await Share.share({ title: filename, message: csvContent });
      return { ok: true };
    }

    const fileUri = `${dir}${filename}`;
    await FileSystem.writeAsStringAsync(fileUri, csvContent, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: `Download ${filename}`,
        UTI: 'public.comma-separated-values-text',
      });
    } else {
      await Share.share({ title: filename, url: fileUri, message: csvContent });
    }
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Could not download CSV file.' };
  }
}

export type ReceiptCheck = {
  found: boolean;
  message?: string;
  student?: string;
  event?: string;
  venue?: string | null;
  status?: AttStatus;
  scanned_at?: string;
};

export async function verifyReceipt(code: string): Promise<ReceiptCheck> {
  const { data, error } = await supabase.rpc('verify_receipt', { p_code: code });
  if (error || !data) {
    return { found: false, message: error?.message ?? 'Could not verify. Check your connection.' };
  }
  return data as ReceiptCheck;
}