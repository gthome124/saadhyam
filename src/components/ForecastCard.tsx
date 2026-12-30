import { useState } from 'preact/hooks';
import type { Profile } from '../db/types';
import { forecast, projectOn } from '../domain/predict';
import type { TrendPoint } from '../domain/trend';
import { addDays, dayKey, formatDay } from '../lib/date';

const fmtDate = (d?: string) => (d ? formatDay(d, { month: 'short', day: 'numeric', year: d.slice(0, 4) === dayKey().slice(0, 4) ? undefined : 'numeric' }) : '—');

export function ForecastCard({ points, profile }: { points: TrendPoint[]; profile: Profile }) {
  const f = forecast(points, {
    startLb: profile.startLb,
    goalLb: profile.goalLb,
    step: profile.milestoneStep,
    custom: profile.customMilestones,
  });
  const [customDay, setCustomDay] = useState(addDays(dayKey(), 30));

  if (f.status === 'no-goal') {
    return (
      <div class="card">
        <h2>Goals</h2>
        <p class="muted">Set a goal weight in <a href="#/settings">Settings</a> to see milestones and predictions.</p>
      </div>
    );
  }

  const current = points[points.length - 1];
  return (
    <div class="card" aria-label="Goals and predictions">
      <h2>Goals</h2>
      {f.status === 'need-data' && (
        <p class="muted">Keep logging. Predictions start after a week of weigh-ins.</p>
      )}
      {f.status === 'flat' && (
        <p data-testid="forecast-summary">
          Your trend is flat right now ({f.rate.perWeek >= 0 ? '+' : '−'}{Math.abs(f.rate.perWeek).toFixed(1)} lb/week). Predictions return once it starts moving toward your goal.
        </p>
      )}
      {f.status === 'ok' && (
        <p data-testid="forecast-summary">
          <strong>{f.rate.perWeek < 0 ? 'Losing' : 'Gaining'} {Math.abs(f.rate.perWeek).toFixed(1)} lb/week</strong>
          {f.next && !f.next.isGoal && <> · next milestone {f.next.lb} lb ≈ {fmtDate(f.next.day)}</>}
          {' '}· goal {f.goal.lb} lb ≈ {fmtDate(f.goal.reached ? undefined : f.goal.day)}
          {f.rate.early && <span class="muted small"> (early estimate)</span>}
        </p>
      )}
      {(f.status === 'ok' || f.status === 'flat') && (
        <>
          <p class="small">
            On {fmtDate(f.nextMonth.day)}: <strong>{f.nextMonth.lb.toFixed(1)} lb</strong>
          </p>
          <div class="row small">
            <label for="f-day" class="grow" style={{ margin: 0 }}>What will I weigh on</label>
            <input id="f-day" type="date" style={{ width: 'auto' }} value={customDay} min={addDays(dayKey(), 1)}
              onInput={(e) => setCustomDay((e.target as HTMLInputElement).value)} />
            {customDay && (
              <strong data-testid="custom-projection">≈ {projectOn(current.day, current.trend, f.rate, customDay).toFixed(1)} lb</strong>
            )}
          </div>
        </>
      )}
      <h3>Milestones</h3>
      <ul class="list" aria-label="Milestones">
        {f.milestones.map((m) => (
          <li key={m.lb}>
            <span aria-hidden="true">{m.reached ? '✅' : m.isGoal ? '🏁' : '◻️'}</span>
            <span class="grow">{m.lb} lb{m.isGoal ? ' (goal)' : ''}</span>
            <span class="muted small">{m.reached ? 'Reached' : m.day ? `≈ ${fmtDate(m.day)}` : ''}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
