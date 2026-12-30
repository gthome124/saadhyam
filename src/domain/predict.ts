import { addDays, diffDays, firstOfNextMonth } from '../lib/date';
import type { TrendPoint } from './trend';

export const RATE_WINDOW_DAYS = 28; // fit over the last 4 weeks...
export const RATE_MIN_DAYS = 14; // ...and need 2 weeks for a confident rate
export const EARLY_MIN_DAYS = 7; // between 1 and 2 weeks the rate is shown as an early estimate
export const FLAT_LB_PER_WEEK = 0.1; // slower than this counts as flat

export interface Rate {
  perDay: number; // lb/day, negative = losing
  perWeek: number;
  spanDays: number;
  early: boolean;
}

/** Least-squares line through (x, y). Returns slope and intercept. */
export function linearFit(xs: number[], ys: number[]): { slope: number; intercept: number } {
  const n = xs.length;
  if (n < 2) return { slope: 0, intercept: ys[0] ?? 0 };
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  return { slope, intercept: my - slope * mx };
}

/** Rate of change of the trend over the last 2–4 weeks. Undefined with under a week of data. */
export function trendRate(points: TrendPoint[]): Rate | undefined {
  if (points.length < 2) return undefined;
  const window = points.slice(-(RATE_WINDOW_DAYS + 1));
  const spanDays = window.length - 1;
  if (spanDays < EARLY_MIN_DAYS) return undefined;
  const xs = window.map((_, i) => i);
  const { slope } = linearFit(xs, window.map((p) => p.trend));
  return { perDay: slope, perWeek: slope * 7, spanDays, early: spanDays < RATE_MIN_DAYS };
}

export function isFlat(rate: Rate, direction: number): boolean {
  return Math.abs(rate.perWeek) < FLAT_LB_PER_WEEK || Math.sign(rate.perDay) !== direction;
}

/** Milestones between start and goal: every `step` lb, ending with the goal itself. */
export function milestones(startLb: number, goalLb: number, step = 5, custom?: number[]): number[] {
  const down = goalLb < startLb;
  const beyond = (v: number) => (down ? v <= goalLb : v >= goalLb);
  let list: number[];
  if (custom && custom.length) {
    list = custom.filter((v) => (down ? v < startLb && v > goalLb : v > startLb && v < goalLb));
  } else {
    list = [];
    const s = Math.max(0.5, step);
    let v = down ? Math.floor(startLb / s) * s : Math.ceil(startLb / s) * s;
    if (v === startLb) v += down ? -s : s;
    while (!beyond(v)) {
      list.push(v);
      v += down ? -s : s;
    }
  }
  const uniq = [...new Set([...list, goalLb])];
  return uniq.sort((a, b) => (down ? b - a : a - b));
}

/** Day the trend reaches `target`, or undefined when the trend is flat or heading the wrong way. */
export function predictDay(today: string, currentLb: number, target: number, rate: Rate): string | undefined {
  const direction = Math.sign(target - currentLb);
  if (direction === 0) return today;
  if (isFlat(rate, direction)) return undefined;
  const days = Math.ceil((target - currentLb) / rate.perDay - 1e-6);
  return days > 365 * 5 ? undefined : addDays(today, days);
}

export function projectOn(today: string, currentLb: number, rate: Rate, day: string): number {
  return currentLb + rate.perDay * diffDays(today, day);
}

export interface MilestoneStatus {
  lb: number;
  reached: boolean;
  isGoal: boolean;
  day?: string; // predicted date, if not reached
}

export type Forecast =
  | { status: 'no-goal' }
  | { status: 'need-data'; milestones: MilestoneStatus[] }
  | {
      status: 'flat' | 'ok';
      rate: Rate;
      milestones: MilestoneStatus[];
      next?: MilestoneStatus;
      goal: MilestoneStatus;
      nextMonth: { day: string; lb: number };
    };

export function forecast(
  points: TrendPoint[],
  opts: { startLb?: number; goalLb?: number; step?: number; custom?: number[] },
): Forecast {
  if (!opts.goalLb || points.length === 0) return { status: 'no-goal' };
  const last = points[points.length - 1];
  const today = last.day;
  const current = last.trend;
  const start = opts.startLb ?? points[0].raw ?? points[0].trend;
  const down = opts.goalLb < start;
  const reached = (lb: number) => (down ? current <= lb : current >= lb);
  const rate = trendRate(points);
  const list = milestones(start, opts.goalLb, opts.step, opts.custom).map<MilestoneStatus>((lb) => ({
    lb,
    reached: reached(lb),
    isGoal: lb === opts.goalLb,
    day: !reached(lb) && rate ? predictDay(today, current, lb, rate) : undefined,
  }));
  if (!rate) return { status: 'need-data', milestones: list };
  const goal = list[list.length - 1];
  const flat = isFlat(rate, down ? -1 : 1);
  const nm = firstOfNextMonth(today);
  return {
    status: flat ? 'flat' : 'ok',
    rate,
    milestones: list,
    next: list.find((m) => !m.reached),
    goal,
    nextMonth: { day: nm, lb: projectOn(today, current, rate, nm) },
  };
}
