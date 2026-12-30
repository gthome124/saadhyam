import { test, expect } from '@playwright/test';
import { openTab } from './helpers';

const pad = (n: number) => String(n).padStart(2, '0');
const localInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

test('a fast started earlier shows the right time and stage after reopening', async ({ page }) => {
  await page.goto('./');
  await openTab(page, 'Fast');
  await page.getByRole('radio', { name: '16:8' }).click();
  await page.getByLabel('I started earlier').check();
  const started = await page.evaluate(() => Date.now() - 13 * 3600_000);
  await page.getByLabel('Started at').fill(localInput(new Date(started)));
  await page.getByRole('button', { name: 'Start 16 h fast' }).click();

  await expect(page.getByTestId('fast-stage')).toHaveText('Fat burning');
  await expect(page.getByTestId('fast-elapsed')).toHaveText(/^13:0\d:\d\d$/);

  // Close and reopen: the timer comes from the stored start time.
  await page.reload();
  await expect(page.getByTestId('fast-elapsed')).toHaveText(/^13:0\d:\d\d$/);
  await expect(page.getByText(/Ketosis in 2h 5\dm/)).toBeVisible();

  await page.getByRole('button', { name: 'End fast' }).click();
  const history = page.getByRole('list', { name: 'Fasting history' });
  await expect(history.getByRole('listitem')).toHaveCount(1);
  await expect(history).toContainText('13h 0');
  await expect(page.getByTestId('fast-streak')).toHaveText('0'); // 13 h did not meet the 16 h goal
});
