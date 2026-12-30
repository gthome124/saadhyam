import { ProfileForm } from '../components/ProfileForm';
import { BackupCard } from '../components/BackupCard';
import { MyFoodsCard } from '../components/MyFoodsCard';
import { getProfile, listWeights } from '../db/repo';
import { useLive } from '../lib/hooks';

export function SettingsScreen() {
  const profile = useLive(getProfile);
  const weights = useLive(listWeights);

  return (
    <section>
      <h1>Settings</h1>
      {profile && weights && <ProfileForm profile={profile} firstWeightLb={weights[0]?.lb} />}
      <BackupCard />
      <MyFoodsCard />
    </section>
  );
}
