import { describe, it, expect } from 'vitest';
import { badges, loggingStreak, newMilestones, trendFallingDays, wins, type MotivationInput } from './motivation';
import { computeTrend } from './trend';
import { addDays } from '../lib/date';
import type { Fast, WeightEntry } from '../db/types';

const NOW = new Date(2026, 5, 30, 12).getTime(); // 2026-06-30 local
const TODAY = '2026-06-30';

function weightsEnding(values: number[]): WeightEntry[] {
  return values.map((lb, i) => {
    const day = addDays(TODAY, i - values.length + 1);
    return { id: `w${i}`, updatedAt: 1, ts: NOW, day, lb };
  });
}

function input(values: number[], extra: Partial<MotivationInput> = {}): MotivationInput {
  const weights = weightsEnding(values);
  return { points: computeTrend(weights), weights, meals: [], fasts: [], profile: {}, now: NOW, ...extra };
}

const steady = (days: number, start: number, perDay: number) => Array.from({ length: days }, (_, i) => start - i * perDay);

describe('wins', () => {
  it('celebrates a monthly loss, a falling streak, a new low, total lost and the logging streak', () => {
    const w = wins(input(steady(40, 210, 0.15)));
    const ids = w.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['month', 'falling', 'lowest', 'total', 'log-streak']));
    expect(w.find((x) => x.id === 'month')!.text).toMatch(/^Down 4\.\d lb this month\.$/);
    expect(w.find((x) => x.id === 'falling')!.text).toBe('Your trend has dropped 39 days in a row.');
  });

  it('frames a scale gain against the falling trend instead of scolding', () => {
    const values = [...steady(20, 205, 0.2), 202.5];
    const w = wins(input(values));
    expect(w[0].id).toBe('gain-context');
    expect(w[0].text).toMatch(/still down \d\.\d lb this week/);
    expect(w.map((x) => x.text).join(' ')).not.toMatch(/fail|bad|lazy|ruin/i);
  });

  it('says nothing without data', () => {
    expect(wins(input([]))).toEqual([]);
  });

  it('counts consecutive falling trend days', () => {
    expect(trendFallingDays(computeTrend(weightsEnding([200, 201, 200, 199, 198])))).toBe(3);
  });
});

describe('streaks and badges', () => {
  it('counts logging days from weights and meals', () => {
    const weights = weightsEnding([200, 200, 200]);
    const meals = [{ id: 'm', updatedAt: 1, ts: NOW, day: addDays(TODAY, -3), description: 'x', kcal: 1 }];
    expect(loggingStreak(weights, meals, NOW)).toEqual({ current: 4, best: 4 });
  });

  it('unlocks the first 16 h fast and every 5 lb lost', () => {
    const fast: Fast = { id: 'f', updatedAt: 1, start: NOW - 17 * 3600_000, end: NOW, goalHours: 16, plan: '16:8' };
    const b = badges(input(steady(80, 212, 0.15), { fasts: [fast], profile: { startLb: 212, goalLb: 180 } }));
    const on = b.filter((x) => x.unlocked).map((x) => x.id);
    expect(on).toEqual(expect.arrayContaining(['first-weigh-in', 'first-fast', 'first-16h', 'lost-5', 'streak-7', 'streak-30']));
    expect(on).not.toContain('streak-100');
    expect(on).not.toContain('goal');
    expect(b.filter((x) => x.id.startsWith('lost-')).map((x) => x.id)).toEqual(
      ['lost-5', 'lost-10', 'lost-15', 'lost-20', 'lost-25', 'lost-30', 'lost-35'],
    );
  });

  it('finds milestones reached but not yet celebrated', () => {
    const inp = input(steady(60, 212, 0.25), { profile: { startLb: 212, goalLb: 180 } });
    const trend = inp.points[inp.points.length - 1].trend; // about 199
    expect(trend).toBeLessThan(200);
    expect(newMilestones(inp, [])).toEqual([210, 205, 200]);
    expect(newMilestones(inp, [210, 205])).toEqual([200]);
  });
});
