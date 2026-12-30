import { useState } from 'preact/hooks';
import { WeightForm } from '../components/WeightForm';
import { deleteWeight, listWeights } from '../db/repo';
import type { WeightEntry } from '../db/types';
import { formatDay, formatTime } from '../lib/date';
import { useLive } from '../lib/hooks';

export function WeightScreen() {
  const weights = useLive(listWeights) ?? [];
  const [editing, setEditing] = useState<WeightEntry | undefined>();
  const recent = [...weights].reverse();

  return (
    <section>
      <h1>Weight</h1>
      {editing ? (
        <WeightForm key={editing.id} editing={editing} onDone={() => setEditing(undefined)} onCancel={() => setEditing(undefined)} />
      ) : (
        <WeightForm lastLb={recent[0]?.lb} />
      )}

      <div class="card">
        <h2>History</h2>
        {recent.length === 0 ? (
          <p class="muted">No weights yet.</p>
        ) : (
          <ul class="list" aria-label="Weight history">
            {recent.map((w) => (
              <li key={w.id}>
                <div class="grow">
                  <strong>{w.lb.toFixed(1)} lb</strong>
                  <div class="muted small">
                    {formatDay(w.day, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} · {formatTime(w.ts)}
                    {w.note ? ` · ${w.note}` : ''}
                  </div>
                </div>
                <button class="link" onClick={() => setEditing(w)} aria-label={`Edit ${w.lb} lb on ${w.day}`}>Edit</button>
                <button
                  class="link danger"
                  aria-label={`Delete ${w.lb} lb on ${w.day}`}
                  onClick={() => confirm(`Delete ${w.lb} lb?`) && deleteWeight(w.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
