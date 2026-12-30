// Date helpers. A "day key" is a local calendar date string YYYY-MM-DD.
// Day arithmetic is done on calendar dates (via UTC), so DST changes never shift a day.

export const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(ts: number | Date = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function keyToUtc(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = new Date(keyToUtc(key) + n * DAY_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Whole calendar days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((keyToUtc(b) - keyToUtc(a)) / DAY_MS);
}

/** Local midnight timestamp of a day key. */
export function keyToLocalTs(key: string, hours = 0, minutes = 0): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, hours, minutes).getTime();
}

/** Value for <input type="datetime-local">. */
export function toLocalInput(ts: number): string {
  const d = new Date(ts);
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): number {
  const [date, time = '00:00'] = v.split('T');
  const [h, m] = time.split(':').map(Number);
  return keyToLocalTs(date, h, m);
}

export function formatDay(key: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return new Date(keyToLocalTs(key, 12)).toLocaleDateString(undefined, opts);
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${pad(m)}m`;
}

/** First day of the month after the given day. */
export function firstOfNextMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
}
