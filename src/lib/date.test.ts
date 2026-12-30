import { describe, it, expect } from 'vitest';
import { addDays, dayKey, diffDays, firstOfNextMonth, formatDuration, fromLocalInput, toLocalInput } from './date';

describe('date helpers', () => {
  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09'); // US DST starts 2026-03-08
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts calendar days', () => {
    expect(diffDays('2026-03-07', '2026-03-09')).toBe(2);
    expect(diffDays('2026-11-01', '2026-10-31')).toBe(-1);
  });

  it('round-trips datetime-local values', () => {
    const ts = new Date(2026, 5, 4, 7, 30).getTime();
    expect(toLocalInput(ts)).toBe('2026-06-04T07:30');
    expect(fromLocalInput('2026-06-04T07:30')).toBe(ts);
    expect(dayKey(ts)).toBe('2026-06-04');
  });

  it('formats durations and next month', () => {
    expect(formatDuration(16 * 3600_000 + 5 * 60_000)).toBe('16h 05m');
    expect(firstOfNextMonth('2026-12-15')).toBe('2027-01-01');
    expect(firstOfNextMonth('2026-02-10')).toBe('2026-03-01');
  });
});
