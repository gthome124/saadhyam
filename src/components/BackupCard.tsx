import { useState } from 'preact/hooks';
import { backupFileName, exportBackup, importBackup, parseBackup } from '../domain/backup';
import { getLocal, setLocal } from '../db/repo';
import { useLive } from '../lib/hooks';
import { shareOrDownload } from '../lib/share';
import { DAY_MS } from '../lib/date';

export const BACKUP_NUDGE_DAYS = 7;

export function lastBackupText(ts?: number): string {
  if (!ts) return 'Never backed up';
  const days = Math.floor((Date.now() - ts) / DAY_MS);
  const when = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return `Last backup ${when}`;
}

export function BackupCard() {
  const lastBackup = useLive(() => getLocal<number | undefined>('lastBackupAt', undefined));
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function doExport() {
    setError('');
    const backup = await exportBackup();
    const res = await shareOrDownload(backupFileName(), 'application/json', JSON.stringify(backup));
    if (res !== 'cancelled') {
      await setLocal('lastBackupAt', Date.now());
      setStatus(res === 'shared' ? 'Backup shared.' : 'Backup downloaded.');
    }
  }

  async function doImport(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setError('');
    setStatus('');
    try {
      const r = await importBackup(parseBackup(await file.text()));
      setStatus(`Imported: ${r.added} new, ${r.updated} updated, ${r.unchanged} already up to date.`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div class="card" aria-label="Backup">
      <h2>Backup and transfer</h2>
      <p class="small muted">
        Your data lives only on this device. Export a backup regularly and keep it in iCloud Drive or AirDrop it to your Mac.
        Importing merges by entry, and the most recent edit wins.
      </p>
      <p class="small" data-testid="last-backup">{lastBackupText(lastBackup)}</p>
      <div class="row">
        <button class="primary" onClick={doExport}>Export backup</button>
        <label class="btn" for="import-file">Import backup</label>
        <input id="import-file" class="sr-only" type="file" accept="application/json,.json" onChange={doImport} aria-label="Import backup file" />
      </div>
      {status && <p class="good small" role="status">{status}</p>}
      {error && <p class="bad small" role="alert">{error}</p>}
    </div>
  );
}
