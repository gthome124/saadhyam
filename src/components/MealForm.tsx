import { useState } from 'preact/hooks';
import { activeFast, addMeal, endFast, getLocal, listCombos, saveCombo, updateMeal } from '../db/repo';
import type { Combo, Meal, MealItem, MealType } from '../db/types';
import { fromLocalInput, toLocalInput } from '../lib/date';
import { useLive } from '../lib/hooks';
import { ConfirmSheet } from './ConfirmSheet';
import { BarcodeSheet } from './BarcodeSheet';
import { aiRows, estimate, productRow, toMealItems, toRows, type SheetRow } from '../food/service';
import { DEFAULT_GEMINI_MODEL, PROVIDERS } from '../online/ai';
import { OnlineError, ONLINE_MESSAGES } from '../online/common';
import type { Product } from '../online/off';

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function guessMealType(ts: number): MealType {
  const h = new Date(ts).getHours();
  if (h >= 4 && h < 11) return 'breakfast';
  if (h >= 11 && h < 16) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snack';
}

interface Props {
  editing?: Meal;
  onDone?: () => void;
  onCancel?: () => void;
}

export function MealForm({ editing, onDone, onCancel }: Props) {
  const [desc, setDesc] = useState(editing?.description ?? '');
  const [when, setWhen] = useState(toLocalInput(editing?.ts ?? Date.now()));
  const [type, setType] = useState<MealType | ''>(editing?.mealType ?? guessMealType(Date.now()));
  const [kcal, setKcal] = useState(editing ? String(editing.kcal) : '');
  const [items, setItems] = useState<MealItem[] | undefined>(editing?.items);
  const [endTheFast, setEndTheFast] = useState(true);
  const [error, setError] = useState('');
  const running = useLive(activeFast);
  const combos = useLive(listCombos) ?? [];
  const [sheet, setSheet] = useState<SheetRow[] | undefined>();
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const [sheetVersion, setSheetVersion] = useState(0);
  const [notice, setNotice] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const ts = fromLocalInput(when);

  function openSheet(rows: SheetRow[], note = '') {
    setSheet(rows);
    setNotice(note);
    setSheetVersion((v) => v + 1);
  }

  async function lookupOnline() {
    const key = await getLocal<string>('aiKey', '');
    if (!key) return setNotice(ONLINE_MESSAGES['no-key']);
    setLookupBusy(true);
    try {
      const model = await getLocal<string>('aiModel', DEFAULT_GEMINI_MODEL);
      const items = await PROVIDERS.gemini.estimate(desc, key, { model });
      openSheet(aiRows(items), 'AI estimate from Google Gemini. Check each line before saving.');
    } catch (e) {
      setNotice(e instanceof OnlineError ? e.message : ONLINE_MESSAGES['bad-response']);
    } finally {
      setLookupBusy(false);
    }
  }

  function onProduct(p: Product) {
    setScanning(false);
    if (!desc.trim()) setDesc(p.name);
    openSheet([productRow(p)]);
  }
  const offerEnd = !editing && running && ts > running.start;

  async function runEstimate() {
    setError('');
    if (!desc.trim()) return setError('Describe what you ate first.');
    setBusy(true);
    try {
      openSheet(toRows(await estimate(desc)));
    } finally {
      setBusy(false);
    }
  }

  function useCombo(c: Combo) {
    setDesc(c.description);
    setKcal(String(c.kcal));
    setItems(c.items);
    setInfo(`Filled from "${c.name}".`);
  }

  async function saveAsCombo() {
    const name = prompt('Name this combo (e.g. "Usual breakfast")', desc.slice(0, 40));
    if (!name?.trim()) return;
    await saveCombo({ name: name.trim(), description: desc.trim(), items: items ?? [], kcal: Number(kcal) || 0 });
    setInfo(`Saved combo "${name.trim()}".`);
  }

  async function submit(e: Event) {
    e.preventDefault();
    setError('');
    const cal = Number(kcal);
    if (!desc.trim()) return setError('Describe what you ate.');
    if (kcal.trim() === '' || !Number.isFinite(cal) || cal < 0 || cal > 20000) return setError('Enter calories (0–20000).');
    const input = { ts, description: desc.trim(), mealType: type || undefined, kcal: cal, items };
    const endRunning = !editing && offerEnd && endTheFast ? running : undefined;
    if (!editing) {
      // Clear the form right away so typing the next meal can't be wiped by a late reset.
      setDesc('');
      setKcal('');
      setItems(undefined);
      setInfo('');
      setWhen(toLocalInput(Date.now()));
      setType(guessMealType(Date.now()));
    }
    try {
      if (editing) await updateMeal(editing.id, input);
      else {
        await addMeal(input);
        if (endRunning) await endFast(endRunning.id, Math.min(ts, Date.now()));
      }
    } catch (err) {
      setDesc(input.description);
      setKcal(String(input.kcal));
      setItems(input.items);
      return setError((err as Error).message);
    }
    onDone?.();
  }

  return (
    <form class="card" onSubmit={submit} aria-label={editing ? 'Edit meal' : 'Log a meal'}>
      <h2>{editing ? 'Edit meal' : 'Log a meal'}</h2>
      {!editing && combos.length > 0 && (
        <div class="chips field" role="group" aria-label="Your combos">
          {combos.map((c) => (
            <button type="button" key={c.id} class="chip" onClick={() => useCombo(c)}>
              {c.name} · {c.kcal}
            </button>
          ))}
        </div>
      )}
      <div class="field">
        <label for="m-desc">What did you eat?</label>
        <textarea
          id="m-desc"
          maxLength={500}
          placeholder="e.g. 2 roti, 1 katori dal, salad"
          value={desc}
          onInput={(e) => setDesc((e.target as HTMLTextAreaElement).value)}
        />
      </div>
      <div class="row field">
        <button type="button" onClick={runEstimate} disabled={busy}>{busy ? 'Estimating…' : 'Estimate calories'}</button>
        <button type="button" onClick={() => setScanning(true)}>Scan barcode</button>
        {items && items.length > 0 && (
          <button type="button" class="link" onClick={saveAsCombo}>Save as combo</button>
        )}
      </div>
      {items && items.length > 0 && (
        <p class="small muted" data-testid="meal-items">
          {items.map((i) => `${i.name} (${i.unit}) ${i.kcal}`).join(' · ')}
        </p>
      )}
      {info && <p class="small good" role="status">{info}</p>}
      <div class="row">
        <div class="field grow">
          <label for="m-when">Time</label>
          <input id="m-when" type="datetime-local" required value={when} onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            setWhen(v);
            if (!editing && v) setType(guessMealType(fromLocalInput(v)));
          }} />
        </div>
        <div class="field grow">
          <label for="m-type">Meal</label>
          <select id="m-type" value={type} onChange={(e) => setType((e.target as HTMLSelectElement).value as MealType)}>
            <option value="">—</option>
            {MEAL_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
        </div>
        <div class="field grow">
          <label for="m-kcal">Calories</label>
          <input id="m-kcal" type="number" inputMode="numeric" min="0" max="20000" value={kcal}
            onInput={(e) => { setKcal((e.target as HTMLInputElement).value); setItems(undefined); }} />
        </div>
      </div>
      {offerEnd && (
        <label class="check field">
          <input type="checkbox" checked={endTheFast} onChange={(e) => setEndTheFast((e.target as HTMLInputElement).checked)} />
          End fast at this time?
        </label>
      )}
      {error && <p class="bad small" role="alert">{error}</p>}
      <div class="row">
        <button type="submit" class="primary">{editing ? 'Save' : 'Log meal'}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
      {sheet && (
        <ConfirmSheet
          key={sheetVersion}
          rows={sheet}
          notice={notice}
          lookupBusy={lookupBusy}
          onLookupOnline={desc.trim() ? lookupOnline : undefined}
          onCancel={() => setSheet(undefined)}
          onConfirm={(rows, total) => {
            setItems(toMealItems(rows));
            setKcal(String(Math.round(total)));
            setSheet(undefined);
          }}
        />
      )}
      {scanning && <BarcodeSheet onProduct={onProduct} onCancel={() => setScanning(false)} />}
    </form>
  );
}
