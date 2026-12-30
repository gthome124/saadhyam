import { useState } from 'preact/hooks';
import { updateProfile } from '../db/repo';
import type { Activity, Profile, Sex } from '../db/types';

export const ACTIVITY_LABELS: Record<Activity, string> = {
  sedentary: 'Sedentary (desk job, little exercise)',
  light: 'Light (exercise 1–3 days/week)',
  moderate: 'Moderate (exercise 3–5 days/week)',
  very: 'Very active (hard exercise 6–7 days/week)',
  extra: 'Extra active (physical job plus training)',
};

interface Props {
  profile: Profile;
  firstWeightLb?: number;
  submitLabel?: string;
  onSaved?: () => void;
}

const num = (s: string) => (s.trim() === '' ? undefined : Number(s));

export function ProfileForm({ profile, firstWeightLb, submitLabel = 'Save profile', onSaved }: Props) {
  const [ft, setFt] = useState(profile.heightIn ? String(Math.floor(profile.heightIn / 12)) : '');
  const [inch, setInch] = useState(profile.heightIn ? String(Math.round((profile.heightIn % 12) * 10) / 10) : '');
  const [age, setAge] = useState(profile.age ? String(profile.age) : '');
  const [sex, setSex] = useState<Sex | ''>(profile.sex ?? '');
  const [activity, setActivity] = useState<Activity>(profile.activity ?? 'light');
  const [startLb, setStartLb] = useState(String(profile.startLb ?? firstWeightLb ?? ''));
  const [goalLb, setGoalLb] = useState(profile.goalLb ? String(profile.goalLb) : '');
  const [weekly, setWeekly] = useState(String(profile.weeklyLossLb ?? 1));
  const [step, setStep] = useState(String(profile.milestoneStep ?? 5));
  const [custom, setCustom] = useState((profile.customMilestones ?? []).join(', '));
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function submit(e: Event) {
    e.preventDefault();
    setError('');
    const f = num(ft) ?? 0;
    const i = num(inch) ?? 0;
    const heightIn = f * 12 + i || undefined;
    const customList = custom
      .split(/[,\s]+/)
      .map(Number)
      .filter((n) => Number.isFinite(n) && n > 0);
    const patch: Partial<Profile> = {
      heightIn,
      age: num(age),
      sex: sex || undefined,
      activity,
      startLb: num(startLb),
      goalLb: num(goalLb),
      weeklyLossLb: num(weekly),
      milestoneStep: num(step) ?? 5,
      customMilestones: customList.length ? customList : undefined,
    };
    if (heightIn !== undefined && (heightIn < 36 || heightIn > 96)) return setError('Height should be between 3 ft and 8 ft.');
    if (patch.age !== undefined && (patch.age < 13 || patch.age > 110)) return setError('Age should be between 13 and 110.');
    if (patch.goalLb !== undefined && (patch.goalLb < 50 || patch.goalLb > 1000)) return setError('Goal weight looks wrong.');
    await updateProfile(patch);
    setMsg('Saved');
    setTimeout(() => setMsg(''), 2000);
    onSaved?.();
  }

  return (
    <form class="card" onSubmit={submit} aria-label="Profile and goals">
      <h2>Profile and goals</h2>
      <div class="row">
        <div class="field grow">
          <label for="p-ft">Height (ft)</label>
          <input id="p-ft" type="number" inputMode="numeric" min="3" max="8" value={ft} onInput={(e) => setFt((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field grow">
          <label for="p-in">Height (in)</label>
          <input id="p-in" type="number" inputMode="decimal" min="0" max="11.9" step="0.5" value={inch} onInput={(e) => setInch((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field grow">
          <label for="p-age">Age</label>
          <input id="p-age" type="number" inputMode="numeric" min="13" max="110" value={age} onInput={(e) => setAge((e.target as HTMLInputElement).value)} />
        </div>
      </div>
      <div class="row">
        <div class="field grow">
          <label for="p-sex">Sex (for the calorie formula)</label>
          <select id="p-sex" value={sex} onChange={(e) => setSex((e.target as HTMLSelectElement).value as Sex)}>
            <option value="">Choose…</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>
        <div class="field grow">
          <label for="p-act">Activity level</label>
          <select id="p-act" value={activity} onChange={(e) => setActivity((e.target as HTMLSelectElement).value as Activity)}>
            {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>
      <div class="row">
        <div class="field grow">
          <label for="p-start">Start weight (lb)</label>
          <input id="p-start" type="number" inputMode="decimal" step="0.1" value={startLb} onInput={(e) => setStartLb((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field grow">
          <label for="p-goal">Goal weight (lb)</label>
          <input id="p-goal" type="number" inputMode="decimal" step="0.1" value={goalLb} onInput={(e) => setGoalLb((e.target as HTMLInputElement).value)} />
        </div>
      </div>
      <div class="row">
        <div class="field grow">
          <label for="p-weekly">Target loss per week</label>
          <select id="p-weekly" value={weekly} onChange={(e) => setWeekly((e.target as HTMLSelectElement).value)}>
            <option value="0">Maintain</option>
            <option value="0.5">0.5 lb</option>
            <option value="1">1 lb</option>
            <option value="1.5">1.5 lb</option>
            <option value="2">2 lb</option>
          </select>
        </div>
        <div class="field grow">
          <label for="p-step">Milestone every (lb)</label>
          <input id="p-step" type="number" inputMode="decimal" min="1" max="50" step="0.5" value={step} onInput={(e) => setStep((e.target as HTMLInputElement).value)} />
        </div>
      </div>
      <div class="field">
        <label for="p-custom">Custom milestones (optional, e.g. 199, 189, 175)</label>
        <input id="p-custom" value={custom} onInput={(e) => setCustom((e.target as HTMLInputElement).value)} />
      </div>
      {error && <p class="bad small" role="alert">{error}</p>}
      <div class="row">
        <button type="submit" class="primary">{submitLabel}</button>
        {msg && <span class="good small" role="status">{msg}</span>}
      </div>
    </form>
  );
}
