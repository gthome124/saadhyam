import type { Page } from '@playwright/test';

/** Writes records straight into the app's IndexedDB, then reloads. */
export async function seed(page: Page, tables: Record<string, unknown[]>) {
  await page.goto('./');
  // Wait until the app has created its database and tables.
  await page.waitForFunction(async () => {
    if (!(await indexedDB.databases()).some((d) => d.name === 'weight-app')) return false;
    const req = indexedDB.open('weight-app');
    const db: IDBDatabase = await new Promise((res, rej) => {
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    const ready = db.objectStoreNames.contains('weights') && db.objectStoreNames.contains('local');
    db.close();
    return ready;
  });
  await page.evaluate(async (tables) => {
    const req = indexedDB.open('weight-app');
    const db: IDBDatabase = await new Promise((res, rej) => {
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    const names = Object.keys(tables);
    const tx = db.transaction(names, 'readwrite');
    for (const n of names) for (const r of tables[n]) tx.objectStore(n).put(r);
    await new Promise((res, rej) => {
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, tables);
  await page.reload();
}

/** Switches tabs the way a user does. */
export async function openTab(page: Page, name: 'Today' | 'Weight' | 'Food' | 'Fast' | 'Settings') {
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name }).click();
  await page.getByRole('heading', { level: 1, name }).waitFor();
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Daily weights ending today: a steady loss of `perDay` lb plus repeatable noise. */
export function weightSeries(days: number, startLb: number, perDay: number) {
  const noise = [0.8, -0.6, 1.1, -0.9, 0.3, -0.2, 0.7, -1.0, 0.4, -0.3];
  const now = new Date();
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i), 7, 0);
    return {
      id: `seed-w-${i}`,
      updatedAt: 1,
      ts: d.getTime(),
      day: dayOf(d),
      lb: Math.round((startLb - i * perDay + noise[i % noise.length]) * 10) / 10,
    };
  });
}
