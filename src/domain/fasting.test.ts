import { describe, it, expect } from 'vitest';
import { HOUR_MS, fastStats, planHours, progress, stageAt, streakOf } from './fasting';
import type { Fast } from '../db/types';

// Tests run in America/Los_Angeles (see vite.config.ts) so DST is exercised.
const local = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

const fast = (start: number, end: number | undefined, goalHours = 16): Fast => ({
  id: `${start}`, updatedAt: 1, start, end, goalHours, plan: '16:8',
});

describe('plans and stages', () => {
  it('maps plans to hours', () => {
    expect(planHours('16:8')).toBe(16);
    expect(planHours('OMAD')).toBe(23);
    expect(planHours('custom', 13.3)).toBe(13.5);
    expect(planHours('custom', 500)).toBe(72);
  });
  it('picks the stage for elapsed hours', () => {
    expect(stageAt(0).name).toBe('Digesting');
    expect(stageAt(11.9).name).toBe('Blood sugar falling');
    expect(stageAt(12).name).toBe('Fat burning');
    expect(stageAt(17).name).toBe('Ketosis');
    expect(stageAt(30).name).toBe('Autophagy');
  });
});

describe('progress', () => {
  it('handles a fast across midnight', () => {
    const p = progress(fast(local(2026, 6, 1, 20), undefined), local(2026, 6, 2, 9, 30));
    expect(p.hours).toBeCloseTo(13.5);
    expect(p.fraction).toBeCloseTo(13.5 / 16);
    expect(p.stage.name).toBe('Fat burning');
    expect(p.next?.name).toBe('Ketosis');
    expect(p.nextInMs).toBe(2.5 * HOUR_MS);
    expect(p.goalReached).toBe(false);
  });

  it('uses real elapsed time across the spring-forward DST change', () => {
    // 8 PM PST to noon PDT on 2026-03-08 is 16 h on the clock but 15 h of real time.
    const p = progress(fast(local(2026, 3, 7, 20), local(2026, 3, 8, 12)));
    expect(p.hours).toBe(15);
    expect(p.goalReached).toBe(false);
  });

  it('uses real elapsed time across the fall-back DST change', () => {
    // 8 PM PDT to noon PST on 2026-11-01 is 17 h of real time.
    const p = progress(fast(local(2026, 10, 31, 20), local(2026, 11, 1, 12)));
    expect(p.hours).toBe(17);
    expect(p.goalReached).toBe(true);
    expect(p.overHours).toBe(1);
  });

  it('never goes negative when the start is in the future', () => {
    expect(progress(fast(2000, undefined), 1000).hours).toBe(0);
  });
});

describe('streaks and stats', () => {
  it('counts consecutive days ending today or yesterday', () => {
    expect(streakOf(new Set(['2026-05-01', '2026-05-02', '2026-05-03']), '2026-05-03')).toEqual({ current: 3, best: 3 });
    expect(streakOf(new Set(['2026-05-01', '2026-05-02']), '2026-05-03').current).toBe(2);
    expect(streakOf(new Set(['2026-05-01', '2026-05-02']), '2026-05-04').current).toBe(0);
    expect(streakOf(new Set(['2026-04-01', '2026-04-02', '2026-04-03', '2026-05-02']), '2026-05-02')).toEqual({ current: 1, best: 3 });
  });

  it('only fasts that met their goal count toward the streak', () => {
    const fasts = [
      fast(local(2026, 5, 1, 20), local(2026, 5, 2, 12)), // 16 h, met, ends May 2
      fast(local(2026, 5, 2, 20), local(2026, 5, 3, 10)), // 14 h, missed
      fast(local(2026, 5, 3, 20), local(2026, 5, 4, 13)), // 17 h, met
      fast(local(2026, 5, 4, 20), undefined), // running
    ];
    const s = fastStats(fasts, local(2026, 5, 4, 22));
    expect(s.completed).toBe(3);
    expect(s.goalsMet).toBe(2);
    expect(s.longestHours).toBe(17);
    expect(s.streakDays).toBe(1);
    expect(s.bestStreakDays).toBe(1);
    expect(s.sixteenHourFasts).toBe(2);
  });

  it('is empty with no fasts', () => {
    expect(fastStats([]).longestHours).toBe(0);
  });
});
