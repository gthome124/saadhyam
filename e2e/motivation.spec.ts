import { test, expect } from '@playwright/test';
import { seed, weightSeries } from './helpers';

test('wins, daily tip, badges and a milestone celebration', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // 39 days losing ~0.2 lb/day from 206.5 → trend 200.7; logging 185 today pulls it to 199.1.
  await seed(page, {
    weights: weightSeries(40, 206.5, 0.2).slice(0, 39), // leave today for the user to log
    settings: [{ id: 'profile', updatedAt: 1, value: { startLb: 206.5, goalLb: 190, milestoneStep: 5 } }],
  });
  await expect(page.getByRole('list', { name: 'Wins' })).toContainText(/Down \d\.\d lb this month/);
  await expect(page.getByTestId('tip')).not.toBeEmpty();
  await expect(page.getByTestId('badge-on').first()).toBeVisible();
  // The first visit only records what is already earned.
  await expect(page.getByTestId('celebration')).toHaveCount(0);

  // A big drop today pulls the trend below 200: the 200 lb milestone is celebrated.
  await expect(page.getByText("You haven't weighed in today.")).toBeVisible();
  const before = Number((await page.getByTestId('trend-weight').textContent())!.replace(' lb', ''));
  expect(before).toBeGreaterThan(200);
  const form = page.getByRole('form', { name: 'Log weight' });
  await form.getByLabel('Weight (lb)').fill('185');
  await form.getByRole('button', { name: 'Log weight' }).click();
  await expect(page.getByTestId('celebration')).toContainText('Milestone reached: 200 lb!');
  await expect(page.getByRole('region', { name: "Today's weigh-in" }).or(page.getByText('Logged 185.0 lb today'))).toBeVisible();

  // It does not celebrate again on the next visit.
  await page.reload();
  await expect(page.getByTestId('trend-weight')).toBeVisible();
  await expect(page.getByTestId('celebration')).toHaveCount(0);
});
