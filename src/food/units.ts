// Unit vocabulary for meal text. Each unit word normalizes to a key with a kind.

export type UnitKind = 'volume' | 'mass' | 'count';

export interface UnitDef {
  key: string;
  kind: UnitKind;
  ml?: number; // for volume units
  g?: number; // for mass units (and 'handful', which is treated as ~30 g)
}

const DEFS: Record<string, UnitDef> = {
  tsp: { key: 'tsp', kind: 'volume', ml: 5 },
  tbsp: { key: 'tbsp', kind: 'volume', ml: 15 },
  cup: { key: 'cup', kind: 'volume', ml: 240 },
  katori: { key: 'katori', kind: 'volume', ml: 150 },
  bowl: { key: 'bowl', kind: 'volume', ml: 300 },
  glass: { key: 'glass', kind: 'volume', ml: 250 },
  mug: { key: 'mug', kind: 'volume', ml: 300 },
  plate: { key: 'plate', kind: 'volume', ml: 400 },
  ml: { key: 'ml', kind: 'volume', ml: 1 },
  l: { key: 'l', kind: 'volume', ml: 1000 },
  floz: { key: 'floz', kind: 'volume', ml: 29.6 },
  shot: { key: 'shot', kind: 'volume', ml: 44 },
  can: { key: 'can', kind: 'volume', ml: 355 },
  bottle: { key: 'bottle', kind: 'volume', ml: 500 },
  g: { key: 'g', kind: 'mass', g: 1 },
  kg: { key: 'kg', kind: 'mass', g: 1000 },
  oz: { key: 'oz', kind: 'mass', g: 28.35 },
  lb: { key: 'lb', kind: 'mass', g: 453.6 },
  handful: { key: 'handful', kind: 'mass', g: 30 },
  piece: { key: 'piece', kind: 'count' },
  slice: { key: 'slice', kind: 'count' },
  serving: { key: 'serving', kind: 'count' },
  scoop: { key: 'scoop', kind: 'count' },
  packet: { key: 'packet', kind: 'count' },
};

const WORDS: Record<string, string> = {
  tsp: 'tsp', tsps: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', spoon: 'tsp', spoons: 'tsp', chammach: 'tsp',
  tbsp: 'tbsp', tbsps: 'tbsp', tbs: 'tbsp', tbl: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  cup: 'cup', cups: 'cup', c: 'cup',
  katori: 'katori', katoris: 'katori', katori_s: 'katori', vati: 'katori', vatis: 'katori', wati: 'katori',
  bowl: 'bowl', bowls: 'bowl',
  glass: 'glass', glasses: 'glass',
  mug: 'mug', mugs: 'mug',
  plate: 'plate', plates: 'plate', plateful: 'plate',
  ml: 'ml', mls: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml',
  l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l', ltr: 'l',
  floz: 'floz',
  shot: 'shot', shots: 'shot', peg: 'shot', pegs: 'shot',
  can: 'can', cans: 'can', tin: 'can',
  bottle: 'bottle', bottles: 'bottle',
  g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', gr: 'g', grm: 'g',
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg',
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  handful: 'handful', handfuls: 'handful', fistful: 'handful', mutthi: 'handful',
  piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece', nos: 'piece', no: 'piece', number: 'piece',
  each: 'piece', whole: 'piece', item: 'piece', items: 'piece',
  slice: 'slice', slices: 'slice',
  serving: 'serving', servings: 'serving', portion: 'serving', portions: 'serving', helping: 'serving', helpings: 'serving',
  scoop: 'scoop', scoops: 'scoop',
  packet: 'packet', packets: 'packet', pack: 'packet', packs: 'packet', pouch: 'packet',
};

export function unitFromWord(word: string): UnitDef | undefined {
  const k = WORDS[word.toLowerCase().replace(/\.$/, '')];
  return k ? DEFS[k] : undefined;
}

export function unitDef(key: string): UnitDef | undefined {
  return DEFS[key];
}

export const SIZE_WORDS: Record<string, { key: string; factor: number }> = {
  small: { key: 'small', factor: 0.75 },
  mini: { key: 'small', factor: 0.5 },
  little: { key: 'small', factor: 0.75 },
  medium: { key: 'medium', factor: 1 },
  regular: { key: 'medium', factor: 1 },
  normal: { key: 'medium', factor: 1 },
  large: { key: 'large', factor: 1.3 },
  big: { key: 'large', factor: 1.3 },
  jumbo: { key: 'jumbo', factor: 1.6 },
  huge: { key: 'jumbo', factor: 1.6 },
  xl: { key: 'jumbo', factor: 1.6 },
};

/** Display label for a unit key and quantity. */
export function unitLabel(key: string, qty: number): string {
  const plural = qty !== 1 && !['g', 'kg', 'oz', 'lb', 'ml', 'l', 'tsp', 'tbsp', 'floz'].includes(key);
  const label = key === 'floz' ? 'fl oz' : key;
  if (!plural) return label;
  if (label.endsWith('ch') || label.endsWith('ss') || label.endsWith('sh')) return `${label}es`;
  return label === 'katori' ? 'katori' : `${label}s`;
}
