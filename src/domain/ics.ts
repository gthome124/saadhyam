// Minimal RFC 5545 calendar files with an alert, for reminders the Calendar app delivers.

export interface IcsEvent {
  uid: string;
  title: string;
  description?: string;
  /** Exact instant (written in UTC), or local wall-clock time (written as "floating" time). */
  start: { utc: number } | { local: { y: number; mo: number; d: number; h: number; mi: number } };
  durationMin: number;
  alarmMinutesBefore?: number;
  rrule?: string; // e.g. "FREQ=DAILY"
  now?: number; // for DTSTAMP; tests pass a fixed value
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

function utcStamp(ts: number): string {
  const d = new Date(ts);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

/** Escapes TEXT values: backslash, semicolon, comma and new lines. */
export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line to 75 octets, continuing with CRLF + space. */
export function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let curLen = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (curLen + len > limit) {
      out.push(cur);
      cur = '';
      curLen = 0;
    }
    cur += ch;
    curLen += len;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs(e: IcsEvent): string {
  const dtstart =
    'utc' in e.start
      ? `DTSTART:${utcStamp(e.start.utc)}`
      : `DTSTART:${e.start.local.y}${pad(e.start.local.mo)}${pad(e.start.local.d)}T${pad(e.start.local.h)}${pad(e.start.local.mi)}00`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Weight app//Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.uid}`,
    `DTSTAMP:${utcStamp(e.now ?? Date.now())}`,
    dtstart,
    `DURATION:PT${Math.max(1, Math.round(e.durationMin))}M`,
    ...(e.rrule ? [`RRULE:${e.rrule}`] : []),
    `SUMMARY:${escapeText(e.title)}`,
    ...(e.description ? [`DESCRIPTION:${escapeText(e.description)}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(e.title)}`,
    `TRIGGER:${e.alarmMinutesBefore ? `-PT${e.alarmMinutesBefore}M` : 'PT0S'}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function fastEndEvent(fast: { id: string; start: number; goalHours: number }, now = Date.now()): string {
  return buildIcs({
    uid: `fast-${fast.id}@weight-app`,
    title: `Fast complete (${fast.goalHours} h) 🎉`,
    description: 'You reached your fasting goal. Open the Weight app to end your fast and log your meal.',
    start: { utc: fast.start + fast.goalHours * 3_600_000 },
    durationMin: 15,
    now,
  });
}

/** A daily weigh-in at a local time, starting on the given date. */
export function weighInEvent(day: string, time: string, now = Date.now()): string {
  const [y, mo, d] = day.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return buildIcs({
    uid: 'daily-weigh-in@weight-app',
    title: 'Weigh in ⚖️',
    description: 'Step on the scale and log your weight in the Weight app.',
    start: { local: { y, mo, d, h, mi } },
    durationMin: 5,
    rrule: 'FREQ=DAILY',
    now,
  });
}
