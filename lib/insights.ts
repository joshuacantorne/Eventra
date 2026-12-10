import type { AttendanceRow } from './attendance';
import type { CloudEvent } from './events';
import { eventPhase } from './format';
import { studentStats } from './stats';

/* ---------- Teacher: arrival pulse ---------- */
export type Bucket = { label: string; count: number };

export function arrivalCurve(startIso: string | null, rows: AttendanceRow[]): Bucket[] {
  const edges = [
    { label: 'Early', max: 0 },
    { label: '0-5m', max: 5 },
    { label: '5-10m', max: 10 },
    { label: '10-15m', max: 15 },
    { label: '15-30m', max: 30 },
    { label: '30m+', max: Infinity },
  ];
  const out: Bucket[] = edges.map((e) => ({ label: e.label, count: 0 }));
  if (!startIso) return out;
  const start = new Date(startIso).getTime();
  for (const r of rows) {
    const m = (new Date(r.scanned_at).getTime() - start) / 60000;
    let i = 0;
    if (m >= 0) {
      i = edges.findIndex((e, idx) => idx > 0 && m <= e.max);
      if (i < 0) i = edges.length - 1;
    }
    out[i].count++;
  }
  return out;
}

/* ---------- Teacher: attention radar ---------- */
export type AtRisk = { studentId: string; name: string; missedStreak: number; attended: number; total: number };

// Students who showed up before but have now missed 2+ finished events in a row.
export function attentionList(events: CloudEvent[], rows: AttendanceRow[]): AtRisk[] {
  const finished = events
    .filter((e) => {
      const p = eventPhase(e);
      return p === 'ended' || p === 'closed';
    })
    .sort((a, b) => (b.start_time ?? '').localeCompare(a.start_time ?? ''));
  if (finished.length < 2) return [];

  const by = new Map<string, { name: string; ids: Set<string> }>();
  for (const r of rows) {
    const cur = by.get(r.student_id) ?? {
      name: r.student?.full_name || r.student?.email || 'Student',
      ids: new Set<string>(),
    };
    cur.ids.add(r.event_id);
    by.set(r.student_id, cur);
  }

  const out: AtRisk[] = [];
  by.forEach((v, id) => {
    let streak = 0;
    for (const e of finished) {
      if (v.ids.has(e.id)) break;
      streak++;
    }
    const attended = finished.filter((e) => v.ids.has(e.id)).length;
    if (streak >= 2) out.push({ studentId: id, name: v.name, missedStreak: streak, attended, total: finished.length });
  });
  return out.sort((a, b) => b.missedStreak - a.missedStreak).slice(0, 8);
}

/* ---------- Admin: integrity alerts ---------- */
export type IntegrityAlert = { id: string; kind: 'overlap' | 'burst'; title: string; detail: string };

export function integrityAlerts(rows: AttendanceRow[]): IntegrityAlert[] {
  const alerts: IntegrityAlert[] = [];

  // 1) "in two places at once": same student checked in to two events that overlap in time
  const byStudent = new Map<string, AttendanceRow[]>();
  rows.forEach((r) => byStudent.set(r.student_id, [...(byStudent.get(r.student_id) ?? []), r]));
  byStudent.forEach((list) => {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i].event;
        const b = list[j].event;
        if (list[i].event_id === list[j].event_id) continue;
        if (!a?.start_time || !a.end_time || !b?.start_time || !b.end_time) continue;
        const overlap =
          new Date(a.start_time).getTime() < new Date(b.end_time).getTime() &&
          new Date(b.start_time).getTime() < new Date(a.end_time).getTime();
        if (overlap) {
          const name = list[i].student?.full_name || list[i].student?.email || 'A student';
          alerts.push({
            id: `o-${list[i].id}-${list[j].id}`,
            kind: 'overlap',
            title: `${name} checked in to two overlapping events`,
            detail: `${a.title} and ${b.title} run at the same time.`,
          });
        }
      }
    }
  });

  // 2) "burst": 6+ check-ins inside 15 seconds for one event (possible shared QR)
  const byEvent = new Map<string, AttendanceRow[]>();
  rows.forEach((r) => byEvent.set(r.event_id, [...(byEvent.get(r.event_id) ?? []), r]));
  byEvent.forEach((list) => {
    const times = list.map((r) => new Date(r.scanned_at).getTime()).sort((x, y) => x - y);
    let lo = 0;
    let best = 0;
    for (let hi = 0; hi < times.length; hi++) {
      while (times[hi] - times[lo] > 15000) lo++;
      best = Math.max(best, hi - lo + 1);
    }
    if (best >= 6) {
      alerts.push({
        id: `b-${list[0].event_id}`,
        kind: 'burst',
        title: `${best} check-ins within 15 seconds`,
        detail: `${list[0].event?.title ?? 'An event'}: this can mean a QR code was shared. Consider Anti-proxy mode.`,
      });
    }
  });

  return alerts.slice(0, 12);
}

