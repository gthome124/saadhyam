import { test, expect } from '@playwright/test';

test('logged weights survive a reload and can be edited and deleted', async ({ page }) => {
  await page.goto('./#/weight');
  const form = page.getByRole('form', { name: 'Log weight' });
  await form.getByLabel('Weight (lb)').fill('201.4');
  await form.getByLabel('Date and time').fill('2026-01-05T07:00');
  await form.getByRole('button', { name: 'Log weight' }).click();

  await form.getByLabel('Weight (lb)').fill('200.2');
  await form.getByLabel('Date and time').fill('2026-01-06T07:00');
  await form.getByRole('button', { name: 'Log weight' }).click();

  const history = page.getByRole('list', { name: 'Weight history' });
  await expect(history.getByRole('listitem')).toHaveCount(2);

  await page.reload();
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await expect(history.getByRole('listitem').first()).toContainText('200.2 lb');

  await page.getByRole('button', { name: 'Edit 200.2 lb on 2026-01-06' }).click();
  const edit = page.getByRole('form', { name: 'Edit weight' });
  await edit.getByLabel('Weight (lb)').fill('199.8');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(history.getByRole('listitem').first()).toContainText('199.8 lb');

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete 201.4 lb on 2026-01-05' }).click();
  await expect(history.getByRole('listitem')).toHaveCount(1);
});
