import { describe, it, expect } from 'vitest';
import { calorieTarget, mifflinStJeor } from './tdee';

describe('Mifflin-St Jeor', () => {
  // Worked examples: 10·kg + 6.25·cm − 5·age + s
  it('matches hand-calculated values', () => {
    expect(mifflinStJeor('male', 80, 180, 30)).toBe(1780); // 800 + 1125 − 150 + 5
    expect(mifflinStJeor('female', 60, 165, 25)).toBeCloseTo(1345.25); // 600 + 1031.25 − 125 − 161
  });
});

describe('calorieTarget', () => {
  it('applies activity and the weekly deficit', () => {
    // 200 lb, 70 in, 40 y male: BMR = 907.18 + 1111.25 − 200 + 5 = 1823.4; × 1.375 = 2507; − 500 = 2007
    const r = calorieTarget({ sex: 'male', age: 40, heightIn: 70, activity: 'light', weeklyLossLb: 1 }, 200);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.bmr).toBe(1823);
    expect(r.value.tdee).toBe(2507);
    expect(r.value.deficit).toBe(500);
    expect(r.value.target).toBe(2007);
    expect(r.value.belowFloor).toBe(false);
  });

  it('never goes below the floor and says so', () => {
    const r = calorieTarget({ sex: 'female', age: 50, heightIn: 62, activity: 'sedentary', weeklyLossLb: 2 }, 140);
    if (!r.ok) throw new Error('expected a target');
    expect(r.value.planned).toBeLessThan(1200);
    expect(r.value.target).toBe(1200);
    expect(r.value.belowFloor).toBe(true);

    const m = calorieTarget({ sex: 'male', age: 60, heightIn: 64, activity: 'sedentary', weeklyLossLb: 2 }, 160);
    if (!m.ok) throw new Error('expected a target');
    expect(m.value.target).toBe(1500);
    expect(m.value.belowFloor).toBe(true);
  });

  it('lists what is missing', () => {
    expect(calorieTarget({ age: 30 }, undefined)).toEqual({ ok: false, missing: ['sex', 'height', 'weight'] });
  });

  it('maintenance has no deficit', () => {
    const r = calorieTarget({ sex: 'male', age: 30, heightIn: 71, activity: 'moderate', weeklyLossLb: 0 }, 180);
    if (!r.ok) throw new Error('expected a target');
    expect(r.value.target).toBe(r.value.tdee);
  });
});
