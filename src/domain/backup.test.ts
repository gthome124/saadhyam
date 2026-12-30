import { describe, it, expect } from 'vitest';
import { useFreshDb } from '../test/fresh-db';
import { exportBackup, importBackup, parseBackup, planMerge } from './backup';
import { addWeight, deleteWeight, listWeights, setLocal, updateProfile, getProfile } from '../db/repo';
import { db } from '../db/db';

useFreshDb();

describe('planMerge', () => {
  const a = { id: 'a', updatedAt: 10 };
  it('adds new records', () => {
    const { put, result } = planMerge([], [a]);
    expect(put).toEqual([a]);
    expect(result).toEqual({ added: 1, updated: 0, unchanged: 0 });
  });
  it('keeps the newer of two conflicting records', () => {
    expect(planMerge([{ ...a, updatedAt: 20 }], [a]).put).toEqual([]);
    const newer = { ...a, updatedAt: 30 };
    expect(planMerge([{ ...a, updatedAt: 20 }], [newer]).put).toEqual([newer]);
  });
  it('carries deletions as newer tombstones', () => {
    const tomb = { ...a, updatedAt: 11, deleted: 1 as const };
    expect(planMerge([a], [tomb]).put).toEqual([tomb]);
  });
});

describe('parseBackup', () => {
  it('rejects files that are not backups', () => {
    expect(() => parseBackup('nope')).toThrow(/not JSON/);
    expect(() => parseBackup('{"hello":1}')).toThrow(/not a Saadhyam backup/);
    expect(() => parseBackup('{"format":"weight-app-backup","version":99,"tables":{}}')).toThrow(/newer version/);
  });
  it('drops malformed rows', () => {
    const b = parseBackup(
      JSON.stringify({
        format: 'weight-app-backup',
        version: 1,
        tables: { weights: [{ id: 'x', updatedAt: 1, ts: 1, day: '2026-01-01', lb: 200 }, { id: 'y', lb: 'heavy' }] },
      }),
    );
    expect(b.tables.weights).toHaveLength(1);
  });
});

describe('export and import', () => {
  it('round-trips, includes deletions, and never exports device-only values', async () => {
    const w1 = await addWeight(200, 1000);
    await addWeight(199, 2000);
    await updateProfile({ goalLb: 180 });
    await setLocal('aiKey', 'secret-key-123');
    const backup = await exportBackup();
    expect(JSON.stringify(backup)).not.toContain('secret-key-123');

    // Simulate the Mac: an empty database receives the file.
    await db.delete();
    await db.open();
    const res = await importBackup(parseBackup(JSON.stringify(backup)));
    expect(res.added).toBe(3);
    expect((await listWeights()).map((w) => w.lb)).toEqual([200, 199]);
    expect((await getProfile()).goalLb).toBe(180);

    // A later delete on the phone reaches the Mac with the next import.
    await deleteWeight(w1.id);
    const tomb = (await db.weights.get(w1.id))!;
    const second = { ...backup, tables: { weights: [tomb] } };
    await db.weights.put({ ...tomb, deleted: undefined, updatedAt: tomb.updatedAt - 1 });
    const r2 = await importBackup(second);
    expect(r2.updated).toBe(1);
    expect((await listWeights()).map((w) => w.lb)).toEqual([199]);

    // Importing the same file again changes nothing.
    const r3 = await importBackup(second);
    expect(r3).toEqual({ added: 0, updated: 0, unchanged: 1 });
  });
});
