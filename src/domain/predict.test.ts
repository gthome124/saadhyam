import { describe, it, expect } from 'vitest';
import { forecast, linearFit, milestones, predictDay, projectOn, trendRate } from './predict';
import type { TrendPoint } from './trend';
import { addDays } from '../lib/date';

/** A trend that moves exactly `perDay` lb each day. */
function line(days: number, start: number, perDay: number, from = '2026-01-01'): TrendPoint[] {
  return Array.from({ length: days }, (_, i) => ({ day: addDays(from, i), trend: start + perDay * i, raw: start + perDay * i }));
}

describe('linearFit', () => {
  it('recovers an exact line', () => {
    const { slope, intercept } = linearFit([0, 1, 2, 3], [10, 8, 6, 4]);
    expect(slope).toBeCloseTo(-2);
    expect(intercept).toBeCloseTo(10);
  });
  it('handles a single point', () => {
    expect(linearFit([0], [5])).toEqual({ slope: 0, intercept: 5 });
  });
});

describe('trendRate', () => {
  it('needs a week of data, and is an early estimate until two weeks', () => {
    expect(trendRate(line(7, 200, -0.2))).toBeUndefined(); // 6-day span
    const early = trendRate(line(10, 200, -0.2))!;
    expect(early.early).toBe(true);
    expect(early.perWeek).toBeCloseTo(-1.4);
    const full = trendRate(line(40, 200, -0.2))!;
    expect(full.early).toBe(false);
    expect(full.spanDays).toBe(28);
  });
});

describe('milestones', () => {
  it('steps down every 5 lb and ends at the goal', () => {
    expect(milestones(212, 180)).toEqual([210, 205, 200, 195, 190, 185, 180]);
    expect(milestones(210, 196)).toEqual([205, 200, 196]);
  });
  it('supports custom milestones and weight gain', () => {
    expect(milestones(212, 180, 5, [200, 190, 220])).toEqual([200, 190, 180]);
    expect(milestones(120, 131)).toEqual([125, 130, 131]);
  });
});

describe('predictions', () => {
  const rate = { perDay: -1 / 7, perWeek: -1, spanDays: 28, early: false };

  it('predicts when a target is reached', () => {
    expect(predictDay('2026-01-01', 200, 195, rate)).toBe('2026-02-05'); // 35 days at 1 lb/week
  });

  it('returns no date for a flat or rising trend', () => {
    expect(predictDay('2026-01-01', 200, 195, { ...rate, perDay: 0.01 / 7, perWeek: 0.01 })).toBeUndefined();
    expect(predictDay('2026-01-01', 200, 195, { ...rate, perDay: 0.5 / 7, perWeek: 0.5 })).toBeUndefined();
  });

  it('projects weight on a date', () => {
    expect(projectOn('2026-01-01', 200, rate, '2026-01-15')).toBeCloseTo(198);
  });

  it('builds a full forecast', () => {
    const f = forecast(line(29, 204, -0.2), { startLb: 204, goalLb: 190 });
    expect(f.status).toBe('ok');
    if (f.status !== 'ok') return;
    // current trend = 204 − 0.2·28 = 198.4
    expect(f.rate.perWeek).toBeCloseTo(-1.4);
    expect(f.milestones.map((m) => [m.lb, m.reached])).toEqual([[200, true], [195, false], [190, false]]);
    expect(f.next?.lb).toBe(195);
    expect(f.next?.day).toBe(addDays('2026-01-29', 17)); // 3.4 / 0.2 = 17 days
    expect(f.goal.isGoal).toBe(true);
    expect(f.nextMonth.day).toBe('2026-02-01');
    expect(f.nextMonth.lb).toBeCloseTo(198.4 - 0.2 * 3);
  });

  it('reports a flat trend and lack of data', () => {
    expect(forecast(line(29, 200, 0.05), { goalLb: 190 }).status).toBe('flat');
    expect(forecast(line(3, 200, -0.2), { goalLb: 190 }).status).toBe('need-data');
    expect(forecast(line(3, 200, -0.2), {}).status).toBe('no-goal');
  });
});
