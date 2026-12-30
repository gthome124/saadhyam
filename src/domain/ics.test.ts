import { describe, it, expect } from 'vitest';
import { buildIcs, escapeText, fastEndEvent, fold, weighInEvent } from './ics';

const NOW = Date.UTC(2026, 11, 30, 16, 0, 0);

function lines(ics: string) {
  // Unfold continuation lines first (RFC 5545 §3.1).
  return ics.replace(/\r\n /g, '').split('\r\n').filter(Boolean);
}

describe('ics', () => {
  it('uses CRLF line endings and the required structure', () => {
    const ics = fastEndEvent({ id: 'abc', start: Date.UTC(2026, 11, 30, 4, 0), goalHours: 16 }, NOW);
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/);
    const l = lines(ics);
    expect(l[0]).toBe('BEGIN:VCALENDAR');
    expect(l).toContain('VERSION:2.0');
    expect(l.some((x) => x.startsWith('PRODID:'))).toBe(true);
    expect(l).toContain('UID:fast-abc@weight-app');
    expect(l).toContain('DTSTAMP:20261230T160000Z');
    expect(l).toContain('DTSTART:20261230T200000Z'); // 04:00Z + 16 h
    expect(l).toContain('DURATION:PT15M');
    expect(l.indexOf('BEGIN:VALARM')).toBeGreaterThan(l.indexOf('BEGIN:VEVENT'));
    expect(l).toContain('ACTION:DISPLAY');
    expect(l).toContain('TRIGGER:PT0S');
    expect(l.at(-1)).toBe('END:VCALENDAR');
    expect(l.filter((x) => x.startsWith('BEGIN:')).length).toBe(l.filter((x) => x.startsWith('END:')).length);
  });

  it('writes a daily recurring weigh-in in floating local time', () => {
    const l = lines(weighInEvent('2026-12-31', '07:15', NOW));
    expect(l).toContain('DTSTART:20261231T071500');
    expect(l).toContain('RRULE:FREQ=DAILY');
    expect(l.some((x) => x.startsWith('SUMMARY:Weigh in'))).toBe(true);
  });

  it('supports an alarm before the event', () => {
    const ics = buildIcs({ uid: 'x', title: 't', start: { utc: NOW }, durationMin: 5, alarmMinutesBefore: 10, now: NOW });
    expect(lines(ics)).toContain('TRIGGER:-PT10M');
  });

  it('escapes text and folds long lines at 75 octets', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
    const long = `DESCRIPTION:${'x'.repeat(200)}`;
    const folded = fold(long);
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
    // Multi-byte characters are never split.
    const emoji = fold(`SUMMARY:${'🎉'.repeat(40)}`);
    expect(emoji.replace(/\r\n /g, '')).toBe(`SUMMARY:${'🎉'.repeat(40)}`);
  });
});
