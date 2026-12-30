import { useState } from 'preact/hooks';
import { WeightForm } from '../components/WeightForm';
import { ForecastCard } from '../components/ForecastCard';
import { FastStatusCard } from '../components/FastStatusCard';
import { CalorieCard } from '../components/CalorieCard';
import { BadgesCard, Celebrations, TipCard, WinsCard, useMotivationInput } from '../components/Motivation';
import { getLocal } from '../db/repo';
import { Onboarding } from '../components/Onboarding';
import { BACKUP_NUDGE_DAYS, lastBackupText } from '../components/BackupCard';
import { DAY_MS, dayKey } from '../lib/date';
import { trendChange } from '../domain/trend';
import { useLive } from '../lib/hooks';

function signed(n: number) {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;
}

export function Today() {
  const input = useMotivationInput();
  const lastBackup = useLive(() => getLocal<number | undefined>('lastBackupAt', undefined));
  const [showForm, setShowForm] = useState(false);
  if (!input) return <section><h1>Today</h1></section>;

  const { points, weights, meals, fasts, profile } = input;
  if (!profile.onboarded && weights.length + meals.length + fasts.length === 0) return <Onboarding profile={profile} />;
  const last = points[points.length - 1];
  const week = trendChange(points, 7);
  const firstTs = weights[0]?.ts;
  const backupDue = firstTs !== undefined && Date.now() - (lastBackup ?? firstTs) > BACKUP_NUDGE_DAYS * DAY_MS;
  const todays = weights.filter((w) => w.day === dayKey());
  const loggedToday = todays[todays.length - 1];

  return (
    <section>
      <h1>Today</h1>
      <Celebrations input={input} />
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
        <div class="card">
          <h2>Welcome</h2>
          <p>Step on the scale and log your first weight. Your trend line, predictions and wins build from there.</p>
        </div>
      )}
      {loggedToday && !showForm ? (
        <div class="card row spread" aria-label="Today's weigh-in">
          <span>✅ Logged <strong>{loggedToday.lb.toFixed(1)} lb</strong> today</span>
          <button class="link" onClick={() => setShowForm(true)}>Log again</button>
        </div>
      ) : (
        <>
          {last && !loggedToday && <p class="small muted">You haven't weighed in today.</p>}
          <WeightForm lastLb={weights[weights.length - 1]?.lb} onDone={() => setShowForm(false)} />
        </>
      )}
      <FastStatusCard />
      <CalorieCard />
      {last && <WinsCard input={input} />}
      <TipCard />
      {last && <ForecastCard points={points} profile={profile} />}
      <BadgesCard input={input} />
    </section>
  );
}
