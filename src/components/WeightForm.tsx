import { useState } from 'preact/hooks';
import { addWeight, updateWeight } from '../db/repo';
import type { WeightEntry } from '../db/types';
import { fromLocalInput, toLocalInput } from '../lib/date';

interface Props {
  editing?: WeightEntry;
  lastLb?: number;
  onDone?: (saved: WeightEntry) => void;
  onCancel?: () => void;
}

export function WeightForm({ editing, lastLb, onDone, onCancel }: Props) {
  const [lb, setLb] = useState(editing ? String(editing.lb) : '');
  const [when, setWhen] = useState(toLocalInput(editing?.ts ?? Date.now()));
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState('');

  async function submit(e: Event) {
    e.preventDefault();
    setError('');
    try {
      const value = parseFloat(lb);
      const ts = fromLocalInput(when);
      if (!editing) {
        setLb('');
        setNote('');
        setWhen(toLocalInput(Date.now()));
      }
      const saved = editing
        ? await updateWeight(editing.id, { lb: value, ts, note: note || undefined })
        : await addWeight(value, ts, note || undefined).catch((err) => {
            setLb(lb);
            setNote(note);
            setWhen(when);
            throw err;
          });
      onDone?.(saved);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form class="card" onSubmit={submit} aria-label={editing ? 'Edit weight' : 'Log weight'}>
      <h2>{editing ? 'Edit weight' : 'Log weight'}</h2>
      <div class="row">
        <div class="field grow">
          <label for="w-lb">Weight (lb)</label>
          <input
            id="w-lb"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="1"
            max="1500"
            required
            placeholder={lastLb ? String(lastLb) : 'e.g. 198.4'}
            value={lb}
            onInput={(e) => setLb((e.target as HTMLInputElement).value)}
          />
        </div>
        <div class="field grow">
          <label for="w-when">Date and time</label>
          <input
            id="w-when"
            type="datetime-local"
            required
            value={when}
            onInput={(e) => setWhen((e.target as HTMLInputElement).value)}
          />
        </div>
      </div>
      <div class="field">
        <label for="w-note">Note (optional)</label>
        <input id="w-note" value={note} maxLength={200} onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
      </div>
      {error && <p class="bad small" role="alert">{error}</p>}
      <div class="row">
        <button type="submit" class="primary">{editing ? 'Save' : 'Log weight'}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
