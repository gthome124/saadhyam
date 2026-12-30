import type { Fast } from '../db/types';
import { addDays, dayKey, diffDays } from '../lib/date';

export const HOUR_MS = 3_600_000;

export const PLANS = [
  { id: '16:8', hours: 16, label: '16:8', desc: '16 h fast, 8 h eating window' },
  { id: '18:6', hours: 18, label: '18:6', desc: '18 h fast, 6 h eating window' },
  { id: '20:4', hours: 20, label: '20:4', desc: '20 h fast, 4 h eating window' },
  { id: 'OMAD', hours: 23, label: 'OMAD', desc: 'One meal a day (23 h fast)' },
  { id: 'custom', hours: 0, label: 'Custom', desc: 'Choose your own length' },
] as const;

export function planHours(plan: string, customHours?: number): number {
  if (plan === 'custom') return clampHours(customHours ?? 14);
  return PLANS.find((p) => p.id === plan)?.hours ?? 16;
}

export const clampHours = (h: number) => Math.min(72, Math.max(1, Math.round(h * 2) / 2));

/**
 * Approximate fasting stages. Timings vary a lot between people; these are general guides
 * commonly used by fasting apps, not medical facts.
 */
export const STAGES = [
  { hours: 0, name: 'Digesting', desc: 'Your body is using energy from your last meal.' },
  { hours: 4, name: 'Blood sugar falling', desc: 'Blood sugar and insulin start to settle after the meal.' },
  { hours: 12, name: 'Fat burning', desc: 'Stored glycogen runs low and the body leans more on fat for fuel.' },
  { hours: 16, name: 'Ketosis', desc: 'Roughly 16–18 h in, the liver makes more ketones from fat.' },
  { hours: 24, name: 'Autophagy', desc: 'Around a day in, cell clean-up processes are thought to increase.' },
] as const;

export type Stage = (typeof STAGES)[number];

export function elapsedHours(start: number, now: number): number {
  return Math.max(0, now - start) / HOUR_MS;
}

export function stageAt(hours: number): Stage {
  let s: Stage = STAGES[0];
  for (const st of STAGES) if (hours >= st.hours) s = st;
  return s;
}

export function nextStage(hours: number): Stage | undefined {
  return STAGES.find((s) => s.hours > hours);
}

export interface FastProgress {
  hours: number;
  fraction: number; // 0..1 of goal
  overHours: number; // hours past the goal
  goalReached: boolean;
  goalAt: number; // timestamp when the goal is (or was) reached
  stage: Stage;
  next?: Stage;
  nextInMs?: number;
}

export function progress(fast: Pick<Fast, 'start' | 'end' | 'goalHours'>, now = Date.now()): FastProgress {
  const until = fast.end ?? now;
  const hours = elapsedHours(fast.start, until);
  const next = nextStage(hours);
  return {
    hours,
    fraction: Math.min(1, hours / fast.goalHours),
    overHours: Math.max(0, hours - fast.goalHours),
    goalReached: hours >= fast.goalHours,
    goalAt: fast.start + fast.goalHours * HOUR_MS,
    stage: stageAt(hours),
    next,
    nextInMs: next ? fast.start + next.hours * HOUR_MS - until : undefined,
  };
}

export const durationHours = (f: Fast) => (f.end === undefined ? 0 : elapsedHours(f.start, f.end));
export const metGoal = (f: Fast) => f.end !== undefined && durationHours(f) >= f.goalHours;

export interface FastStats {
  completed: number;
  goalsMet: number;
  longestHours: number;
  streakDays: number; // consecutive days (by end date) with a fast that met its goal
  bestStreakDays: number;
  sixteenHourFasts: number;
}

/** Counts a run of consecutive days. The run is current if it ends today or yesterday. */
export function streakOf(days: Set<string>, today: string): { current: number; best: number } {
  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let prev: string | undefined;
  for (const d of sorted) {
    run = prev && diffDays(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

export function fastStats(fasts: Fast[], now = Date.now()): FastStats {
  const done = fasts.filter((f) => f.end !== undefined);
  const met = done.filter(metGoal);
  const { current, best } = streakOf(new Set(met.map((f) => dayKey(f.end!))), dayKey(now));
  return {
    completed: done.length,
    goalsMet: met.length,
    longestHours: Math.max(0, ...done.map(durationHours)),
    streakDays: current,
    bestStreakDays: best,
    sixteenHourFasts: done.filter((f) => durationHours(f) >= 16).length,
  };
}
