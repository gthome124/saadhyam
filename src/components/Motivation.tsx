import { useEffect, useMemo, useState } from 'preact/hooks';
import { getLocal, getProfile, listFasts, listMeals, listWeights, setLocal } from '../db/repo';
import { badges, newMilestones, wins, type MotivationInput } from '../domain/motivation';
import { computeTrend } from '../domain/trend';
import { tipFor } from '../data/tips';
import { confetti } from '../lib/confetti';
import { dayKey } from '../lib/date';
import { useLive } from '../lib/hooks';

/** Loads everything the motivation rules need. */
export function useMotivationInput(): MotivationInput | undefined {
  const weights = useLive(listWeights);
  const meals = useLive(listMeals);
  const fasts = useLive(listFasts);
  const profile = useLive(getProfile);
  return useMemo(() => {
    if (!weights || !meals || !fasts || !profile) return undefined;
    return { points: computeTrend(weights), weights, meals, fasts, profile };
  }, [weights, meals, fasts, profile]);
}

export function WinsCard({ input }: { input: MotivationInput }) {
  const list = wins(input).slice(0, 4);
  return (
    <div class="card" aria-label="Your wins">
      <h2>Your wins</h2>
      {list.length === 0 ? (
        <p class="muted small">Log a few days and your wins show up here.</p>
      ) : (
        <ul class="list" aria-label="Wins">
          {list.map((w) => (
            <li key={w.id}><span aria-hidden="true">{w.emoji}</span><span class="grow">{w.text}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TipCard() {
  return (
    <div class="card" aria-label="Tip of the day">
      <div class="muted small">Tip of the day</div>
      <p style={{ margin: '4px 0 0' }} data-testid="tip">💡 {tipFor(dayKey())}</p>
    </div>
  );
}

export function BadgesCard({ input }: { input: MotivationInput }) {
  const list = badges(input);
  const on = list.filter((b) => b.unlocked).length;
  return (
    <div class="card" aria-label="Badges">
      <h2>Badges <span class="muted small">{on} of {list.length}</span></h2>
      <div class="badge-grid">
        {list.map((b) => (
          <div key={b.id} class={b.unlocked ? 'badge' : 'badge locked'} title={b.desc} data-testid={b.unlocked ? 'badge-on' : 'badge-off'}>
            <span class="emoji" aria-hidden="true">{b.emoji}</span>
            {b.name}
            <span class="sr-only">{b.unlocked ? ' (earned)' : ' (locked)'}: {b.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Celebrates new badges and milestones once per device. The first run only records what's
 * already earned, so importing a backup doesn't fire a dozen celebrations.
 */
export function Celebrations({ input }: { input: MotivationInput }) {
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const seen = await getLocal<string[] | undefined>('seenBadges', undefined);
      const celebrated = await getLocal<number[]>('celebratedMilestones', []);
      const earned = badges(input).filter((b) => b.unlocked);
      const fresh = seen ? earned.filter((b) => !seen.includes(b.id)) : [];
      const reached = newMilestones(input, celebrated);
      const firstRun = seen === undefined;
      await setLocal('seenBadges', earned.map((b) => b.id));
      await setLocal('celebratedMilestones', [...celebrated, ...reached]);
      if (cancelled || firstRun) return;

      const parts: string[] = [];
      const goal = input.profile.goalLb;
      if (reached.length) {
        const best = reached[reached.length - 1];
        parts.push(best === goal ? `🏁 You reached your goal of ${best} lb!` : `🎉 Milestone reached: ${best} lb!`);
      }
      if (fresh.length === 1) parts.push(`New badge: ${fresh[0].emoji} ${fresh[0].name}`);
      else if (fresh.length > 1) parts.push(`${fresh.length} new badges earned`);
      if (parts.length) {
        setMessage(parts.join(' · '));
        confetti();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [input]);

  if (!message) return null;
  return (
    <div class="banner" role="status" aria-live="polite" data-testid="celebration">
      <div class="row spread">
        <strong class="grow">{message}</strong>
        <button class="link" onClick={() => setMessage(undefined)} aria-label="Dismiss">✕</button>
      </div>
    </div>
  );
}
