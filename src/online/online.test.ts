import { describe, it, expect, vi } from 'vitest';
import { useFreshDb } from '../test/fresh-db';
import { collectText, gemini, parseAiItems } from './ai';
import { lookupBarcode } from './off';
import { OnlineError } from './common';
import { exportBackup } from '../domain/backup';
import { setLocal } from '../db/repo';
import { CONNECT_HOSTS } from './hosts';

useFreshDb();

const KEY = 'AIzaTEST-secret-key';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const kind = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return (e as OnlineError).kind;
  }
};

describe('Gemini provider', () => {
  const items = { items: [{ name: 'Veg biryani', portion: '1 plate', kcal: 520 }, { name: 'Raita', portion: '1 katori', kcal: 90 }] };

  it('sends only the meal text, with the key in a header, and parses items', async () => {
    const fetchImpl = vi.fn(async () => json({ id: 'x', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(items) }] }] }));
    const out = await gemini.estimate('a plate of veg biryani with raita', KEY, { fetchImpl });
    expect(out).toEqual(items.items);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(KEY);
    expect(Object.keys(init.headers as object).sort()).toEqual(['content-type', 'x-goog-api-key']);
    expect(url).not.toContain(KEY);
    const body = JSON.parse(init.body as string);
    expect(body.input).toContain('a plate of veg biryani with raita');
    expect(JSON.stringify(body)).not.toContain(KEY);
  });

  it('also reads the generateContent response shape and fenced JSON', async () => {
    const fetchImpl = vi.fn(async () => json({ candidates: [{ content: { parts: [{ text: '```json\n' + JSON.stringify(items) + '\n```' }] } }] }));
    expect(await gemini.estimate('x', KEY, { fetchImpl })).toHaveLength(2);
  });

  it('rejects malformed JSON and unusable items', async () => {
    const bad = vi.fn(async () => json({ steps: [{ content: [{ type: 'text', text: 'sorry, no idea' }] }] }));
    expect(await kind(gemini.estimate('x', KEY, { fetchImpl: bad }))).toBe('bad-response');
    expect(() => parseAiItems('{"items":[{"name":"x","kcal":-5}]}')).toThrow();
    expect(parseAiItems('{"items":[{"name":"ok","kcal":"120"},{"name":"","kcal":1}]}')).toEqual([{ name: 'ok', portion: '1 serving', kcal: 120 }]);
  });

  it('maps HTTP errors', async () => {
    expect(await kind(gemini.estimate('x', KEY, { fetchImpl: async () => json({ error: { message: 'API key not valid' } }, 400) }))).toBe('bad-key');
    expect(await kind(gemini.estimate('x', KEY, { fetchImpl: async () => json({}, 429) }))).toBe('rate-limit');
    expect(await kind(gemini.estimate('x', KEY, { fetchImpl: async () => json({}, 500) }))).toBe('bad-response');
    expect(await kind(gemini.estimate('x', '', { fetchImpl: async () => json({}) }))).toBe('no-key');
  });

  it('times out', async () => {
    const hang: typeof fetch = (_u, init) =>
      new Promise((_r, reject) => init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    expect(await kind(gemini.estimate('x', KEY, { fetchImpl: hang, timeoutMs: 20 }))).toBe('timeout');
  });

  it('reports offline when the network fails', async () => {
    expect(await kind(gemini.estimate('x', KEY, { fetchImpl: async () => { throw new TypeError('Failed to fetch'); } }))).toBe('offline');
  });

  it('collects text from nested envelopes but skips thoughts', () => {
    expect(collectText({ a: [{ text: 'one' }, { thought: { text: 'hidden' } }], output_text: 'two' })).toEqual(['one', 'two']);
  });
});

describe('Open Food Facts', () => {
  it('reads per-serving calories', async () => {
    const fetchImpl = vi.fn(async () =>
      json({ status: 1, product: { product_name: 'Peanut Satay Noodles', brands: 'Thai Kitchen', serving_size: '52 g', serving_quantity: 52, nutriments: { 'energy-kcal_100g': 385, 'energy-kcal_serving': 200 } } }),
    );
    const p = await lookupBarcode('0737628064502', fetchImpl);
    expect(p).toMatchObject({ name: 'Peanut Satay Noodles (Thai Kitchen)', kcalPerServing: 200, kcal100: 385, servingGrams: 52 });
    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toMatch(/^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/0737628064502\.json/);
  });

  it('computes per-serving calories from per-100 g values', async () => {
    const p = await lookupBarcode('12345678', async () => json({ status: 1, product: { product_name: 'Biscuits', serving_quantity: 25, nutriments: { 'energy-kcal_100g': 480 } } }));
    expect(p.kcalPerServing).toBe(120);
  });

  it('handles unknown products and bad input', async () => {
    expect(await kind(lookupBarcode('12345678', async () => json({ status: 0 }, 404)))).toBe('not-found');
    expect(await kind(lookupBarcode('abc', async () => json({})))).toBe('not-found');
    expect(await kind(lookupBarcode('12345678', async () => json({ status: 1, product: { product_name: 'Water', nutriments: {} } })))).toBe('not-found');
  });
});

describe('key handling and CSP', () => {
  it('never puts the API key in a backup', async () => {
    await setLocal('aiKey', KEY);
    expect(JSON.stringify(await exportBackup())).not.toContain(KEY);
  });

  it('allows exactly the online hosts in connect-src', () => {
    expect(CONNECT_HOSTS).toEqual(['https://world.openfoodfacts.org', gemini.host]);
  });
});
