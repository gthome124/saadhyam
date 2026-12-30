// Screenshots for visual review: SCREENSHOTS=1 npx playwright test screens
import { test } from '@playwright/test';
import { openTab, seed, weightSeries } from './helpers';

test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1 to capture screenshots');

test('capture screens with sample data', async ({ page }) => {
  await seed(page, {
    weights: weightSeries(75, 212, 0.18),
    fasts: [
      ...[5, 4, 3, 2, 1].map((d) => ({
        id: `seed-f-${d}`, updatedAt: 1, plan: '16:8', goalHours: 16,
        start: Date.now() - d * 86_400_000 - 16.5 * 3600_000, end: Date.now() - d * 86_400_000,
      })),
      { id: 'seed-f-run', updatedAt: 1, plan: '16:8', goalHours: 16, start: Date.now() - 14.2 * 3600_000 },
    ],
    settings: [
      {
        id: 'profile',
        updatedAt: 1,
        value: {
          heightIn: 70, age: 40, sex: 'male', activity: 'light', startLb: 212, goalLb: 180,
          weeklyLossLb: 1, milestoneStep: 5, onboarded: true, fastPlan: '16:8',
        },
      },
    ],
  });
  for (const tab of ['Today', 'Weight', 'Food', 'Fast', 'Settings'] as const) {
    await openTab(page, tab);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/screens/${tab.toLowerCase()}.png`, fullPage: true });
  }
  await openTab(page, 'Food');
  await page.getByLabel('What did you eat?').fill('2 roti, 1 katori rajma, salad, 1 glass chaas');
  await page.getByRole('button', { name: 'Estimate calories' }).click();
  await page.getByRole('dialog').waitFor();
  await page.screenshot({ path: 'test-results/screens/estimate.png' });
  await page.keyboard.press('Escape');
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const tab of ['Today', 'Weight', 'Fast'] as const) {
    await openTab(page, tab);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/screens/dark-${tab.toLowerCase()}.png` });
  }
});
