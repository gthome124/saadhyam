import { db, SYNCED_TABLES, type SyncedTable } from '../db/db';
import type { Synced } from '../db/types';

export const BACKUP_FORMAT = 'weight-app-backup';
export const BACKUP_VERSION = 1;
const MAX_BYTES = 25 * 1024 * 1024;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: number;
  tables: Partial<Record<SyncedTable, Synced[]>>;
}

export interface MergeResult {
  added: number;
  updated: number;
  unchanged: number;
}

/** Decides which incoming records to write: new ids, or a newer updatedAt than ours. */
export function planMerge<T extends Synced>(existing: T[], incoming: T[]): { put: T[]; result: MergeResult } {
  const byId = new Map(existing.map((r) => [r.id, r]));
  const put: T[] = [];
  const result: MergeResult = { added: 0, updated: 0, unchanged: 0 };
  for (const rec of incoming) {
    const cur = byId.get(rec.id);
    if (!cur) {
      result.added++;
      put.push(rec);
      byId.set(rec.id, rec);
    } else if (rec.updatedAt > cur.updatedAt) {
      result.updated++;
      put.push(rec);
      byId.set(rec.id, rec);
    } else {
      result.unchanged++;
    }
  }
  return { put, result };
}

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown) => typeof v === 'string';

// Minimal shape checks so a damaged or foreign file cannot write junk into the database.
const VALID: Record<SyncedTable, (r: Record<string, unknown>) => boolean> = {
  weights: (r) => isNum(r.ts) && isStr(r.day) && isNum(r.lb),
  meals: (r) => isNum(r.ts) && isStr(r.day) && isStr(r.description) && isNum(r.kcal),
  fasts: (r) => isNum(r.start) && (r.end === undefined || isNum(r.end)) && isNum(r.goalHours) && isStr(r.plan),
  settings: () => true,
  personalFoods: (r) => isStr(r.name) && isStr(r.unit) && isNum(r.kcalPerUnit),
  combos: (r) => isStr(r.name) && Array.isArray(r.items) && isNum(r.kcal),
};

export function parseBackup(text: string): Backup {
  if (text.length > MAX_BYTES) throw new Error('This file is too large to be a backup.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a valid backup (not JSON).');
  }
  const b = data as Partial<Backup>;
  if (!b || b.format !== BACKUP_FORMAT || typeof b.tables !== 'object' || b.tables === null) {
    throw new Error('This file is not a Saadhyam backup.');
  }
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of the app. Update the app first.');
  }
  const tables: Backup['tables'] = {};
  for (const name of SYNCED_TABLES) {
    const rows = (b.tables as Record<string, unknown>)[name];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new Error(`Backup table "${name}" is damaged.`);
    tables[name] = rows.filter(
      (r): r is Synced =>
        !!r && typeof r === 'object' && isStr((r as Synced).id) && isNum((r as Synced).updatedAt) &&
        VALID[name](r as Record<string, unknown>),
    );
  }
  return { format: BACKUP_FORMAT, version: b.version, exportedAt: Number(b.exportedAt) || 0, tables };
}

export async function exportBackup(): Promise<Backup> {
  const tables: Backup['tables'] = {};
  for (const name of SYNCED_TABLES) {
    tables[name] = (await db.table(name).toArray()) as Synced[];
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: Date.now(), tables };
}

export async function importBackup(backup: Backup): Promise<MergeResult> {
  const total: MergeResult = { added: 0, updated: 0, unchanged: 0 };
  await db.transaction('rw', SYNCED_TABLES.map((t) => db.table(t)), async () => {
    for (const name of SYNCED_TABLES) {
      const incoming = backup.tables[name];
      if (!incoming?.length) continue;
      const table = db.table(name);
      const existing = (await table.bulkGet(incoming.map((r) => r.id))).filter(Boolean) as Synced[];
      const { put, result } = planMerge(existing, incoming);
      if (put.length) await table.bulkPut(put);
      total.added += result.added;
      total.updated += result.updated;
      total.unchanged += result.unchanged;
    }
  });
  return total;
}

export function backupFileName(ts = Date.now()) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `saadhyam-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}
