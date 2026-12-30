import { db } from './db';
import type { Combo, Fast, Meal, MealItem, MealType, PersonalFood, Profile, Synced, WeightEntry } from './types';
import { dayKey } from '../lib/date';
import type { Table } from 'dexie';

export function newId(): string {
  return crypto.randomUUID();
}

const alive = <T extends Synced>(r: T) => !r.deleted;

async function save<T extends Synced>(table: Table<T, string>, rec: T): Promise<T> {
  const next = { ...rec, updatedAt: Math.max(Date.now(), (rec.updatedAt ?? 0) + 1) };
  await table.put(next);
  return next;
}

async function softDelete<T extends Synced>(table: Table<T, string>, id: string): Promise<void> {
  const rec = await table.get(id);
  if (!rec) return;
  await table.put({ ...rec, deleted: 1, updatedAt: Math.max(Date.now(), rec.updatedAt + 1) });
}

// ---------- Weights ----------

export async function addWeight(lb: number, ts = Date.now(), note?: string): Promise<WeightEntry> {
  if (!Number.isFinite(lb) || lb <= 0 || lb > 1500) throw new Error('Enter a weight between 1 and 1500 lb');
  return save(db.weights, { id: newId(), updatedAt: 0, ts, day: dayKey(ts), lb: round1(lb), note });
}

export async function updateWeight(id: string, patch: Partial<Pick<WeightEntry, 'lb' | 'ts' | 'note'>>) {
  const rec = await db.weights.get(id);
  if (!rec) throw new Error('Entry not found');
  const ts = patch.ts ?? rec.ts;
  return save(db.weights, { ...rec, ...patch, lb: round1(patch.lb ?? rec.lb), ts, day: dayKey(ts) });
}

export const deleteWeight = (id: string) => softDelete(db.weights, id);

export async function listWeights(): Promise<WeightEntry[]> {
  const all = await db.weights.orderBy('ts').toArray();
  return all.filter(alive);
}

// ---------- Meals ----------

export interface MealInput {
  ts: number;
  description: string;
  mealType?: MealType;
  kcal: number;
  items?: MealItem[];
}

export async function addMeal(m: MealInput): Promise<Meal> {
  return save(db.meals, { id: newId(), updatedAt: 0, ...m, kcal: Math.round(m.kcal), day: dayKey(m.ts) });
}

export async function updateMeal(id: string, patch: Partial<MealInput>) {
  const rec = await db.meals.get(id);
  if (!rec) throw new Error('Meal not found');
  const ts = patch.ts ?? rec.ts;
  return save(db.meals, { ...rec, ...patch, ts, day: dayKey(ts), kcal: Math.round(patch.kcal ?? rec.kcal) });
}

export const deleteMeal = (id: string) => softDelete(db.meals, id);

export async function listMeals(): Promise<Meal[]> {
  return (await db.meals.orderBy('ts').toArray()).filter(alive);
}

export async function mealsForDay(day: string): Promise<Meal[]> {
  return (await db.meals.where('day').equals(day).sortBy('ts')).filter(alive);
}

// ---------- Fasts ----------

export async function activeFast(): Promise<Fast | undefined> {
  const all = (await db.fasts.toArray()).filter((f) => alive(f) && f.end === undefined);
  return all.sort((a, b) => b.start - a.start)[0];
}

export async function startFast(start: number, goalHours: number, plan: string): Promise<Fast> {
  const running = await activeFast();
  if (running) throw new Error('A fast is already running');
  return save(db.fasts, { id: newId(), updatedAt: 0, start, goalHours, plan });
}

export async function endFast(id: string, end = Date.now()): Promise<Fast> {
  const rec = await db.fasts.get(id);
  if (!rec) throw new Error('Fast not found');
  if (end < rec.start) throw new Error('A fast cannot end before it starts');
  return save(db.fasts, { ...rec, end });
}

export async function updateFast(id: string, patch: Partial<Pick<Fast, 'start' | 'end' | 'goalHours' | 'plan'>>) {
  const rec = await db.fasts.get(id);
  if (!rec) throw new Error('Fast not found');
  const next = { ...rec, ...patch };
  if (next.end !== undefined && next.end < next.start) throw new Error('A fast cannot end before it starts');
  return save(db.fasts, next);
}

export const deleteFast = (id: string) => softDelete(db.fasts, id);

export async function listFasts(): Promise<Fast[]> {
  return (await db.fasts.orderBy('start').toArray()).filter(alive);
}

// ---------- Settings / profile ----------

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const rec = await db.settings.get(key);
  return rec && !rec.deleted ? (rec.value as T) : fallback;
}

export async function setSetting(key: string, value: unknown) {
  const rec = await db.settings.get(key);
  return save(db.settings, { id: key, updatedAt: rec?.updatedAt ?? 0, value });
}

export const getProfile = () => getSetting<Profile>('profile', {});

export async function updateProfile(patch: Partial<Profile>) {
  const cur = await getProfile();
  return setSetting('profile', { ...cur, ...patch });
}

// ---------- Device-only values ----------

export async function getLocal<T>(key: string, fallback: T): Promise<T> {
  const rec = await db.local.get(key);
  return rec ? (rec.value as T) : fallback;
}

export async function setLocal(key: string, value: unknown) {
  await db.local.put({ id: key, value });
}

// ---------- Personal foods and combos ----------

export async function listPersonalFoods(): Promise<PersonalFood[]> {
  return (await db.personalFoods.toArray()).filter(alive);
}

/** Saves a correction. A food with the same name (case-insensitive) is replaced. */
export async function savePersonalFood(f: Omit<PersonalFood, 'id' | 'updatedAt'>): Promise<PersonalFood> {
  const existing = (await listPersonalFoods()).find((p) => p.name.toLowerCase() === f.name.toLowerCase());
  return save(db.personalFoods, { ...(existing ?? { id: newId(), updatedAt: 0 }), ...f });
}

export const deletePersonalFood = (id: string) => softDelete(db.personalFoods, id);

export async function listCombos(): Promise<Combo[]> {
  return (await db.combos.toArray()).filter(alive).sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveCombo(c: Omit<Combo, 'id' | 'updatedAt'>): Promise<Combo> {
  return save(db.combos, { id: newId(), updatedAt: 0, ...c });
}

export const deleteCombo = (id: string) => softDelete(db.combos, id);

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}
