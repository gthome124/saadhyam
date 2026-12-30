// Glue between the estimator and the database: builds the index with the user's personal foods
// and saves corrections.
import { CURATED, loadUsda, personalToFoods } from './foods';
import { buildIndex, estimateMeal, type EstimatedItem, type FoodIndex } from './estimate';
import { listPersonalFoods, savePersonalFood } from '../db/repo';
import type { MealItem } from '../db/types';
import type { AiItem } from '../online/ai';
import type { Product } from '../online/off';
import { normalizePhrase } from './parser';
import type { Food } from './foods';

export async function currentIndex(): Promise<FoodIndex> {
  const [personal, usda] = await Promise.all([listPersonalFoods(), loadUsda()]);
  return buildIndex([...personalToFoods(personal), ...CURATED], usda);
}

export async function estimate(text: string): Promise<EstimatedItem[]> {
  return estimateMeal(text, await currentIndex());
}

/** A row in the confirm sheet. `edited` marks rows whose calories the user typed. */
export interface SheetRow extends EstimatedItem {
  key: string;
  edited: boolean;
  originalFoodId?: string;
}

export function toRows(items: EstimatedItem[]): SheetRow[] {
  return items.map((i, n) => ({ ...i, key: `${Date.now()}-${n}`, edited: false, originalFoodId: i.food?.id }));
}

export function toMealItems(rows: SheetRow[]): MealItem[] {
  return rows.map((r) => ({
    text: r.text,
    foodId: r.food?.id,
    name: r.food?.name ?? r.query,
    qty: r.qty,
    unit: r.portion,
    kcal: Math.round(Number(r.kcal) || 0),
    source: r.edited || !r.food ? 'manual' : r.food.source,
  }));
}

/** Saves rows the user corrected (typed calories, or picked a different food) as personal foods. */
export async function rememberCorrections(rows: SheetRow[]): Promise<number> {
  let saved = 0;
  for (const r of rows) {
    const changedFood = r.food && r.food.id !== r.originalFoodId;
    if (!(r.edited || changedFood) || !r.query || r.qty <= 0) continue;
    const unit = r.unit?.key ?? r.food?.unit ?? 'serving';
    await savePersonalFood({ name: r.query, unit, kcalPerUnit: Math.round((Number(r.kcal) / r.qty) * 10) / 10 });
    saved++;
  }
  return saved;
}

// ---------- Online results as sheet rows ----------


export function aiRows(items: AiItem[]): SheetRow[] {
  return items.map((it, n) => {
    const food: Food = {
      id: `ai:${n}:${normalizePhrase(it.name)}`,
      name: it.name,
      aliases: [],
      source: 'ai',
      unit: 'serving',
      kcalPerUnit: it.kcal,
      keys: [normalizePhrase(it.name)],
    };
    return {
      key: `ai-${Date.now()}-${n}`,
      text: `${it.name} (${it.portion})`,
      qty: 1,
      qtyGiven: false,
      query: normalizePhrase(it.name),
      food,
      alternatives: [food],
      kcal: it.kcal,
      portion: it.portion,
      confidence: 'medium',
      note: 'AI estimate',
      edited: false,
      originalFoodId: food.id,
    };
  });
}

export function productRow(p: Product): SheetRow {
  const perServing = p.kcalPerServing ?? p.kcal100 ?? 0;
  const food: Food = {
    id: `barcode:${p.barcode}`,
    name: p.name,
    aliases: [],
    source: 'barcode',
    unit: 'serving',
    kcalPerUnit: perServing,
    gramsPerUnit: p.kcalPerServing !== undefined ? p.servingGrams : 100,
    kcal100: p.kcal100,
    keys: [normalizePhrase(p.name)],
  };
  return {
    key: `bc-${p.barcode}-${Date.now()}`,
    text: p.name,
    qty: 1,
    qtyGiven: false,
    query: normalizePhrase(p.name),
    food,
    alternatives: [food],
    kcal: Math.round(perServing),
    portion: p.kcalPerServing !== undefined ? `1 serving${p.servingLabel ? ` (${p.servingLabel})` : ''}` : '1 serving (100 g)',
    confidence: 'high',
    note: 'From Open Food Facts',
    edited: false,
    originalFoodId: food.id,
  };
}
