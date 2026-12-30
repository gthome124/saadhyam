// Optional AI meal estimates using the user's own API key. Only the meal text is sent.
import { fetchWithTimeout, OnlineError, ONLINE_MESSAGES, type FetchLike } from './common';
import { CONNECT_HOSTS } from './hosts';

export interface AiItem {
  name: string;
  portion: string;
  kcal: number;
}

export interface AiProvider {
  id: string;
  label: string;
  host: string; // must be listed in the CSP connect-src
  estimate(text: string, key: string, opts?: { model?: string; fetchImpl?: FetchLike; timeoutMs?: number }): Promise<AiItem[]>;
}

export const PROMPT = (meal: string) =>
  [
    'You estimate calories for a food diary. The user is in India and often eats Indian home cooking.',
    'Split the meal into items. For each item give a short name, the portion you assumed (use Indian measures',
    'like roti, katori, piece or plate when natural), and the total calories for that portion.',
    'Answer with JSON only, shaped like {"items":[{"name":"Roti","portion":"2 pieces","kcal":200}]}.',
    `Meal: ${meal}`,
  ].join('\n');

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          portion: { type: 'string' },
          kcal: { type: 'number' },
        },
        required: ['name', 'portion', 'kcal'],
      },
    },
  },
  required: ['items'],
};

/** Collects every text field in a response, whatever the exact envelope. */
export function collectText(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((n) => collectText(n, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if ((k === 'text' || k === 'output_text') && typeof v === 'string') out.push(v);
      else if (k !== 'thought' && k !== 'thoughts') collectText(v, out);
    }
  }
  return out;
}

/** Validates and cleans the model's JSON. Throws on anything unusable. */
export function parseAiItems(text: string): AiItem[] {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  let data: unknown;
  try {
    data = JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
    try {
      data = JSON.parse(m[0]);
    } catch {
      throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
    }
  }
  const items = (data as { items?: unknown })?.items;
  if (!Array.isArray(items) || items.length === 0) throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
  const out: AiItem[] = [];
  for (const it of items.slice(0, 20)) {
    const o = it as Record<string, unknown>;
    const kcal = typeof o.kcal === 'number' ? o.kcal : Number(o.kcal);
    if (typeof o.name !== 'string' || !o.name.trim() || !Number.isFinite(kcal) || kcal < 0 || kcal > 5000) continue;
    out.push({
      name: o.name.trim().slice(0, 80),
      portion: typeof o.portion === 'string' ? o.portion.trim().slice(0, 60) : '1 serving',
      kcal: Math.round(kcal),
    });
  }
  if (!out.length) throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
  return out;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const gemini: AiProvider = {
  id: 'gemini',
  label: 'Google Gemini',
  host: CONNECT_HOSTS[1],
  async estimate(text, key, opts = {}) {
    if (!key) throw new OnlineError('no-key', ONLINE_MESSAGES['no-key']);
    const model = (opts.model || DEFAULT_GEMINI_MODEL).replace(/[^a-z0-9.\-]/gi, '');
    const res = await fetchWithTimeout(
      opts.fetchImpl ?? fetch,
      `${this.host}/v1beta/interactions`,
      {
        method: 'POST',
        // Only content-type and x-goog-api-key: those are the headers the API allows from browsers.
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          model,
          input: PROMPT(text.slice(0, 500)),
          response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
        }),
      },
      opts.timeoutMs ?? 20_000,
    );
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      // 400 is also used for malformed requests; the body tells us which.
      const body = await res.text().catch(() => '');
      if (res.status !== 400 || /api key|API_KEY|permission/i.test(body)) throw new OnlineError('bad-key', ONLINE_MESSAGES['bad-key']);
      throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
    }
    if (res.status === 429) throw new OnlineError('rate-limit', ONLINE_MESSAGES['rate-limit']);
    if (!res.ok) throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
    }
    const texts = collectText(data);
    for (let i = texts.length - 1; i >= 0; i--) {
      try {
        return parseAiItems(texts[i]);
      } catch {
        /* try the previous text block */
      }
    }
    throw new OnlineError('bad-response', ONLINE_MESSAGES['bad-response']);
  },
};

export const PROVIDERS: Record<string, AiProvider> = { gemini };
