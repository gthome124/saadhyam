import { addDays, diffDays } from '../lib/date';

export const SMOOTHING = 0.1; // Hacker's Diet: each day moves the trend 10% toward the scale weight

export interface DayWeight {
  day: string;
  lb: number;
}

export interface TrendPoint {
  day: string;
  raw?: number; // average scale weight that day, if logged
  trend: number;
}

/** Averages multiple readings on the same day. Returns days in order. */
export function dailyAverages(entries: DayWeight[]): DayWeight[] {
  const byDay = new Map<string, { sum: number; n: number }>();
  for (const e of entries) {
    const cur = byDay.get(e.day) ?? { sum: 0, n: 0 };
    cur.sum += e.lb;
    cur.n += 1;
    byDay.set(e.day, cur);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, { sum, n }]) => ({ day, lb: sum / n }));
}

/**
 * Exponentially weighted moving average, one step per calendar day.
 * Missing days use a straight-line interpolation between the readings on either side,
 * so a gap neither freezes the trend nor makes it jump.
 */
export function computeTrend(entries: DayWeight[], alpha = SMOOTHING): TrendPoint[] {
  const days = dailyAverages(entries);
  if (days.length === 0) return [];
  const out: TrendPoint[] = [{ day: days[0].day, raw: days[0].lb, trend: days[0].lb }];
  let t = days[0].lb;
  for (let i = 1; i < days.length; i++) {
    const prev = days[i - 1];
    const cur = days[i];
    const gap = diffDays(prev.day, cur.day);
    for (let k = 1; k <= gap; k++) {
      const v = prev.lb + ((cur.lb - prev.lb) * k) / gap;
      t += alpha * (v - t);
      const day = addDays(prev.day, k);
      out.push(k === gap ? { day, raw: cur.lb, trend: t } : { day, trend: t });
    }
  }
  return out;
}

/** Trend value on a given day, or undefined if outside the series. */
export function trendOn(points: TrendPoint[], day: string): number | undefined {
  if (!points.length) return undefined;
  const i = diffDays(points[0].day, day);
  return i >= 0 && i < points.length ? points[i].trend : undefined;
}

/** Change in trend over the last `days` days (negative = loss). */
export function trendChange(points: TrendPoint[], days: number): number | undefined {
  if (points.length < 2) return undefined;
  const last = points[points.length - 1];
  const from = points[Math.max(0, points.length - 1 - days)];
  return last.trend - from.trend;
}
