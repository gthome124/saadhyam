// Builds src/data/usda-foods.json from USDA FoodData Central "SR Legacy" (public domain, U.S. Government work).
// Source: https://fdc.nal.usda.gov/download-datasets  (FoodData_Central_sr_legacy_food_csv_2018-04.zip)
// Run: npm run foods   (downloads ~6 MB once into scripts/.cache)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const URL = 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip';
const CACHE = 'scripts/.cache';
const DIR = join(CACHE, 'FoodData_Central_sr_legacy_food_csv_2018-04');
const OUT = 'src/data/usda-foods.json';
const TARGET = 3000;

if (!existsSync(join(DIR, 'food.csv'))) {
  mkdirSync(CACHE, { recursive: true });
  console.log('Downloading', URL);
  execFileSync('curl', ['-sSL', '-o', join(CACHE, 'sr.zip'), URL], { stdio: 'inherit' });
  execFileSync('unzip', ['-o', '-q', join(CACHE, 'sr.zip'), '-d', CACHE], { stdio: 'inherit' });
}

/** Minimal CSV parser for the quoted USDA files. */
function parseCsv(file) {
  const text = readFileSync(join(DIR, file), 'utf8');
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// Food groups that are not everyday foods for this app.
const EXCLUDED_CATEGORIES = new Set(['3', '24', '25', '26', '27']); // baby, American Indian/Alaska Native, restaurant, branded, QC
const EXCLUDE_WORDS = /\b(babyfood|infant formula|USDA Commodity|school lunch|industrial|commercial formulations?|imitation|with added vitamin|lowfat milk added|reduced sodium|unprepared|dry mix|dehydrated|frozen concentrate|separable fat|NFS)\b/i;
const BRAND = /\b[A-Z][A-Z'&.-]{2,}\b/; // SR Legacy writes brand names in capitals, e.g. "KELLOGG'S"

const foods = parseCsv('food.csv');
const energy = new Map();
for (const n of parseCsv('food_nutrient.csv')) {
  if (n.nutrient_id === '1008') energy.set(n.fdc_id, Number(n.amount));
  else if ((n.nutrient_id === '2047' || n.nutrient_id === '2048') && !energy.has(n.fdc_id)) energy.set(n.fdc_id, Number(n.amount));
}
const units = new Map(parseCsv('measure_unit.csv').map((u) => [u.id, u.name]));
const portions = new Map();
for (const p of parseCsv('food_portion.csv')) {
  const grams = Number(p.gram_weight) / (Number(p.amount) || 1);
  if (!grams || grams <= 0) continue;
  const unitName = p.measure_unit_id === '9999' ? '' : units.get(p.measure_unit_id) ?? '';
  let label = [unitName, p.modifier].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  if (!label) continue;
  if (/yield|refuse|excluding|NLEA|undetermined|orig|paired|dripping/i.test(label)) continue;
  label = label.replace(/\(.*?\)/g, '').trim().slice(0, 40);
  const list = portions.get(p.fdc_id) ?? [];
  if (!list.some((x) => x[0] === label) && list.length < 5) list.push([label, Math.round(grams * 10) / 10]);
  portions.set(p.fdc_id, list);
}

const candidates = foods
  .filter((f) => !EXCLUDED_CATEGORIES.has(f.food_category_id))
  .filter((f) => energy.has(f.fdc_id))
  .filter((f) => !EXCLUDE_WORDS.test(f.description) && !BRAND.test(f.description))
  .map((f) => ({
    id: f.fdc_id,
    name: f.description,
    kcal100: Math.round(energy.get(f.fdc_id)),
    portions: portions.get(f.fdc_id) ?? [],
    commas: (f.description.match(/,/g) ?? []).length,
  }));

// Prefer simpler, more generic descriptions with household portions.
candidates.sort((a, b) => (b.portions.length > 0) - (a.portions.length > 0) || a.commas - b.commas || a.name.length - b.name.length);
const chosen = candidates.slice(0, TARGET).sort((a, b) => a.name.localeCompare(b.name));

const out = chosen.map((f) => [f.id, f.name, f.kcal100, f.portions]);
mkdirSync('src/data', { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
console.log(`Candidates: ${candidates.length}. Wrote ${out.length} foods to ${OUT} (${(JSON.stringify(out).length / 1024).toFixed(0)} KB)`);
