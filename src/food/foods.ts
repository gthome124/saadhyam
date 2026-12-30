import { INDIAN } from '../data/indian';
import { COMMON } from '../data/common';
import { normalizePhrase } from './parser';
import { SIZE_WORDS, unitFromWord } from './units';
import type { PersonalFood } from '../db/types';

export type FoodSource = 'personal' | 'indian' | 'common' | 'usda' | 'barcode' | 'ai';

export interface Portion {
  label: string; // e.g. "cup, chopped", "large", "slice"
  unitKey?: string; // normalized unit key, if the label starts with a unit word
  sizeKey?: string; // small / medium / large, if the label is a size
  grams: number;
}

export interface Food {
  id: string;
  name: string;
  aliases: string[];
  source: FoodSource;
  /** Base unit key (curated and personal foods). USDA foods use portions instead. */
  unit?: string;
  kcalPerUnit?: number;
  gramsPerUnit?: number;
  kcal100?: number;
  sizes?: Record<string, number>; // kcal per base unit by size key
  portions?: Portion[];
  keys: string[]; // normalized name and aliases
}

/** Parses the pipe tables in src/data. */
export function parseTable(table: string, source: 'indian' | 'common'): Food[] {
  return table
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((line, i) => {
      const [name, aliases, unit, kcal, grams, sizes] = line.split('|').map((s) => s.trim());
      if (!name || !unit || !Number.isFinite(Number(kcal))) throw new Error(`Bad food row in ${source}: ${line}`);
      const aliasList = (aliases ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      const g = grams ? Number(grams) : undefined;
      const food: Food = {
        id: `${source}:${i}:${normalizePhrase(name).replace(/\s+/g, '-')}`,
        name: name[0].toUpperCase() + name.slice(1),
        aliases: aliasList,
        source,
        unit,
        kcalPerUnit: Number(kcal),
        gramsPerUnit: g,
        kcal100: g ? (Number(kcal) / g) * 100 : undefined,
        keys: [normalizePhrase(name), ...aliasList.map(normalizePhrase)],
      };
      if (sizes) {
        food.sizes = Object.fromEntries(
          sizes.split(/\s+/).map((kv) => {
            const [k, v] = kv.split('=');
            return [k, Number(v)];
          }),
        );
      }
      return food;
    });
}

type UsdaRow = [string, string, number, [string, number][]];

export function usdaToFoods(rows: UsdaRow[]): Food[] {
  return rows.map(([id, name, kcal100, portions]) => ({
    id: `usda:${id}`,
    name,
    aliases: [],
    source: 'usda',
    kcal100,
    portions: portions.map(([label, grams]) => {
      const first = label.toLowerCase().split(/[\s,]+/)[0];
      const isFlOz = /^fl oz/i.test(label);
      return {
        label,
        grams,
        unitKey: isFlOz ? 'floz' : unitFromWord(first)?.key,
        sizeKey: SIZE_WORDS[first]?.key,
      };
    }),
    keys: [normalizePhrase(name)],
  }));
}

export function personalToFoods(list: PersonalFood[]): Food[] {
  return list.map((p) => ({
    id: `personal:${p.id}`,
    name: p.name,
    aliases: p.aliases ?? [],
    source: 'personal',
    unit: p.unit,
    kcalPerUnit: p.kcalPerUnit,
    keys: [normalizePhrase(p.name), ...(p.aliases ?? []).map(normalizePhrase)],
  }));
}

export const CURATED: Food[] = [...parseTable(INDIAN, 'indian'), ...parseTable(COMMON, 'common')];

let usdaCache: Food[] | undefined;

/** The USDA table is ~250 KB, so it loads on first use. */
export async function loadUsda(): Promise<Food[]> {
  if (!usdaCache) {
    const mod = await import('../data/usda-foods.json');
    usdaCache = usdaToFoods(mod.default as unknown as UsdaRow[]);
  }
  return usdaCache;
}
