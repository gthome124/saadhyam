import type { Fast, Meal, Profile, WeightEntry } from '../db/types';
import { dayKey } from '../lib/date';
import { fastStats, streakOf } from './fasting';
import { milestones } from './predict';
import type { TrendPoint } from './trend';

export interface Win {
  id: string;
  emoji: string;
  text: string;
}

export interface MotivationInput {
  points: TrendPoint[];
  weights: WeightEntry[];
  meals: Meal[];
  fasts: Fast[];
  profile: Profile;
  now?: number;
}

const f1 = (n: number) => Math.abs(n).toFixed(1);

/** Consecutive days (ending at the last point) where the trend went down. */
export function trendFallingDays(points: TrendPoint[]): number {
  let n = 0;
  for (let i = points.length - 1; i > 0; i--) {
    if (points[i].trend < points[i - 1].trend - 1e-9) n++;
    else break;
  }
  return n;
}

export function loggingStreak(weights: WeightEntry[], meals: Meal[], now = Date.now()) {
  const days = new Set([...weights.map((w) => w.day), ...meals.map((m) => m.day)]);
  return streakOf(days, dayKey(now));
}

export function startWeight(input: Pick<MotivationInput, 'points' | 'profile'>): number | undefined {
  return input.profile.startLb ?? input.points[0]?.raw ?? input.points[0]?.trend;
}

/** Positive messages drawn from the data. Never shames: a gain is framed against the trend. */
export function wins(input: MotivationInput): Win[] {
  const { points, weights, meals, fasts, now = Date.now() } = input;
  const out: Win[] = [];
  const last = points[points.length - 1];
  if (!last) return out;
  const start = startWeight(input);

  // A scale gain today: put it in context first.
  const raws = points.filter((p) => p.raw !== undefined);
  const lastRaw = raws[raws.length - 1];
  const prevRaw = raws[raws.length - 2];
  const week = points.length > 7 ? last.trend - points[points.length - 8].trend : undefined;
  if (lastRaw && prevRaw && lastRaw.day === last.day && lastRaw.raw! - prevRaw.raw! >= 0.5) {
    if (week !== undefined && week < 0) {
      out.push({ id: 'gain-context', emoji: '🌊', text: `The scale is up today, but your trend is still down ${f1(week)} lb this week. Day-to-day swings are mostly water.` });
    } else if (start !== undefined && start - last.trend > 0.5) {
      out.push({ id: 'gain-context', emoji: '🌊', text: `The scale is up today. That's normal. You're still ${f1(start - last.trend)} lb below where you started.` });
    } else {
      out.push({ id: 'gain-context', emoji: '🌊', text: 'The scale is up today. Daily numbers bounce around; the trend line is what counts.' });
    }
  }

  if (points.length >= 15) {
    const from = points[Math.max(0, points.length - 31)];
    const month = last.trend - from.trend;
    if (month <= -0.5) out.push({ id: 'month', emoji: '📉', text: `Down ${f1(month)} lb this month.` });
  }
  const falling = trendFallingDays(points);
  if (falling >= 3) out.push({ id: 'falling', emoji: '🔥', text: `Your trend has dropped ${falling} days in a row.` });
  if (points.length >= 7 && points.every((p) => last.trend <= p.trend + 1e-9) && start !== undefined && last.trend < start) {
    out.push({ id: 'lowest', emoji: '🏔️', text: `Lowest trend weight yet: ${last.trend.toFixed(1)} lb.` });
  }
  if (start !== undefined && start - last.trend >= 1) {
    out.push({ id: 'total', emoji: '💪', text: `${f1(start - last.trend)} lb lost since you started.` });
  }
  const log = loggingStreak(weights, meals, now);
  if (log.current >= 3) out.push({ id: 'log-streak', emoji: '📅', text: `${log.current}-day logging streak. Keep it going!` });
  const fs = fastStats(fasts, now);
  if (fs.streakDays >= 2) out.push({ id: 'fast-streak', emoji: '⏱️', text: `${fs.streakDays} days in a row of reaching your fasting goal.` });
  return out;
}

export interface Badge {
  id: string;
  emoji: string;
  name: string;
  desc: string;
  unlocked: boolean;
}

export function badges(input: MotivationInput): Badge[] {
  const { points, weights, meals, fasts, profile, now = Date.now() } = input;
  const last = points[points.length - 1];
  const start = startWeight(input);
  const lost = last && start !== undefined ? start - last.trend : 0;
  const fs = fastStats(fasts, now);
  const log = loggingStreak(weights, meals, now);
  const list: Badge[] = [
    { id: 'first-weigh-in', emoji: '⚖️', name: 'First step', desc: 'Log your first weight', unlocked: weights.length > 0 },
    { id: 'first-meal', emoji: '🍽️', name: 'Food diary', desc: 'Log your first meal', unlocked: meals.length > 0 },
    { id: 'first-fast', emoji: '⏳', name: 'First fast', desc: 'Complete a fast', unlocked: fs.completed > 0 },
    { id: 'first-16h', emoji: '🌙', name: '16-hour fast', desc: 'Fast for 16 hours or more', unlocked: fs.sixteenHourFasts > 0 },
    { id: 'fast-24h', emoji: '🌗', name: 'Full day', desc: 'Fast for 24 hours', unlocked: fs.longestHours >= 24 },
    { id: 'fast-10', emoji: '🔟', name: 'Ten goals', desc: 'Reach your fasting goal 10 times', unlocked: fs.goalsMet >= 10 },
    { id: 'fast-streak-7', emoji: '🗓️', name: 'Fasting week', desc: 'Reach your fasting goal 7 days in a row', unlocked: fs.bestStreakDays >= 7 },
    { id: 'streak-7', emoji: '📅', name: '7-day streak', desc: 'Log something 7 days in a row', unlocked: log.best >= 7 },
    { id: 'streak-30', emoji: '🏅', name: '30-day streak', desc: 'Log something 30 days in a row', unlocked: log.best >= 30 },
    { id: 'streak-100', emoji: '🏆', name: '100-day streak', desc: 'Log something 100 days in a row', unlocked: log.best >= 100 },
  ];
  const toGo = profile.goalLb !== undefined && start !== undefined ? start - profile.goalLb : 0;
  const maxLoss = Math.max(10, Math.ceil(Math.max(toGo, lost) / 5) * 5);
  for (let n = 5; n <= Math.min(maxLoss, 200); n += 5) {
    list.push({ id: `lost-${n}`, emoji: n % 25 === 0 ? '💎' : '⭐', name: `${n} lb down`, desc: `Trend ${n} lb below your start`, unlocked: lost >= n });
  }
  if (profile.goalLb !== undefined && start !== undefined && last) {
    const reached = profile.goalLb < start ? last.trend <= profile.goalLb : last.trend >= profile.goalLb;
    list.push({ id: 'goal', emoji: '🏁', name: 'Goal reached', desc: `Trend at ${profile.goalLb} lb`, unlocked: reached });
  }
  return list;
}

/** Milestones the trend has reached that haven't been celebrated yet. */
export function newMilestones(input: MotivationInput, celebrated: number[]): number[] {
  const last = input.points[input.points.length - 1];
  const start = startWeight(input);
  const { goalLb, milestoneStep, customMilestones } = input.profile;
  if (!last || start === undefined || goalLb === undefined) return [];
  const down = goalLb < start;
  return milestones(start, goalLb, milestoneStep, customMilestones)
    .filter((m) => (down ? last.trend <= m : last.trend >= m))
    .filter((m) => !celebrated.includes(m));
}
