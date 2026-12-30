import 'fake-indexeddb/auto';
import { beforeEach } from 'vitest';
import { WeightDB, useDatabase } from '../db/db';

let n = 0;

/** Gives every test its own empty database. */
export function useFreshDb() {
  beforeEach(async () => {
    const next = new WeightDB(`test-${Date.now()}-${n++}`);
    await next.open();
    useDatabase(next);
  });
}
