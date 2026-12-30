import { useState } from 'preact/hooks';
import { FastRing } from '../components/FastRing';
import { FastReminder } from '../components/Reminders';
import {
  activeFast, deleteFast, endFast, getProfile, listFasts, startFast, updateFast, updateProfile,
} from '../db/repo';
import type { Fast } from '../db/types';
import { PLANS, STAGES, durationHours, fastStats, metGoal, planHours, progress } from '../domain/fasting';
import { formatDay, formatDuration, formatTime, dayKey, fromLocalInput, toLocalInput } from '../lib/date';
import { useLive, useNow } from '../lib/hooks';

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function FastScreen() {
  const now = useNow(1000);
  const running = useLive(activeFast);
  const fasts = useLive(listFasts) ?? [];
  const profile = useLive(getProfile);
  const [error, setError] = useState('');

  if (profile === undefined) return null;
  const plan = profile.fastPlan ?? '16:8';
  const goal = planHours(plan, profile.fastCustomHours);
  const stats = fastStats(fasts, now);
  const history = fasts.filter((f) => f.end !== undefined).reverse().slice(0, 20);

  return (
    <section>
      <h1>Fast</h1>
      {running ? (
        <RunningFast fast={running} now={now} onError={setError} />
      ) : (
        <div class="card">
          <FastRing goalHours={goal} center="0:00:00" sub={`Goal ${goal} h`} />
          <h2>Choose a plan</h2>
          <div class="chips" role="radiogroup" aria-label="Fasting plan">
            {PLANS.map((p) => (
              <button
                key={p.id}
                role="radio"
                aria-checked={plan === p.id}
                class={plan === p.id ? 'chip on' : 'chip'}
                title={p.desc}
                onClick={() => updateProfile({ fastPlan: p.id })}
              >
                {p.label}
              </button>
            ))}
          </div>
          {plan === 'custom' && (
            <div class="field" style={{ marginTop: '10px' }}>
              <label for="fast-hours">Fast length (hours)</label>
              <input id="fast-hours" type="number" inputMode="decimal" min="1" max="72" step="0.5"
                value={profile.fastCustomHours ?? 14}
                onChange={(e) => updateProfile({ fastCustomHours: Number((e.target as HTMLInputElement).value) })} />
            </div>
          )}
          <p class="small muted">{PLANS.find((p) => p.id === plan)?.desc}</p>
          <StartControls goal={goal} plan={plan} onError={setError} />
        </div>
      )}
      {error && <p class="bad small" role="alert">{error}</p>}

      <div class="card" aria-label="Fasting stats">
        <h2>Your fasting</h2>
        <div class="row spread">
          <div><div class="big" data-testid="fast-streak">{stats.streakDays}</div><div class="small muted">day streak</div></div>
          <div><div class="big">{stats.longestHours.toFixed(1)}h</div><div class="small muted">longest fast</div></div>
          <div><div class="big">{stats.goalsMet}</div><div class="small muted">goals met</div></div>
        </div>
      </div>

      <div class="card">
        <h2>History</h2>
        {history.length === 0 ? (
          <p class="muted">Completed fasts appear here.</p>
        ) : (
          <ul class="list" aria-label="Fasting history">
            {history.map((f) => (
              <HistoryRow key={f.id} fast={f} onError={setError} />
            ))}
          </ul>
        )}
      </div>

      <details class="card small">
        <summary>About the fasting stages</summary>
        <ul>
          {STAGES.map((s) => (
            <li key={s.name}><strong>~{s.hours} h · {s.name}:</strong> {s.desc}</li>
          ))}
        </ul>
        <p class="muted">These timings are approximate general guides and vary from person to person. They are not medical advice. Check with a doctor before long fasts, especially if you take medication, are pregnant, or have diabetes.</p>
      </details>
    </section>
  );
}

function StartControls({ goal, plan, onError }: { goal: number; plan: string; onError: (m: string) => void }) {
  const [earlier, setEarlier] = useState(false);
  const [when, setWhen] = useState(toLocalInput(Date.now()));
  async function start() {
    onError('');
    try {
      const ts = earlier ? fromLocalInput(when) : Date.now();
      if (ts > Date.now() + 60_000) throw new Error('The start time is in the future.');
      await startFast(ts, goal, plan);
    } catch (e) {
      onError((e as Error).message);
    }
  }
  return (
    <div class="stack">
      <label class="check">
        <input type="checkbox" checked={earlier} onChange={(e) => setEarlier((e.target as HTMLInputElement).checked)} />
        I started earlier
      </label>
      {earlier && (
        <div class="field">
          <label for="fast-start-at">Started at</label>
          <input id="fast-start-at" type="datetime-local" value={when} onInput={(e) => setWhen((e.target as HTMLInputElement).value)} />
        </div>
      )}
      <button class="primary full" onClick={start}>Start {goal} h fast</button>
    </div>
  );
}

