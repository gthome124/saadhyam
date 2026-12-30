import { test, expect } from '@playwright/test';
import { openTab, seed, dayOf } from './helpers';

test('Today shows the calorie target and what is left', async ({ page }) => {
  const now = new Date();
  await seed(page, {
    // 200 lb, 70 in, 40 y, male, light activity, 1 lb/week → target 2007 kcal (see tdee.test.ts)
    weights: [{ id: 'w1', updatedAt: 1, ts: now.getTime(), day: dayOf(now), lb: 200 }],
    settings: [{ id: 'profile', updatedAt: 1, value: { sex: 'male', age: 40, heightIn: 70, activity: 'light', weeklyLossLb: 1, goalLb: 180 } }],
    meals: [{ id: 'm1', updatedAt: 1, ts: now.getTime(), day: dayOf(now), description: 'lunch', kcal: 1387 }],
  });
  await expect(page.getByTestId('calorie-summary')).toHaveText('2,007 kcal target · 620 left');

  // A faster goal hits the floor and the app says so.
  await openTab(page, 'Settings');
  await page.getByLabel('Target loss per week').selectOption('2');
  await page.getByLabel('Age').fill('75');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await openTab(page, 'Today');
  await expect(page.getByTestId('calorie-summary')).toHaveText('1,500 kcal target · 113 left');
  await expect(page.getByRole('note').filter({ hasText: 'below the usual minimum' })).toBeVisible();
});