/* ---------- Admin: campus pulse heatmap ---------- */
export function heatmap(rows: AttendanceRow[], weeks = 6) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow = (today.getDay() + 6) % 7; // Monday = 0
  const start = new Date(today);
  start.setDate(today.getDate() - dow - (weeks - 1) * 7);
  const counts: number[] = Array(weeks * 7).fill(0);
  rows.forEach((r) => {
    const d = new Date(r.scanned_at);
    d.setHours(0, 0, 0, 0);
    const idx = Math.round((d.getTime() - start.getTime()) / 86400000);
    if (idx >= 0 && idx < counts.length) counts[idx]++;
  });
  return { start, counts, max: Math.max(1, ...counts), weeks };
}

export function peakHour(rows: AttendanceRow[]): { hour: number; count: number } | null {
  if (rows.length === 0) return null;
  const h = Array(24).fill(0);
  rows.forEach((r) => h[new Date(r.scanned_at).getHours()]++);
  const max = Math.max(...h);
  return { hour: h.indexOf(max), count: max };
}

/* ---------- Student: campus passport ---------- */
export type Badge = { key: string; title: string; desc: string; icon: string; earned: boolean };

const LEVELS = ['Newcomer', 'Regular', 'Insider', 'Campus Star', 'Trailblazer', 'Legend'];
const XP_PER_LEVEL = 60;

export function passportOf(history: AttendanceRow[], events: CloudEvent[]) {
  const stats = studentStats(events, history);
  let xp = 0;
  let early = false;
  let night = false;
  const venues = new Set<string>();

  history.forEach((h) => {
    xp += h.status === 'late' ? 5 : h.status === 'excused' ? 3 : 10;
    const st = h.event?.start_time;
    if (st && h.status === 'present' && new Date(h.scanned_at).getTime() - new Date(st).getTime() <= 5 * 60000) {
      early = true;
      xp += 5; // early bird bonus
    }
    if (new Date(h.scanned_at).getHours() >= 18) night = true;
    if (h.event?.venue) venues.add(h.event.venue.trim().toLowerCase());
  });

  const badges: Badge[] = [
    { key: 'first', title: 'First Stamp', desc: 'Check in to your first event', icon: 'ribbon', earned: history.length >= 1 },
    { key: 'early', title: 'Early Bird', desc: 'Check in within 5 min of the start', icon: 'sunny', earned: early },
    { key: 'roll', title: 'On a Roll', desc: 'Attend 3 events in a row', icon: 'flame', earned: stats.streak >= 3 },
    { key: 'unstop', title: 'Unstoppable', desc: 'Attend 7 events in a row', icon: 'rocket', earned: stats.streak >= 7 },
    { key: 'regular', title: 'Regular', desc: 'Reach 10 check-ins', icon: 'ticket', earned: history.length >= 10 },
    { key: 'explorer', title: 'Explorer', desc: 'Visit 3 different venues', icon: 'compass', earned: venues.size >= 3 },
    { key: 'night', title: 'Night Owl', desc: 'Check in after 6 PM', icon: 'moon', earned: night },
    { key: 'perfect', title: 'Perfect Record', desc: '100% across 5+ events', icon: 'diamond', earned: stats.finished >= 5 && stats.rate === 100 },
  ];

  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  return {
    xp,
    level,
    title: LEVELS[Math.min(level - 1, LEVELS.length - 1)],
    intoLevel: xp % XP_PER_LEVEL,
    perLevel: XP_PER_LEVEL,
    badges,
    stats,
  };
}
