import type { Activity, Profile, Sex } from '../db/types';

export const LB_TO_KG = 0.45359237;
export const IN_TO_CM = 2.54;
export const KCAL_PER_LB = 3500;

export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

/** Commonly used minimum daily intake without medical supervision. */
export const FLOOR_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

/** Mifflin-St Jeor resting energy: 10·kg + 6.25·cm − 5·age + 5 (men) or − 161 (women). */
export function mifflinStJeor(sex: Sex, kg: number, cm: number, age: number): number {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161);
}

export interface CalorieTarget {
  bmr: number;
  tdee: number;
  deficit: number;
  planned: number; // tdee − deficit, before the floor
  target: number; // what the app uses (never below the floor)
  floor: number;
  belowFloor: boolean;
}

export type TargetResult = { ok: true; value: CalorieTarget } | { ok: false; missing: string[] };

export function calorieTarget(profile: Profile, weightLb: number | undefined): TargetResult {
  const missing: string[] = [];
  if (!profile.sex) missing.push('sex');
  if (!profile.age) missing.push('age');
  if (!profile.heightIn) missing.push('height');
  if (!weightLb) missing.push('weight');
  if (missing.length) return { ok: false, missing };

  const sex = profile.sex!;
  const bmr = mifflinStJeor(sex, weightLb! * LB_TO_KG, profile.heightIn! * IN_TO_CM, profile.age!);
  const tdee = bmr * ACTIVITY_FACTORS[profile.activity ?? 'sedentary'];
  const deficit = ((profile.weeklyLossLb ?? 1) * KCAL_PER_LB) / 7;
  const planned = tdee - deficit;
  const floor = FLOOR_KCAL[sex];
  return {
    ok: true,
    value: {
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      deficit: Math.round(deficit),
      planned: Math.round(planned),
      target: Math.round(Math.max(planned, floor)),
      floor,
      belowFloor: planned < floor,
    },
  };
}
