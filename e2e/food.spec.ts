import { test, expect } from '@playwright/test';
import { openTab, seed } from './helpers';

const pad = (n: number) => String(n).padStart(2, '0');
const localInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

test('logging a meal ends the running fast at the meal time', async ({ page }) => {
  const now = Date.now();
  // Round to the minute because datetime-local inputs drop seconds.
  const fastStart = Math.floor((now - 18 * 3600_000) / 60_000) * 60_000;
  const mealAt = Math.floor((now - 60 * 60_000) / 60_000) * 60_000;
  await seed(page, { fasts: [{ id: 'run', updatedAt: 1, start: fastStart, goalHours: 16, plan: '16:8' }] });

  await openTab(page, 'Food');
  const form = page.getByRole('form', { name: 'Log a meal' });
  await form.getByLabel('What did you eat?').fill('Grilled chicken salad');
  await form.getByLabel('Time', { exact: true }).fill(localInput(new Date(mealAt)));
  await form.getByLabel('Calories', { exact: true }).fill('450');
  await expect(form.getByLabel('End fast at this time?')).toBeChecked();
  await form.getByRole('button', { name: 'Log meal' }).click();

  const meals = page.getByRole('list', { name: 'Meals' });
  await expect(meals.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByTestId('day-total')).toContainText('450 kcal');

  await openTab(page, 'Fast');
  await expect(page.getByRole('button', { name: 'End fast' })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Fasting history' })).toContainText('17h 00m');
  await expect(page.getByTestId('fast-streak')).toHaveText('1');

  // Today suggests starting the next fast from the last meal.
  await openTab(page, 'Today');
  const suggestion = page.getByRole('note', { name: 'Fasting suggestion' });
  await expect(suggestion).toBeVisible();
  await suggestion.getByRole('button', { name: /Start fast from/ }).click();
  await expect(page.getByRole('link', { name: 'Current fast' })).toContainText('1h 0');
});

test('logging a meal without a running fast does not offer to end one', async ({ page }) => {
  await page.goto('./');
  await openTab(page, 'Food');
  const form = page.getByRole('form', { name: 'Log a meal' });
  await expect(form.getByLabel('End fast at this time?')).toHaveCount(0);
  await form.getByLabel('What did you eat?').fill('Apple');
  await form.getByRole('button', { name: 'Log meal' }).click();
  await expect(form.getByRole('alert')).toHaveText('Enter calories (0–20000).');
});
