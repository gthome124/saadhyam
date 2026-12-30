import { test, expect } from '@playwright/test';
import { openTab } from './helpers';

// The service worker would hide these requests from page.route, so block it for this file.
test.use({ serviceWorkers: 'block' });

const GEMINI = 'https://generativelanguage.googleapis.com/**';
const OFF = 'https://world.openfoodfacts.org/**';

test('AI estimate with the user key, and fallback to offline on errors', async ({ page }) => {
  let seenKey = '';
  let seenBody = '';
  let reply: 'ok' | 'quota' = 'ok';
  await page.route(GEMINI, async (route) => {
    seenKey = route.request().headers()['x-goog-api-key'] ?? '';
    seenBody = route.request().postData() ?? '';
    if (reply === 'quota') return route.fulfill({ status: 429, contentType: 'application/json', body: '{}', headers: { 'access-control-allow-origin': '*' } });
    const text = JSON.stringify({ items: [{ name: 'Veg biryani', portion: '1 plate', kcal: 520 }, { name: 'Raita', portion: '1 katori', kcal: 90 }] });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'text', text }] }] }),
    });
  });

  await page.goto('./');
  await openTab(page, 'Settings');
  await page.getByLabel('Gemini API key').fill('test-key-1234');
  await page.getByRole('form', { name: 'Online estimates' }).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('ai-key-status')).toHaveText('Key saved (ending …1234)');

  await openTab(page, 'Food');
  const form = page.getByRole('form', { name: 'Log a meal' });
  await form.getByLabel('What did you eat?').fill('a plate of veg biryani with raita');
  await form.getByRole('button', { name: 'Estimate calories' }).click();
  const sheet = page.getByRole('dialog', { name: 'Confirm calories' });
  await expect(sheet.getByTestId('estimate-total')).toHaveText('590 kcal'); // offline: 500 + 90

  await sheet.getByRole('button', { name: /Look up online/ }).click();
  await expect(sheet.getByTestId('sheet-notice')).toContainText('AI estimate from Google Gemini');
  await expect(sheet.getByTestId('estimate-row')).toHaveCount(2);
  await expect(sheet.getByTestId('estimate-total')).toHaveText('610 kcal');
  expect(seenKey).toBe('test-key-1234');
  expect(seenBody).toContain('a plate of veg biryani with raita');
  expect(seenBody).not.toMatch(/\b\d{3}\.\d lb\b/); // no weight data is sent

  // Quota error: the current rows stay and the user is told why.
  reply = 'quota';
  await sheet.getByRole('button', { name: /Look up online/ }).click();
  await expect(sheet.getByTestId('sheet-notice')).toHaveText('The free quota is used up for now. Try again later.');
  await expect(sheet.getByTestId('estimate-total')).toHaveText('610 kcal');
  await sheet.getByRole('button', { name: 'Use 610 kcal' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(form.getByLabel('Calories', { exact: true })).toHaveValue('610');
});

test('without a key, the online button explains how to add one', async ({ page }) => {
  await page.goto('./');
  await openTab(page, 'Food');
  const form = page.getByRole('form', { name: 'Log a meal' });
  await form.getByLabel('What did you eat?').fill('2 roti');
  await form.getByRole('button', { name: 'Estimate calories' }).click();
  const sheet = page.getByRole('dialog', { name: 'Confirm calories' });
  await sheet.getByRole('button', { name: /Look up online/ }).click();
  await expect(sheet.getByTestId('sheet-notice')).toHaveText('Add a Gemini API key in Settings to use online estimates.');
});

test('barcode lookup through Open Food Facts', async ({ page }) => {
  await page.route(OFF, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ status: 1, product: { product_name: 'Masala Peanuts', brands: 'Haldiram', serving_size: '30 g', serving_quantity: 30, nutriments: { 'energy-kcal_100g': 560 } } }),
    }),
  );
  await page.goto('./');
  await openTab(page, 'Food');
  const form = page.getByRole('form', { name: 'Log a meal' });
  await form.getByRole('button', { name: 'Scan barcode' }).click();
  const scan = page.getByRole('dialog', { name: 'Scan barcode' });
  await scan.getByLabel('Barcode number').fill('8904004400123');
  await scan.getByRole('button', { name: 'Look up' }).click();
  const sheet = page.getByRole('dialog', { name: 'Confirm calories' });
  await expect(sheet.getByTestId('estimate-total')).toHaveText('168 kcal'); // 560 × 30 / 100
  await expect(form.getByLabel('What did you eat?')).toHaveValue('Masala Peanuts (Haldiram)');
  // Two servings.
  await sheet.getByLabel(/^Quantity for/).fill('2');
  await expect(sheet.getByTestId('estimate-total')).toHaveText('336 kcal');
});
