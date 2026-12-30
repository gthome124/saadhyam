import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openTab, seed } from './helpers';

test('fast-end reminder downloads a calendar event at the goal time', async ({ page }) => {
  const start = Date.UTC(2030, 0, 1, 4, 0); // a fixed start makes the expected end time exact
  await seed(page, { fasts: [{ id: 'run', updatedAt: 1, start, goalHours: 16, plan: '16:8' }] });
  await openTab(page, 'Fast');
  await page.getByText('Remind me when the fast ends').click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Add to Calendar/ }).click();
  const file = await (await dl).path();
  const ics = readFileSync(file, 'utf8');
  expect((await dl).suggestedFilename()).toBe('fast-complete.ics');
  expect(ics).toContain('DTSTART:20300101T200000Z');
  expect(ics).toContain('BEGIN:VALARM');
});

test('daily weigh-in reminder uses the chosen time', async ({ page }) => {
  await page.goto('./');
  await openTab(page, 'Settings');
  await page.getByLabel('Time').fill('06:45');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Add daily reminder/ }).click();
  const ics = readFileSync(await (await dl).path(), 'utf8');
  expect(ics).toMatch(/DTSTART:\d{8}T064500\r\n/);
  expect(ics).toContain('RRULE:FREQ=DAILY');
});
