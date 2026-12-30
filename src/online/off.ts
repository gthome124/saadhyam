// Open Food Facts barcode lookup. Free, no key. https://openfoodfacts.github.io/openfoodfacts-server/api/
import { fetchWithTimeout, OnlineError, ONLINE_MESSAGES, type FetchLike } from './common';
import { CONNECT_HOSTS } from './hosts';

export const OFF_HOST = CONNECT_HOSTS[0];

export interface Product {
  barcode: string;
  name: string;
  kcalPerServing?: number;
  servingLabel?: string;
  servingGrams?: number;
  kcal100?: number;
}

export function validBarcode(code: string): boolean {
  return /^\d{8,14}$/.test(code);
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);

export async function lookupBarcode(code: string, fetchImpl: FetchLike = fetch, timeoutMs = 10_000): Promise<Product> {
  const barcode = code.replace(/\s+/g, '');
  if (!validBarcode(barcode)) throw new OnlineError('not-found', 'That does not look like a barcode (8–14 digits).');
  const url = `${OFF_HOST}/api/v2/product/${barcode}.json?fields=product_name,brands,nutriments,serving_size,serving_quantity`;
  const res = await fetchWithTimeout(fetchImpl, url, { headers: { Accept: 'application/json' } }, timeoutMs);
  if (res.status === 404) throw new OnlineError('not-found', 'This product is not in Open Food Facts yet.');
  if (!res.ok) throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
  let data: { status?: number; product?: Record<string, unknown> };
  try {
    data = await res.json();
  } catch {
    throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
  }
  const p = data.product;
  if (!p || data.status === 0) throw new OnlineError('not-found', 'This product is not in Open Food Facts yet.');
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const kcal100 = num(n['energy-kcal_100g']) ?? (num(n['energy_100g']) !== undefined ? num(n['energy_100g'])! / 4.184 : undefined);
  const servingGrams = num(p.serving_quantity);
  const kcalPerServing = num(n['energy-kcal_serving']) ?? (kcal100 !== undefined && servingGrams ? (kcal100 * servingGrams) / 100 : undefined);
  if (kcal100 === undefined && kcalPerServing === undefined) {
    throw new OnlineError('not-found', 'Found the product, but it has no calorie information.');
  }
  const brand = typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : '';
  const name = String(p.product_name || 'Packaged food').slice(0, 80);
  return {
    barcode,
    name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name,
    kcalPerServing: kcalPerServing !== undefined ? Math.round(kcalPerServing) : undefined,
    servingLabel: typeof p.serving_size === 'string' ? p.serving_size.slice(0, 40) : undefined,
    servingGrams,
    kcal100: kcal100 !== undefined ? Math.round(kcal100) : undefined,
  };
}
