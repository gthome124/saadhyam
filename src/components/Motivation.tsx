import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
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
let checkQueue: Promise<void> = Promise.resolve();
export function Celebrations({ input }: { input: MotivationInput }) {
  const [message, setMessage] = useState<string | undefined>();
  const mounted = useRef(true);
  useEffect(() => () => {
    mounted.current = false;
  }, []);

  useEffect(() => {
    // Runs one check at a time so two quick data changes can't celebrate the same thing twice.
    checkQueue = checkQueue.then(async () => {
      const seen = await getLocal<string[] | undefined>('seenBadges', undefined);
      const celebrated = await getLocal<number[]>('celebratedMilestones', []);
      const earned = badges(input).filter((b) => b.unlocked);
      const hasData = input.weights.length + input.meals.length + input.fasts.length > 0;
      if (!hasData) return;
      // The first time there is data, a lot already earned means it came from a backup: record it quietly.
      const firstRun = seen === undefined && earned.length > 2;
      const fresh = earned.filter((b) => !(seen ?? []).includes(b.id));
      const reached = newMilestones(input, celebrated);
      await setLocal('seenBadges', [...new Set([...(seen ?? []), ...earned.map((b) => b.id)])]);
      await setLocal('celebratedMilestones', [...celebrated, ...reached]);
      if (!mounted.current || firstRun) return;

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
    }).catch((e) => console.error(e));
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
