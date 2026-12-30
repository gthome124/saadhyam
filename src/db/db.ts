import Dexie, { type Table } from 'dexie';
import type { Combo, Fast, LocalValue, Meal, PersonalFood, Setting, WeightEntry } from './types';

export class WeightDB extends Dexie {
  weights!: Table<WeightEntry, string>;
  meals!: Table<Meal, string>;
  fasts!: Table<Fast, string>;
  settings!: Table<Setting, string>;
  personalFoods!: Table<PersonalFood, string>;
  combos!: Table<Combo, string>;
  local!: Table<LocalValue, string>;

  constructor(name = 'weight-app') {
    super(name);
    this.version(1).stores({
      weights: 'id, ts, day, updatedAt',
      meals: 'id, ts, day, updatedAt',
      fasts: 'id, start, end, updatedAt',
      settings: 'id, updatedAt',
      personalFoods: 'id, name, updatedAt',
      combos: 'id, name, updatedAt',
      local: 'id',
    });
  }
}

export const SYNCED_TABLES = ['weights', 'meals', 'fasts', 'settings', 'personalFoods', 'combos'] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export let db = new WeightDB();

/** Tests use a fresh database per case. */
export function useDatabase(next: WeightDB) {
  db = next;
}

/** Ask the browser not to evict our storage. iOS grants this for Home Screen apps. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* not supported */
  }
  return false;
}
