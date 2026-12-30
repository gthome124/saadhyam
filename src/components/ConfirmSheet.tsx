import { useEffect, useRef, useState } from 'preact/hooks';
import { recompute, totalKcal } from '../food/estimate';
import { estimate, rememberCorrections, toRows, type SheetRow } from '../food/service';

interface Props {
  rows: SheetRow[];
  title?: string;
  onConfirm: (rows: SheetRow[], total: number) => void;
  onCancel: () => void;
  onLookupOnline?: () => void;
  lookupBusy?: boolean;
  notice?: string;
}

const CONF_LABEL = { high: '', medium: 'check', low: 'unsure', none: 'not found' } as const;

export function ConfirmSheet({ rows: initial, title = 'Confirm calories', onConfirm, onCancel, onLookupOnline, lookupBusy, notice }: Props) {
  const [rows, setRows] = useState(initial);
  const [remember, setRemember] = useState(true);
  const [extra, setExtra] = useState('');
  const sheet = useRef<HTMLDivElement>(null);
  const total = totalKcal(rows);

  useEffect(() => {
    sheet.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const update = (key: string, fn: (r: SheetRow) => SheetRow) => setRows((rs) => rs.map((r) => (r.key === key ? fn(r) : r)));

  async function addExtra() {
    if (!extra.trim()) return;
    const more = toRows(await estimate(extra));
    setRows((rs) => [...rs, ...more]);
    setExtra('');
  }

  async function confirm() {
    if (remember) await rememberCorrections(rows);
    onConfirm(rows, total);
  }

  return (
    <div class="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={sheet}>
        <h2>{title}</h2>
        <p class="small muted">Estimates from typical portions. Check each line and fix anything that looks off.</p>
        {notice && <p class="small warn" role="status" data-testid="sheet-notice">{notice}</p>}
        <table class="items" aria-label="Estimated items">
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} data-testid="estimate-row">
                <td>
                  <div class="small muted">{r.text}</div>
                  <select
                    aria-label={`Food for "${r.text}"`}
                    value={r.food?.id ?? ''}
                    onChange={(e) => {
                      const id = (e.target as HTMLSelectElement).value;
                      update(r.key, (row) => ({ ...recompute(row, row.alternatives.find((f) => f.id === id)), key: row.key, edited: false, originalFoodId: row.originalFoodId }));
                    }}
                  >
                    {r.alternatives.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}{f.source === 'personal' ? ' (mine)' : ''}</option>
                    ))}
                    <option value="">Not listed: I'll type calories</option>
                  </select>
                  <div class="small">
                    <input
                      aria-label={`Quantity for "${r.text}"`}
                      type="number" inputMode="decimal" min="0" step="0.25" value={r.qty}
                      style={{ width: '72px', display: 'inline-block' }}
                      onInput={(e) => {
                        const q = Number((e.target as HTMLInputElement).value);
                        if (!Number.isFinite(q) || q < 0) return;
                        update(r.key, (row) => (row.food && !row.edited ? { ...recompute(row, row.food, q), key: row.key, edited: false, originalFoodId: row.originalFoodId } : { ...row, qty: q }));
                      }}
                    />{' '}
                    <span class="muted">{r.portion.replace(/^[\d.]+\s*(×\s*)?/, '')}</span>
                    {CONF_LABEL[r.confidence] && <span class="warn"> · {CONF_LABEL[r.confidence]}</span>}
                    {r.note && <div class="muted">{r.note}</div>}
                  </div>
                </td>
                <td style={{ width: '92px' }}>
                  <input
                    aria-label={`Calories for "${r.text}"`}
                    type="number" inputMode="numeric" min="0" value={r.kcal}
                    onInput={(e) => update(r.key, (row) => ({ ...row, kcal: Number((e.target as HTMLInputElement).value) || 0, edited: true }))}
                  />
                </td>
                <td style={{ width: '36px' }}>
                  <button type="button" class="link danger" aria-label={`Remove "${r.text}"`} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div class="row" style={{ marginTop: '8px' }}>
          <input class="grow" aria-label="Add another item" placeholder="Add item, e.g. 1 tsp ghee" value={extra}
            onInput={(e) => setExtra((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addExtra())} />
          <button type="button" onClick={addExtra}>Add</button>
        </div>
        <p class="big" data-testid="estimate-total" style={{ margin: '12px 0 4px' }}>{total.toLocaleString()} kcal</p>
        <label class="check field">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember((e.target as HTMLInputElement).checked)} />
          Remember my changes for next time
        </label>
        {onLookupOnline && (
          <button type="button" class="link" disabled={lookupBusy} onClick={onLookupOnline}>
            {lookupBusy ? 'Looking up online…' : '🌐 Look up online for a better estimate'}
          </button>
        )}
        <div class="row" style={{ marginTop: '8px' }}>
          <button type="button" class="primary grow" onClick={confirm}>Use {total.toLocaleString()} kcal</button>
          <button type="button" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
