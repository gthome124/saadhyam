// Meal text → itemized calorie estimate, using personal foods first, then the curated tables, then USDA.
import Fuse from 'fuse.js';
import type { Food } from './foods';
import { normalizePhrase, parseItem, splitChunks, splitConnectors, type ParsedItem } from './parser';
import { unitDef, unitLabel, type UnitDef } from './units';

export type Confidence = 'high' | 'medium' | 'low' | 'none';

export interface EstimatedItem {
  text: string;
  qty: number;
  qtyGiven: boolean;
  unit?: UnitDef;
  size?: ParsedItem['size'];
  query: string;
  food?: Food;
  alternatives: Food[];
  kcal: number;
  portion: string; // human label, e.g. "2 pieces", "1 katori", "150 g"
  confidence: Confidence;
  note?: string;
}

export interface FoodIndex {
  match(query: string): { food: Food; score: number }[];
}

const SOURCE_RANK: Record<Food['source'], number> = { personal: 0, indian: 1, common: 1, usda: 3, barcode: 1, ai: 2 };

export function buildIndex(curatedAndPersonal: Food[], usda: Food[] = []): FoodIndex {
  // Exact lookups: personal name/alias first, then curated names, then curated aliases.
  const exact = new Map<string, { food: Food; rank: number }>();
  for (const food of curatedAndPersonal) {
    food.keys.forEach((key, i) => {
      const rank = (food.source === 'personal' ? 0 : 2) + (i === 0 ? 0 : 1);
      const cur = exact.get(key);
      if (!cur || rank < cur.rank) exact.set(key, { food, rank });
    });
  }
  const opts = { includeScore: true, ignoreLocation: true, threshold: 0.4, keys: ['keys'] };
  const curatedFuse = new Fuse(curatedAndPersonal, opts);
  const usdaFuse = new Fuse(usda, { ...opts, threshold: 0.35 });

  const wordsIn = (q: string, f: Food) => {
    const words = q.split(' ');
    return f.keys.some((k) => words.every((w) => k.split(' ').includes(w)));
  };

  return {
    match(query: string) {
      if (!query) return [];
      const hit = exact.get(query);
      const out: { food: Food; score: number }[] = [];
      if (hit) out.push({ food: hit.food, score: 0 });
      const scored = [
        ...curatedFuse.search(query, { limit: 8 }).map((r) => ({ food: r.item, score: r.score ?? 1 })),
        ...usdaFuse.search(query, { limit: 8 }).map((r) => ({ food: r.item, score: (r.score ?? 1) + 0.12 })),
      ].map((r) => ({
        ...r,
        // Fuzzy hits that don't contain every query word are never "high" confidence.
        score: Math.max(0.001, wordsIn(query, r.food) ? r.score - 0.15 : Math.max(r.score, 0.15)) +
          SOURCE_RANK[r.food.source] * 0.01,
      }));
      scored.sort((a, b) => a.score - b.score);
      for (const s of scored) if (!out.some((o) => o.food.id === s.food.id)) out.push(s);
      return out.slice(0, 6);
    },
  };
}

function confidenceOf(score: number | undefined): Confidence {
  if (score === undefined) return 'none';
  if (score <= 0.12) return 'high';
  if (score <= 0.3) return 'medium';
  return 'low';
}

const round = (n: number) => Math.round(n);
const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : String(Math.round(q * 100) / 100));

/** Calories for a quantity of a food in the given unit. */
export function caloriesFor(
  food: Food,
  qty: number,
  unit?: UnitDef,
  size?: ParsedItem['size'],
): { kcal: number; portion: string; note?: string } {
  if (food.source === 'usda') return usdaCalories(food, qty, unit, size);

  const base = unitDef(food.unit ?? 'serving');
  const sized = size && food.sizes?.[size.key];
  const perUnit = sized ? sized : (food.kcalPerUnit ?? 0) * (size && !food.sizes ? size.factor : 1);
  const sizeText = size && size.key !== 'medium' ? `${size.key} ` : '';
  const kcal100 = food.kcal100;

  if (!unit || unit.key === food.unit) {
    return { kcal: round(qty * perUnit), portion: `${fmtQty(qty)} ${sizeText}${unitLabel(food.unit ?? 'serving', qty)}` };
  }
  if (unit.kind === 'mass' && kcal100 !== undefined) {
    const grams = qty * unit.g!;
    return { kcal: round((grams * kcal100) / 100), portion: `${fmtQty(qty)} ${unitLabel(unit.key, qty)}` };
  }
  if (unit.kind === 'volume' && base?.kind === 'volume') {
    return { kcal: round(qty * (unit.ml! / base.ml!) * perUnit), portion: `${fmtQty(qty)} ${sizeText}${unitLabel(unit.key, qty)}` };
  }
  if (unit.kind === 'volume' && kcal100 !== undefined) {
    const grams = qty * unit.ml! * (size?.factor ?? 1);
    return {
      kcal: round((grams * kcal100) / 100),
      portion: `${fmtQty(qty)} ${sizeText}${unitLabel(unit.key, qty)}`,
      note: 'Assumed about 1 g per ml',
    };
  }
  return {
    kcal: round(qty * perUnit),
    portion: `${fmtQty(qty)} ${sizeText}${unitLabel(food.unit ?? 'serving', qty)}`,
    note: `Counted each ${unit.key} as 1 ${food.unit}`,
  };
}

