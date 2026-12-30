import { describe, it, expect } from 'vitest';
import { useFreshDb } from '../test/fresh-db';
import { db } from './db';
import {
  activeFast, addMeal, addWeight, deleteWeight, endFast, getProfile, listWeights, mealsForDay,
  savePersonalFood, listPersonalFoods, startFast, updateProfile, updateWeight,
} from './repo';

useFreshDb();

describe('weights', () => {
  it('adds, edits and soft-deletes', async () => {
    const t = new Date(2026, 0, 5, 7, 0).getTime();
    const a = await addWeight(201.36, t);
    expect(a.lb).toBe(201.4);
    expect(a.day).toBe('2026-01-05');

    const b = await updateWeight(a.id, { lb: 200.8, ts: new Date(2026, 0, 6, 7, 0).getTime() });
    expect(b.day).toBe('2026-01-06');
    expect(b.updatedAt).toBeGreaterThan(a.updatedAt);
    expect((await listWeights()).map((w) => w.lb)).toEqual([200.8]);

    await deleteWeight(a.id);
    expect(await listWeights()).toEqual([]);
    // The tombstone stays so a backup import can carry the delete to another device.
    expect((await db.weights.get(a.id))?.deleted).toBe(1);
  });

  it('rejects impossible weights', async () => {
    await expect(addWeight(0)).rejects.toThrow();
    await expect(addWeight(Number.NaN)).rejects.toThrow();
  });

  it('lists in time order', async () => {
    await addWeight(200, 3000);
    await addWeight(202, 1000);
    await addWeight(201, 2000);
    expect((await listWeights()).map((w) => w.lb)).toEqual([202, 201, 200]);
  });
});

describe('fasts, meals, profile and personal foods', () => {
  it('allows one running fast at a time', async () => {
    const f = await startFast(1000, 16, '16:8');
    await expect(startFast(2000, 16, '16:8')).rejects.toThrow();
    expect((await activeFast())?.id).toBe(f.id);
    await endFast(f.id, 5000);
    expect(await activeFast()).toBeUndefined();
    await expect(endFast(f.id, 500)).rejects.toThrow();
  });

  it('stores meals by day', async () => {
    const ts = new Date(2026, 2, 1, 12, 30).getTime();
    await addMeal({ ts, description: '2 roti, dal', kcal: 349.6 });
    const meals = await mealsForDay('2026-03-01');
    expect(meals).toHaveLength(1);
    expect(meals[0].kcal).toBe(350);
  });

  it('merges profile patches', async () => {
    await updateProfile({ goalLb: 180 });
    await updateProfile({ heightIn: 70 });
    expect(await getProfile()).toEqual({ goalLb: 180, heightIn: 70 });
  });

  it('replaces a personal food with the same name', async () => {
    await savePersonalFood({ name: 'Toast', unit: 'slice', kcalPerUnit: 80 });
    await savePersonalFood({ name: 'toast', unit: 'slice', kcalPerUnit: 95 });
    const foods = await listPersonalFoods();
    expect(foods).toHaveLength(1);
    expect(foods[0].kcalPerUnit).toBe(95);
  });
});
