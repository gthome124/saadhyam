import { useMemo } from 'preact/hooks';
import { WeightForm } from '../components/WeightForm';
import { ForecastCard } from '../components/ForecastCard';
import { FastStatusCard } from '../components/FastStatusCard';
import { CalorieCard } from '../components/CalorieCard';
import { getLocal, getProfile, listWeights } from '../db/repo';
import { BACKUP_NUDGE_DAYS, lastBackupText } from '../components/BackupCard';
import { DAY_MS } from '../lib/date';
import { computeTrend, trendChange } from '../domain/trend';
import { useLive } from '../lib/hooks';

function signed(n: number) {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;
}

export function Today() {
  const weights = useLive(listWeights);
  const profile = useLive(getProfile);
  const lastBackup = useLive(() => getLocal<number | undefined>('lastBackupAt', undefined));
  const points = useMemo(() => computeTrend(weights ?? []), [weights]);
  const last = points[points.length - 1];
  const week = trendChange(points, 7);
  const firstTs = weights?.[0]?.ts;
  const backupDue =
    firstTs !== undefined && Date.now() - (lastBackup ?? firstTs) > BACKUP_NUDGE_DAYS * DAY_MS;

  return (
    <section>
      <h1>Today</h1>
      {backupDue && (
        <div class="banner warn" role="note">
          {lastBackupText(lastBackup)}. <a href="#/settings">Back up now</a> so you don't lose your history.
        </div>
      )}
      {last ? (
        <div class="card" aria-label="Trend summary">
          <div class="muted small">Trend weight</div>
          <div class="big" data-testid="trend-weight">{last.trend.toFixed(1)} lb</div>
          {week !== undefined && (
            <div class={week <= 0 ? 'good' : 'muted'}>{signed(week)} lb in the last 7 days</div>
          )}
        </div>
      ) : (
        <div class="card">Welcome. Log your first weight to get started.</div>
      )}
      <WeightForm lastLb={weights?.[weights.length - 1]?.lb} />
      <FastStatusCard />
      <CalorieCard />
      {last && profile && <ForecastCard points={points} profile={profile} />}
    </section>
  );
}
