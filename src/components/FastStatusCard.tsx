import { activeFast, getProfile, listMeals, startFast } from '../db/repo';
import { HOUR_MS, planHours, progress } from '../domain/fasting';
import { formatDuration, formatTime } from '../lib/date';
import { useLive, useNow } from '../lib/hooks';

/** Today's fasting summary, or a suggestion to start a fast from the last meal. */
export function FastStatusCard() {
  const now = useNow(30_000);
  const running = useLive(activeFast);
  const profile = useLive(getProfile);
  const meals = useLive(listMeals);

  if (running) {
    const p = progress(running, now);
    return (
      <a class="card" href="#/fast" style={{ display: 'block', color: 'inherit', textDecoration: 'none' }} aria-label="Current fast">
        <div class="muted small">Fasting · {p.stage.name}</div>
        <div class="big">{formatDuration(now - running.start)}</div>
        <div class="bar" aria-hidden="true"><div style={{ width: `${p.fraction * 100}%` }} /></div>
        <div class="small" style={{ marginTop: '6px' }}>
          {p.goalReached ? `Goal of ${running.goalHours} h reached 🎉` : `Fast complete at ${formatTime(p.goalAt)}`}
        </div>
      </a>
    );
  }

  const last = meals?.[meals.length - 1];
  if (!profile || !last) return null;
  const hoursSince = (now - last.ts) / HOUR_MS;
  if (hoursSince < 0 || hoursSince > 12) return null;
  const goal = planHours(profile.fastPlan ?? '16:8', profile.fastCustomHours);

  return (
    <div class="banner" role="note" aria-label="Fasting suggestion">
      <p style={{ margin: '0 0 8px' }}>
        Last meal at <strong>{formatTime(last.ts)}</strong>. Start your {goal} h fast from then? It would finish at {formatTime(last.ts + goal * HOUR_MS)}.
      </p>
      <button class="primary" onClick={() => startFast(last.ts, goal, profile.fastPlan ?? '16:8')}>
        Start fast from {formatTime(last.ts)}
      </button>
    </div>
  );
}
