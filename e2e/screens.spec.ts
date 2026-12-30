// Screenshots for visual review: SCREENSHOTS=1 npx playwright test screens
import { test } from '@playwright/test';
import { openTab, seed, weightSeries } from './helpers';

test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1 to capture screenshots');

test('capture screens with sample data', async ({ page }) => {
  await seed(page, {
    weights: weightSeries(75, 212, 0.18),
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
});