function usdaCalories(food: Food, qty: number, unit?: UnitDef, size?: ParsedItem['size']) {
  const kcal100 = food.kcal100 ?? 0;
  const portions = food.portions ?? [];
  const k = (grams: number) => round((grams * kcal100) / 100);
  if (unit?.kind === 'mass') {
    const grams = qty * unit.g!;
    return { kcal: k(grams), portion: `${fmtQty(qty)} ${unitLabel(unit.key, qty)}` };
  }
  if (unit?.kind === 'volume') {
    const same = portions.find((p) => p.unitKey === unit.key);
    if (same) return { kcal: k(qty * same.grams), portion: `${fmtQty(qty)} × ${same.label}` };
    const vol = portions.find((p) => p.unitKey && unitDef(p.unitKey)?.kind === 'volume');
    if (vol) {
      const gPerMl = vol.grams / unitDef(vol.unitKey!)!.ml!;
      return { kcal: k(qty * unit.ml! * gPerMl), portion: `${fmtQty(qty)} ${unitLabel(unit.key, qty)}` };
    }
    return { kcal: k(qty * unit.ml!), portion: `${fmtQty(qty)} ${unitLabel(unit.key, qty)}`, note: 'Assumed about 1 g per ml' };
  }
  const pick =
    (unit && portions.find((p) => p.unitKey === unit.key)) ||
    (size && portions.find((p) => p.sizeKey === size.key)) ||
    portions.find((p) => p.sizeKey === 'medium') ||
    portions.find((p) => !p.unitKey || unitDef(p.unitKey)?.kind === 'count') ||
    portions.find((p) => p.unitKey && unitDef(p.unitKey)?.kind === 'volume');
  if (pick) return { kcal: k(qty * pick.grams), portion: `${fmtQty(qty)} × ${pick.label}` };
  return { kcal: k(qty * 100), portion: `${fmtQty(qty)} × 100 g`, note: 'No household portion; assumed 100 g' };
}

function itemFrom(p: ParsedItem, matches: { food: Food; score: number }[]): EstimatedItem {
  const best = matches[0];
  const base = {
    text: p.text, qty: p.qty, qtyGiven: p.qtyGiven, unit: p.unit, size: p.size, query: p.food,
    alternatives: matches.map((m) => m.food),
  };
  if (!best) return { ...base, kcal: 0, portion: '', confidence: 'none', note: 'Not found. Enter calories.' };
  const c = caloriesFor(best.food, p.qty, p.unit, p.size);
  return { ...base, food: best.food, kcal: c.kcal, portion: c.portion, confidence: confidenceOf(best.score), note: c.note };
}

/** Re-computes an item after the user picks another food or changes the quantity. */
export function recompute(item: EstimatedItem, food: Food | undefined, qty = item.qty): EstimatedItem {
  if (!food) return { ...item, food: undefined, qty, kcal: 0, portion: '', confidence: 'none' };
  const c = caloriesFor(food, qty, item.unit, item.size);
  return { ...item, food, qty, kcal: c.kcal, portion: c.portion, note: c.note, confidence: 'high' };
}

export function estimateMeal(text: string, index: FoodIndex): EstimatedItem[] {
  const items: EstimatedItem[] = [];
  for (const chunk of splitChunks(text)) {
    // A whole chunk can be a known dish name that contains "and"/"with" or a number, e.g. "dal and rice", "chicken 65".
    const whole = parseItem(chunk);
    const wholeExact = index.match(whole.food).filter((m) => m.score === 0);
    const literal = index.match(normalizePhrase(chunk)).filter((m) => m.score === 0);
    if (literal.length) {
      items.push(itemFrom({ ...whole, qty: 1, qtyGiven: false, unit: undefined, food: normalizePhrase(chunk) }, literal));
      continue;
    }
    if (wholeExact.length) {
      items.push(itemFrom(whole, index.match(whole.food)));
      continue;
    }
    const parts = splitConnectors(chunk);
    for (const part of parts) {
      const p = parseItem(part);
      if (!p.food) continue;
      items.push(itemFrom(p, index.match(p.food)));
    }
  }
  return items;
}

export const totalKcal = (items: { kcal: number }[]) => items.reduce((s, i) => s + (Number(i.kcal) || 0), 0);
