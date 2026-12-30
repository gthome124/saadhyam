import { test, expect } from '@playwright/test';
import { openTab } from './helpers';

test('estimate calories from meal text, correct them, and reuse the correction', async ({ page }) => {
  await page.goto('./');
  await openTab(page, 'Food');
  const form = page.getByRole('form', { name: 'Log a meal' });
  await form.getByLabel('What did you eat?').fill('2 roti, 1 katori rajma, salad');
  await form.getByRole('button', { name: 'Estimate calories' }).click();

  const sheet = page.getByRole('dialog', { name: 'Confirm calories' });
  await expect(sheet.getByTestId('estimate-row')).toHaveCount(3);
  await expect(sheet.getByLabel('Food for "2 roti"')).toHaveValue(/indian:.*roti/);
  await expect(sheet.getByTestId('estimate-total')).toHaveText('460 kcal');

  // My rotis are smaller: 80 kcal each.
  await sheet.getByLabel('Calories for "2 roti"').fill('160');
  await expect(sheet.getByTestId('estimate-total')).toHaveText('420 kcal');
  await sheet.getByRole('button', { name: 'Use 420 kcal' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(form.getByLabel('Calories', { exact: true })).toHaveValue('420');

  page.once('dialog', (d) => d.accept('Roti rajma lunch'));
  await form.getByRole('button', { name: 'Save as combo' }).click();
  await expect(form.getByRole('status')).toHaveText('Saved combo "Roti rajma lunch".');
  await form.getByRole('button', { name: 'Log meal' }).click();
  await expect(page.getByTestId('day-total')).toContainText('420 kcal');

  // The correction is remembered.
  await form.getByLabel('What did you eat?').fill('3 roti');
  await form.getByRole('button', { name: 'Estimate calories' }).click();
  await expect(sheet.getByLabel('Food for "3 roti"')).toHaveValue(/^personal:/);
  await expect(sheet.getByTestId('estimate-total')).toHaveText('240 kcal');
  await sheet.getByRole('button', { name: 'Cancel' }).click();

  // The combo logs in one tap.
  await form.getByRole('button', { name: /Roti rajma lunch/ }).click();
  await expect(form.getByLabel('Calories', { exact: true })).toHaveValue('420');
  await form.getByRole('button', { name: 'Log meal' }).click();
  await expect(page.getByTestId('day-total')).toContainText('840 kcal');
});

test('unknown food asks for calories', async ({ page }) => {
  await page.goto('./');
  await openTab(page, 'Food');
  const form = page.getByRole('form', { name: 'Log a meal' });
  await form.getByLabel('What did you eat?').fill('zzqx blorp');
  await form.getByRole('button', { name: 'Estimate calories' }).click();
  const sheet = page.getByRole('dialog', { name: 'Confirm calories' });
  await expect(sheet).toContainText('not found');
  await sheet.getByLabel('Calories for "zzqx blorp"').fill('300');
  await sheet.getByRole('button', { name: 'Use 300 kcal' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(form.getByLabel('Calories', { exact: true })).toHaveValue('300');
});
