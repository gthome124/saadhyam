// Glue between the estimator and the database: builds the index with the user's personal foods
// and saves corrections.
import { CURATED, loadUsda, personalToFoods } from './foods';
import { buildIndex, estimateMeal, type EstimatedItem, type FoodIndex } from './estimate';
import { listPersonalFoods, savePersonalFood } from '../db/repo';
import type { MealItem } from '../db/types';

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
