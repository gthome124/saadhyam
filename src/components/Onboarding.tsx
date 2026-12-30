import { ProfileForm } from './ProfileForm';
import { updateProfile } from '../db/repo';
import type { Profile } from '../db/types';

/** First launch: a short welcome and the profile, which the calorie target and predictions need. */
export function Onboarding({ profile }: { profile: Profile }) {
  const finish = () => updateProfile({ onboarded: true });
  return (
    <section aria-label="Welcome">
      <h1>Welcome to Saadhyam</h1>
      <div class="card">
        <p style={{ marginTop: 0 }}>
          <strong>Saadhyam (సాధ్యం)</strong> means <em>possible</em>. Your goal is possible, and you can do it, one day at a time.
        </p>
        <h2>Your weight, food and fasting, in one place</h2>
        <ul class="small">
          <li><strong>Trend, not noise.</strong> Daily weigh-ins are smoothed into a trend line with predictions for your goals.</li>
          <li><strong>Food log.</strong> Type what you ate ("2 roti, 1 katori dal") and confirm the calorie estimate.</li>
          <li><strong>Fasting timer.</strong> 16:8, 18:6, 20:4 or OMAD, with stages, streaks and Calendar reminders.</li>
          <li><strong>Private.</strong> Everything stays on this device and works offline. Back up from Settings.</li>
        </ul>
        <p class="small muted">Tip: in Safari, tap Share, then "Add to Home Screen" to use this like an app.</p>
      </div>
      <ProfileForm profile={profile} submitLabel="Save and start" onSaved={finish} />
      <button class="link" onClick={finish}>Skip for now</button>
    </section>
  );
}
