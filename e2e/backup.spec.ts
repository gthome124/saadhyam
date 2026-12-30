import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { openTab, seed, weightSeries } from './helpers';

test('export on one device, import on another, same data', async ({ page, browser }, testInfo) => {
  // Headless WebKit has no share sheet; take the download path that desktop browsers use.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await seed(page, { weights: weightSeries(20, 205, 0.2) });
  await expect(page.getByRole('note')).toContainText('Never backed up');
  const trendOnPhone = await page.getByTestId('trend-weight').textContent();

  await openTab(page, 'Settings');
  await expect(page.getByTestId('last-backup')).toHaveText('Never backed up');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^saadhyam-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const file = testInfo.outputPath('backup.json');
  await download.saveAs(file);
  await expect(page.getByTestId('last-backup')).toHaveText('Last backup today');
  await openTab(page, 'Today');
  await expect(page.getByRole('note')).toHaveCount(0);

  // A fresh browser context has empty storage, like the Mac.
  const mac = await browser.newContext();
  const macPage = await mac.newPage();
  await macPage.goto('./');
  await openTab(macPage, 'Settings');
  await macPage.getByLabel('Import backup file').setInputFiles(file);
  await expect(macPage.getByRole('status')).toContainText('Imported: 20 new');
  await openTab(macPage, 'Today');
  await expect(macPage.getByTestId('trend-weight')).toHaveText(trendOnPhone!);

  // Importing the same file again is harmless.
  await openTab(macPage, 'Settings');
  await macPage.getByLabel('Import backup file').setInputFiles(file);
  await expect(macPage.getByRole('status')).toContainText('0 new, 0 updated, 20 already up to date');
  await mac.close();
});

test('rejects a file that is not a backup', async ({ page }, testInfo) => {
  const bad = testInfo.outputPath('bad.json');
  writeFileSync(bad, '{"hello": "world"}');
  await page.goto('./');
  await openTab(page, 'Settings');
  await page.getByLabel('Import backup file').setInputFiles(bad);
  await expect(page.getByRole('alert')).toHaveText('This file is not a Saadhyam backup.');
});
