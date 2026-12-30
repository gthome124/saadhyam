import { test, expect } from '@playwright/test';
import { openTab } from './helpers';

test('first launch to backup: onboarding, weight, meal, fast, export and import, all offline', async ({ page, context, browser }, testInfo) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await page.goto('./');
  // Install the service worker, then go offline for the rest of the flow.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    }
  });
  await context.setOffline(true);
  await page.reload();

  // Onboarding
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome' })).toBeVisible();
  const profile = page.getByRole('form', { name: 'Profile and goals' });
  await profile.getByLabel('Height (ft)').fill('5');
  await profile.getByLabel('Height (in)').fill('10');
  await profile.getByLabel('Age').fill('40');
  await profile.getByLabel('Sex (for the calorie formula)').selectOption('male');
  await profile.getByLabel('Activity level').selectOption('light');
  await profile.getByLabel('Start weight (lb)').fill('200');
  await profile.getByLabel('Goal weight (lb)').fill('180');
  await profile.getByRole('button', { name: 'Save and start' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

  // Weight
  const wf = page.getByRole('form', { name: 'Log weight' });
  await wf.getByLabel('Weight (lb)').fill('200');
  await wf.getByRole('button', { name: 'Log weight' }).click();
  await expect(page.getByTestId('trend-weight')).toHaveText('200.0 lb');
  await expect(page.getByText('Logged 200.0 lb today')).toBeVisible();
  await expect(page.getByTestId('celebration')).toContainText('First step');
  await expect(page.getByTestId('calorie-summary')).toHaveText('2,007 kcal target · 2,007 left');

  // Fast: start one that began 16.5 hours ago.
  await openTab(page, 'Fast');
  await page.getByLabel('I started earlier').check();
  const pad = (n: number) => String(n).padStart(2, '0');
  const d = new Date(Date.now() - 16.5 * 3600_000);
  await page.getByLabel('Started at').fill(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
  await page.getByRole('button', { name: 'Start 16 h fast' }).click();
  await expect(page.getByTestId('fast-stage')).toHaveText('Ketosis');

  // Meal with an offline estimate ends the fast.
  await openTab(page, 'Food');
  const mf = page.getByRole('form', { name: 'Log a meal' });
  await mf.getByLabel('What did you eat?').fill('2 roti, 1 katori dal, salad');
  await mf.getByRole('button', { name: 'Estimate calories' }).click();
  const sheet = page.getByRole('dialog', { name: 'Confirm calories' });
  await expect(sheet.getByTestId('estimate-total')).toHaveText('400 kcal');
  await sheet.getByRole('button', { name: 'Use 400 kcal' }).click();
  await expect(mf.getByLabel('End fast at this time?')).toBeChecked();
  await mf.getByRole('button', { name: 'Log meal' }).click();
  await expect(page.getByTestId('day-total')).toContainText('400 kcal');
  await expect(page.getByTestId('calorie-summary')).toHaveText('2,007 kcal target · 1,607 left');

  await openTab(page, 'Fast');
  await expect(page.getByTestId('fast-streak')).toHaveText('1');

  // Backup
  await openTab(page, 'Settings');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const file = testInfo.outputPath('full-backup.json');
  await (await dl).saveAs(file);

  // Import on "the Mac".
  const mac = await browser.newContext();
  const macPage = await mac.newPage();
  await macPage.goto('./');
  await openTab(macPage, 'Settings');
  await macPage.getByLabel('Import backup file').setInputFiles(file);
  await expect(macPage.getByRole('status').filter({ hasText: 'Imported' })).toContainText('new');
  await openTab(macPage, 'Today');
  await expect(macPage.getByTestId('trend-weight')).toHaveText('200.0 lb');
  await openTab(macPage, 'Food');
  await expect(macPage.getByRole('list', { name: 'Meals' })).toContainText('2 roti, 1 katori dal, salad');
  await openTab(macPage, 'Fast');
  await expect(macPage.getByRole('list', { name: 'Fasting history' }).getByRole('listitem')).toHaveCount(1);
  await mac.close();
});
