export type EventPhase = 'upcoming' | 'live' | 'ended' | 'closed';

type TimedEvent = {
  status: string;
  start_time: string | null;
  end_time: string | null;
};

export function eventPhase(e: TimedEvent, now: number = Date.now()): EventPhase {
  if (e.status === 'closed') return 'closed';
  const start = e.start_time ? new Date(e.start_time).getTime() : null;
  const end = e.end_time ? new Date(e.end_time).getTime() : null;
  if (start !== null && now < start) return 'upcoming';
  if (end !== null && now > end) return 'ended';
  return 'live';
}

export const PHASE_META: Record<
  EventPhase,
  { label: string; tone: 'success' | 'info' | 'neutral' | 'danger' }
> = {
  live: { label: 'Live now', tone: 'success' },
  upcoming: { label: 'Upcoming', tone: 'info' },
  ended: { label: 'Ended', tone: 'neutral' },
  closed: { label: 'Closed', tone: 'danger' },
};

export function formatDate(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDateTime(iso?: string | null) {
  if (!iso) return '—';
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

export function formatRange(start?: string | null, end?: string | null) {
  if (!start) return 'No schedule';
  return `${formatDate(start)} · ${formatTime(start)}${end ? ` – ${formatTime(end)}` : ''}`;
}

export function monthShort(iso?: string | null) {
  return iso ? new Date(iso).toLocaleString([], { month: 'short' }).toUpperCase() : '—';
}

export function dayNumber(iso?: string | null) {
  return iso ? String(new Date(iso).getDate()) : '–';
}

export function relativeTo(iso?: string | null, now: number = Date.now()) {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const m = Math.round(abs / 60000);
  const h = Math.round(abs / 3600000);
  const d = Math.round(abs / 86400000);
  const text = m < 60 ? `${m} min` : h < 48 ? `${h} h` : `${d} days`;
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

export function initials(name?: string | null, fallback = '?') {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  const a = parts[0][0] ?? '';
  const b = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (a + b).toUpperCase();
}

export function firstName(name?: string | null, fallback = 'there') {
  const p = (name ?? '').trim().split(/\s+/)[0];
  return p || fallback;
}