function RunningFast({ fast, now, onError }: { fast: Fast; now: number; onError: (m: string) => void }) {
  const p = progress(fast, now);
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState(toLocalInput(fast.start));
  const [endAt, setEndAt] = useState(toLocalInput(now));
  const [customEnd, setCustomEnd] = useState(false);

  async function saveStart() {
    try {
      const ts = fromLocalInput(start);
      if (ts > Date.now()) throw new Error('The start time is in the future.');
      await updateFast(fast.id, { start: ts });
      setEditing(false);
    } catch (e) {
      onError((e as Error).message);
    }
  }
  async function end() {
    try {
      await endFast(fast.id, customEnd ? fromLocalInput(endAt) : Date.now());
    } catch (e) {
      onError((e as Error).message);
    }
  }

  return (
    <div class="card" aria-label="Current fast">
      <FastRing p={p} goalHours={fast.goalHours} center={clock(now - fast.start)}
        sub={p.goalReached ? 'Goal reached 🎉' : `${Math.round(p.fraction * 100)}% of ${fast.goalHours} h`} />
      <p style={{ textAlign: 'center' }}>
        <strong data-testid="fast-stage">{p.stage.name}</strong>
        <br />
        <span class="small muted">{p.stage.desc}</span>
      </p>
      <p class="small" style={{ textAlign: 'center' }}>
        Started {formatTime(fast.start)}{dayKey(fast.start) !== dayKey(now) ? ` ${formatDay(dayKey(fast.start))}` : ''} ·{' '}
        {p.goalReached ? 'goal reached at' : 'goal at'} {formatTime(p.goalAt)}
        {p.next && p.nextInMs !== undefined && <> · {p.next.name} in {formatDuration(p.nextInMs)}</>}
      </p>
      {editing ? (
        <div class="field">
          <label for="fast-edit-start">Start time</label>
          <div class="row">
            <input id="fast-edit-start" class="grow" type="datetime-local" value={start} onInput={(e) => setStart((e.target as HTMLInputElement).value)} />
            <button onClick={saveStart}>Save</button>
          </div>
        </div>
      ) : (
        <button class="link" onClick={() => setEditing(true)}>Edit start time</button>
      )}
      <label class="check">
        <input type="checkbox" checked={customEnd} onChange={(e) => setCustomEnd((e.target as HTMLInputElement).checked)} />
        I ended at a different time
      </label>
      {customEnd && (
        <div class="field">
          <label for="fast-end-at">Ended at</label>
          <input id="fast-end-at" type="datetime-local" value={endAt} onInput={(e) => setEndAt((e.target as HTMLInputElement).value)} />
        </div>
      )}
      <button class="primary full" onClick={end}>End fast</button>
      <FastReminder fast={fast} />
    </div>
  );
}

function HistoryRow({ fast, onError }: { fast: Fast; onError: (m: string) => void }) {
  const [edit, setEdit] = useState(false);
  const [start, setStart] = useState(toLocalInput(fast.start));
  const [end, setEnd] = useState(toLocalInput(fast.end!));
  const hours = durationHours(fast);

  async function save() {
    try {
      await updateFast(fast.id, { start: fromLocalInput(start), end: fromLocalInput(end) });
      setEdit(false);
    } catch (e) {
      onError((e as Error).message);
    }
  }

  if (edit) {
    return (
      <li style={{ display: 'block' }}>
        <div class="row">
          <div class="field grow"><label for={`s-${fast.id}`}>Start</label>
            <input id={`s-${fast.id}`} type="datetime-local" value={start} onInput={(e) => setStart((e.target as HTMLInputElement).value)} /></div>
          <div class="field grow"><label for={`e-${fast.id}`}>End</label>
            <input id={`e-${fast.id}`} type="datetime-local" value={end} onInput={(e) => setEnd((e.target as HTMLInputElement).value)} /></div>
        </div>
        <div class="row"><button class="primary" onClick={save}>Save</button><button onClick={() => setEdit(false)}>Cancel</button></div>
      </li>
    );
  }
  return (
    <li>
      <span aria-hidden="true">{metGoal(fast) ? '✅' : '◻️'}</span>
      <div class="grow">
        <strong>{formatDuration(hours * 3_600_000)}</strong> <span class="muted small">of {fast.goalHours} h ({fast.plan})</span>
        <div class="muted small">{formatDay(dayKey(fast.start))} {formatTime(fast.start)} → {formatTime(fast.end!)}</div>
      </div>
      <button class="link" onClick={() => setEdit(true)}>Edit</button>
      <button class="link danger" aria-label="Delete fast" onClick={() => confirm('Delete this fast?') && deleteFast(fast.id)}>Delete</button>
    </li>
  );
}
