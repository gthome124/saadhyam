import { describe, it, expect } from 'vitest';
import { computeTrend, dailyAverages, trendChange, trendOn } from './trend';
import { addDays } from '../lib/date';

describe('computeTrend', () => {
  it('returns nothing for no data and the reading itself for one entry', () => {
    expect(computeTrend([])).toEqual([]);
    expect(computeTrend([{ day: '2026-01-01', lb: 200 }])).toEqual([{ day: '2026-01-01', raw: 200, trend: 200 }]);
  });

  it('matches a hand-calculated sequence', () => {
    const p = computeTrend([
      { day: '2026-01-01', lb: 200 },
      { day: '2026-01-02', lb: 202 },
      { day: '2026-01-03', lb: 199 },
    ]);
    // 200 → 200 + 0.1·2 = 200.2 → 200.2 + 0.1·(199 − 200.2) = 200.08
    expect(p.map((x) => x.trend)).toEqual([200, expect.closeTo(200.2, 10), expect.closeTo(200.08, 10)]);
  });

  it('interpolates missing days', () => {
    const p = computeTrend([
      { day: '2026-01-01', lb: 200 },
      { day: '2026-01-03', lb: 204 },
    ]);
    expect(p).toHaveLength(3);
    expect(p[1]).toEqual({ day: '2026-01-02', trend: expect.closeTo(200.2, 10) }); // interpolated 202
    expect(p[2].raw).toBe(204);
    expect(p[2].trend).toBeCloseTo(200.58, 10); // 200.2 + 0.1·3.8
  });

  it('averages several readings on the same day and sorts days', () => {
    expect(
      dailyAverages([
        { day: '2026-01-02', lb: 199 },
        { day: '2026-01-01', lb: 200 },
        { day: '2026-01-01', lb: 202 },
      ]),
    ).toEqual([
      { day: '2026-01-01', lb: 201 },
      { day: '2026-01-02', lb: 199 },
    ]);
  });

  it('smooths noisy data into a steady decline', () => {
    const noise = [0.8, -0.6, 1.1, -0.9, 0.3, -0.2, 0.7, -1.0, 0.4, -0.3];
    const entries = Array.from({ length: 60 }, (_, i) => ({
      day: addDays('2026-01-01', i),
      lb: 210 - i * 0.15 + noise[i % noise.length],
    }));
    const p = computeTrend(entries);
    const tail = p.slice(20);
    let falls = 0;
    for (let i = 1; i < tail.length; i++) if (tail[i].trend < tail[i - 1].trend) falls++;
    expect(falls / (tail.length - 1)).toBeGreaterThan(0.8);
  });

  it('looks up trend on a day and computes change', () => {
    const p = computeTrend([
      { day: '2026-01-01', lb: 200 },
      { day: '2026-01-11', lb: 190 },
    ]);
    expect(trendOn(p, '2026-01-01')).toBe(200);
    expect(trendOn(p, '2025-12-31')).toBeUndefined();
    expect(trendChange(p, 7)!).toBeLessThan(0);
  });
});
