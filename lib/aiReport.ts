export type ReportPeriod = 'day' | 'month' | 'year';

export type ReportInputEvent = {
  id: string;
  title?: string | null;
  venue?: string | null;
  date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  created_at?: string | null;
  checkins?: number | null;
  present_count?: number | null;
  created_by_name?: string | null;
};

export type ReportInputRecord = {
  event_id?: string | null;
  checked_in_at?: string | null;
  created_at?: string | null;
  status?: string | null;
};

export type PeriodReportResult = {
  period: ReportPeriod;
  periodLabel: string;
  totalEvents: number;
  totalAttendance: number;
  eventsWithAttendance: number;
  eventsWithoutAttendance: number;
  avgPerEvent: number;
  attendanceRate: number;
  events: Array<{
    id: string;
    title: string;
    venue: string;
    whenLabel: string;
    organizer: string;
    presentCount: number;
  }>;
  summaryText: string;
};

function parseDateSafe(val?: string | null): Date | null {
  if (!val) return null;
  // Handle YYYY-MM-DD cleanly in local time
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
  if (dateOnly) {
    const [y, m, d] = val.trim().split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function matchesPeriod(dt: Date | null, ref: Date, period: ReportPeriod): boolean {
  if (!dt) return false;
  if (period === 'day') {
    return (
      dt.getFullYear() === ref.getFullYear() &&
      dt.getMonth() === ref.getMonth() &&
      dt.getDate() === ref.getDate()
    );
  }
  if (period === 'month') {
    return dt.getFullYear() === ref.getFullYear() && dt.getMonth() === ref.getMonth();
  }
  return dt.getFullYear() === ref.getFullYear();
}

export function formatPeriodLabel(ref: Date, period: ReportPeriod): string {
  if (period === 'day') {
    return ref.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  if (period === 'month') {
    return ref.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }
  return `Year ${ref.getFullYear()}`;
}

export function buildLocalSummary(params: {
  periodLabel: string;
  period: ReportPeriod;
  totalEvents: number;
  totalAttendance: number;
  eventsWithAttendance: number;
  eventsWithoutAttendance: number;
  topEventTitle?: string;
  topEventCount?: number;
}): string {
  const {
    periodLabel,
    period,
    totalEvents,
    totalAttendance,
    eventsWithAttendance,
    eventsWithoutAttendance,
    topEventTitle,
    topEventCount,
  } = params;

  const scopeWord =
    period === 'day' ? 'daily' : period === 'month' ? 'monthly' : 'yearly';

  if (totalEvents === 0) {
    return `AI ${scopeWord[0].toUpperCase() + scopeWord.slice(1)} Summary (${periodLabel}): No events were recorded for this ${period}. Check another date or switch periods to inspect attendance trends.`;
  }

  const parts: string[] = [
    `For ${periodLabel}, EVENTRA logged ${totalEvents} ${
      totalEvents === 1 ? 'event' : 'events'
    } and ${totalAttendance} total ${totalAttendance === 1 ? 'check-in' : 'check-ins'}.`,
    `${eventsWithAttendance} ${
      eventsWithAttendance === 1 ? 'event has' : 'events have'
    } recorded attendance, while ${eventsWithoutAttendance} ${
      eventsWithoutAttendance === 1 ? 'has' : 'have'
    } 0 check-ins so far.`,
  ];

  if (topEventTitle && (topEventCount ?? 0) > 0) {
    parts.push(`Highest turnout: "${topEventTitle}" (${topEventCount} present).`);
  }

  return parts.join(' ');
}

export function computePeriodReport(params: {
  events: ReportInputEvent[];
  records?: ReportInputRecord[];
  period: ReportPeriod;
  anchorDate?: Date;
}): PeriodReportResult {
  const { events, records = [], period, anchorDate = new Date() } = params;
  const periodLabel = formatPeriodLabel(anchorDate, period);

  // Count attendance records per event within the selected period if raw records are supplied
  const recordCountsByEvent = new Map<string, number>();
  for (const r of records) {
    if (!r.event_id) continue;
    const rDate = parseDateSafe(r.checked_in_at ?? r.created_at);
    if (rDate && matchesPeriod(rDate, anchorDate, period)) {
      recordCountsByEvent.set(r.event_id, (recordCountsByEvent.get(r.event_id) ?? 0) + 1);
    }
  }

  const filteredEvents = events.filter((ev) => {
    const evDate = parseDateSafe(ev.date ?? ev.start_time ?? ev.created_at);
    return matchesPeriod(evDate, anchorDate, period);
  });

  const normalized = filteredEvents.map((ev) => {
    const rawCount =
      recordCountsByEvent.get(ev.id) ?? ev.present_count ?? ev.checkins ?? 0;
    const presentCount = Math.max(0, Number(rawCount) || 0);
    const dt = parseDateSafe(ev.date ?? ev.start_time ?? ev.created_at);
    const whenLabel = dt
      ? dt.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'Scheduled event';

    return {
      id: ev.id,
      title: ev.title?.trim() || 'Untitled Event',
      venue: ev.venue?.trim() || 'Campus Venue',
      whenLabel,
      organizer: ev.created_by_name?.trim() || 'EVENTRA Host',
      presentCount,
    };
  });

  const totalEvents = normalized.length;
  const totalAttendance = normalized.reduce((sum, e) => sum + e.presentCount, 0);
  const eventsWithAttendance = normalized.filter((e) => e.presentCount > 0).length;
  const eventsWithoutAttendance = totalEvents - eventsWithAttendance;
  const avgPerEvent = totalEvents > 0 ? Number((totalAttendance / totalEvents).toFixed(1)) : 0;
  const attendanceRate =
    totalEvents > 0 ? Math.round((eventsWithAttendance / totalEvents) * 100) : 0;

  const sortedByAttendance = [...normalized].sort((a, b) => b.presentCount - a.presentCount);
  const top = sortedByAttendance[0];

  const summaryText = buildLocalSummary({
    periodLabel,
    period,
    totalEvents,
    totalAttendance,
    eventsWithAttendance,
    eventsWithoutAttendance,
    topEventTitle: top?.title,
    topEventCount: top?.presentCount,
  });

  return {
    period,
    periodLabel,
    totalEvents,
    totalAttendance,
    eventsWithAttendance,
    eventsWithoutAttendance,
    avgPerEvent,
    attendanceRate,
    events: sortedByAttendance,
    summaryText,
  };
}

export async function generateAiSummary(report: PeriodReportResult): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    return report.summaryText;
  }

  const eventLines = report.events
    .slice(0, 20)
    .map((e) => `- ${e.title} (${e.whenLabel}, ${e.venue}): ${e.presentCount} present`)
    .join('\n');

  const prompt = [
    'You are an assistant inside EVENTRA, a campus event attendance app.',
    `Write a concise, helpful ${report.period} report summary (3-4 short sentences max, plain text, no markdown bullets) for ${report.periodLabel}.`,
    `Stats: ${report.totalEvents} total events, ${report.totalAttendance} total check-ins, ${report.eventsWithAttendance} events with attendance, ${report.eventsWithoutAttendance} without attendance.`,
    eventLines ? `Events:\n${eventLines}` : 'Events: None',
  ].join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!res.ok) return report.summaryText;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || report.summaryText;
  } catch {
    return report.summaryText;
  }
}