// Turns free text like "2 roti, 1 katori dal and a glass of chaas" into item phrases with quantities and units.
import { SIZE_WORDS, unitFromWord, type UnitDef } from './units';

export interface ParsedItem {
  text: string; // the original words for this item
  qty: number;
  qtyGiven: boolean; // false when we assumed 1
  unit?: UnitDef;
  size?: { key: string; factor: number };
  food: string; // remaining food words, normalized
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, half: 0.5, quarter: 0.25, couple: 2, pair: 2, few: 3, several: 3,
  some: 1, dozen: 12, ek: 1, do: 2, teen: 3, char: 4, aadha: 0.5, adha: 0.5,
};

const FRACTIONS: Record<string, string> = { '½': ' 1/2', '¼': ' 1/4', '¾': ' 3/4', '⅓': ' 1/3', '⅔': ' 2/3' };

const FILLER = new Set(['of', 'the', 'some', 'my', 'with', 'and', 'x', 'ate', 'had', 'about', 'around', 'approx', 'approximately', 'like']);

/** Light singularization for matching: rotis → roti, tomatoes → tomato, berries → berry. */
export function singular(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('oes')) return word.slice(0, -2);
  if (/(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !/(ss|us|aas)$/.test(word)) return word.slice(0, -1);
  return word;
}

export function normalizePhrase(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9%\s-]/g, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(singular)
    .join(' ');
}

function parseNumber(tok: string): number | undefined {
  if (/^\d+(\.\d+)?$/.test(tok)) return Number(tok);
  const frac = tok.match(/^(\d+)\/(\d+)$/);
  if (frac && Number(frac[2]) !== 0) return Number(frac[1]) / Number(frac[2]);
  return undefined;
}

export function replaceFractions(s: string): string {
  let t = s;
  for (const [k, v] of Object.entries(FRACTIONS)) t = t.split(k).join(v);
  return t;
}

/** Splits text into chunks on commas, semicolons, new lines and "+". */
export function splitChunks(text: string): string[] {
  return replaceFractions(text)
    .split(/\s*(?:,|;|\n|\+|&|\.\s)\s*/)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter(Boolean);
}

/** Splits a chunk further on "and", "with", "plus". */
export function splitConnectors(chunk: string): string[] {
  return chunk
    .split(/\s+(?:and|with|plus|along with|aur|on|over|topped with)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Reads quantity, unit and size from one phrase. */
export function parseItem(phrase: string): ParsedItem {
  const text = replaceFractions(phrase).trim();
  // Separate numbers glued to units or "x": "200g", "2x", "x2".
  let tokens = text
    .toLowerCase()
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/\b(x)(\d)/g, '$1 $2')
    .replace(/[()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let qty: number | undefined;
  let unit: UnitDef | undefined;
  let size: ParsedItem['size'];

  const takeQty = (i: number): number => {
    // "1 1/2", "1.5", "one and a half", "a couple of", "half a"
    const n = parseNumber(tokens[i]);
    if (n !== undefined) {
      const nextTok = tokens[i + 1];
      if (nextTok && /^\d+\/\d+$/.test(nextTok) && !tokens[i].includes('/')) {
        tokens.splice(i, 2);
        return n + parseNumber(nextTok)!;
      }
      tokens.splice(i, 1);
      return n;
    }
    const w = NUMBER_WORDS[tokens[i]];
    if (w !== undefined) {
      if (tokens[i] !== 'half' && tokens[i + 1] === 'and' && tokens[i + 2] === 'a' && tokens[i + 3] === 'half') {
        tokens.splice(i, 4);
        return w + 0.5;
      }
      if ((tokens[i] === 'a' || tokens[i] === 'an') && NUMBER_WORDS[tokens[i + 1]] !== undefined && tokens[i + 1] !== 'a') {
        tokens.splice(i, 1);
        return takeQty(i);
      }
      if (tokens[i] === 'half' && (tokens[i + 1] === 'a' || tokens[i + 1] === 'an')) tokens.splice(i + 1, 1);
      tokens.splice(i, 1);
      return w;
    }
    return NaN;
  };

  // Leading quantity.
  if (tokens.length > 1 || parseNumber(tokens[0] ?? '') === undefined) {
    const q = tokens.length ? takeQty(0) : NaN;
    if (!Number.isNaN(q)) qty = q;
  }
  if (tokens[0] === 'x') tokens.shift();

  // Size and unit, in either order: "2 large eggs", "1 small katori dal", "1 katori small".
  for (let pass = 0; pass < 2; pass++) {
    const s = SIZE_WORDS[tokens[0]];
    if (s && tokens.length > 1) {
      size = s;
      tokens.shift();
    }
    const u = tokens.length > 1 ? unitFromWord(tokens[0]) : undefined;
    if (u && !unit) {
      unit = u;
      tokens.shift();
    }
  }
  while (tokens[0] && FILLER.has(tokens[0]) && tokens.length > 1) tokens.shift();

  // Trailing quantity: "roti x 2", "dal 1 katori", "chicken 200 g", "eggs (2)".
  if (qty === undefined && tokens.length > 1) {
    const last = tokens.length - 1;
    const u = unitFromWord(tokens[last]);
    const beforeUnit = u ? parseNumber(tokens[last - 1]) : undefined;
    if (u && beforeUnit !== undefined) {
      unit = u;
      qty = beforeUnit;
      tokens = tokens.slice(0, last - 1);
    } else {
      const n = parseNumber(tokens[last]);
      if (n !== undefined) {
        qty = n;
        tokens = tokens.slice(0, last);
      }
    }
    if (tokens[tokens.length - 1] === 'x') tokens.pop();
  }
  // Size words that appear before the food: "a large banana".
  if (!size && tokens.length > 1 && SIZE_WORDS[tokens[0]]) size = SIZE_WORDS[tokens.shift()!];

  const food = normalizePhrase(tokens.filter((t, i) => !(FILLER.has(t) && i === 0)).join(' '));
  return { text, qty: qty ?? 1, qtyGiven: qty !== undefined, unit, size, food };
}
