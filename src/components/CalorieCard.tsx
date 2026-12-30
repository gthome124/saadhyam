import { getProfile, listWeights, mealsForDay } from '../db/repo';
import { calorieTarget } from '../domain/tdee';
import { computeTrend } from '../domain/trend';
import { dayKey } from '../lib/date';
import { useLive } from '../lib/hooks';

/** Calories eaten vs. the daily target for a day. */
export function CalorieCard({ day = dayKey(), compact = false }: { day?: string; compact?: boolean }) {
  const profile = useLive(getProfile);
  const weights = useLive(listWeights);
  const meals = useLive(() => mealsForDay(day), [day]);
  if (!profile || !weights || !meals) return null;

  const points = computeTrend(weights);
  const weightLb = points[points.length - 1]?.trend ?? profile.startLb;
  const t = calorieTarget(profile, weightLb);
  const eaten = meals.reduce((s, m) => s + m.kcal, 0);

  if (!t.ok) {
    if (compact) return null;
    return (
      <div class="card" aria-label="Calories">
        <h2>Calories</h2>
        <p class="small muted">
          {eaten.toLocaleString()} kcal eaten. Add your {t.missing.join(', ')} in <a href="#/settings">Settings</a> to get a daily target.
        </p>
      </div>
    );
  }

  const { target, belowFloor, planned, floor, tdee } = t.value;
  const left = target - eaten;
  const pct = Math.min(100, (eaten / target) * 100);
  return (
    <div class="card" aria-label="Calories">
      {!compact && <h2>Calories</h2>}
      <p data-testid="calorie-summary">
        <strong>{target.toLocaleString()} kcal target</strong> ·{' '}
        <span class={left < 0 ? 'bad' : 'good'}>
          {left >= 0 ? `${left.toLocaleString()} left` : `${(-left).toLocaleString()} over`}
        </span>
      </p>
      <div class={left < 0 ? 'bar over' : 'bar'} role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={eaten}
        aria-label={`${eaten} of ${target} kcal eaten`}>
        <div style={{ width: `${pct}%` }} />
      </div>
      <p class="small muted" style={{ marginBottom: 0 }}>
        {eaten.toLocaleString()} eaten · you burn about {tdee.toLocaleString()} kcal a day
      </p>
      {belowFloor && (
        <p class="small warn" role="note">
          Your chosen rate would mean {planned.toLocaleString()} kcal a day, below the usual minimum of {floor.toLocaleString()} without medical
          supervision. The target is set to {floor.toLocaleString()}. Consider a slower weekly loss in Settings.
        </p>
      )}
    </div>
  );
}
