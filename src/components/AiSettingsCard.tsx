import { useState } from 'preact/hooks';
import { getLocal, setLocal } from '../db/repo';
import { DEFAULT_GEMINI_MODEL } from '../online/ai';
import { useLive } from '../lib/hooks';

export function AiSettingsCard() {
  const savedKey = useLive(() => getLocal<string>('aiKey', ''));
  const savedModel = useLive(() => getLocal<string>('aiModel', DEFAULT_GEMINI_MODEL));
  const [key, setKey] = useState('');
  const [model, setModel] = useState<string | undefined>();
  const [msg, setMsg] = useState('');

  async function save(e: Event) {
    e.preventDefault();
    if (key.trim()) await setLocal('aiKey', key.trim());
    await setLocal('aiModel', (model ?? savedModel ?? DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL);
    setKey('');
    setMsg('Saved on this device.');
  }

  return (
    <form class="card" aria-label="Online estimates" onSubmit={save}>
      <h2>Online estimates (optional)</h2>
      <p class="small">
        The app works fully offline. If you add a free Google Gemini API key, the calorie check gets a
        "Look up online" button that asks Gemini to itemize your meal. Barcode lookups use Open Food Facts and need no key.
      </p>
      <details class="small field">
        <summary>How to get a free Gemini key</summary>
        <ol>
          <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> and sign in with a Google account.</li>
          <li>Tap "Create API key". No credit card is needed for the free tier.</li>
          <li>Copy the key and paste it below.</li>
        </ol>
        <p class="muted">
          Only the meal text you typed is sent to Google, never your weight or history. On the free tier Google may use
          prompts to improve its products, so don't type anything private into meal descriptions. Free-tier limits apply.
        </p>
      </details>
      <p class="small" data-testid="ai-key-status">{savedKey ? `Key saved (ending …${savedKey.slice(-4)})` : 'No key saved'}</p>
      <div class="field">
        <label for="ai-key">Gemini API key</label>
        <input id="ai-key" type="password" autoComplete="off" spellcheck={false} value={key}
          placeholder={savedKey ? 'Enter a new key to replace it' : 'Paste your key'}
          onInput={(e) => setKey((e.target as HTMLInputElement).value)} />
      </div>
      <div class="field">
        <label for="ai-model">Model</label>
        <input id="ai-model" value={model ?? savedModel ?? ''} onInput={(e) => setModel((e.target as HTMLInputElement).value)} />
      </div>
      <p class="small muted">The key is stored only on this device. It is never included in backups.</p>
      <div class="row">
        <button type="submit" class="primary">Save</button>
        {savedKey && (
          <button type="button" class="danger" onClick={async () => { await setLocal('aiKey', ''); setMsg('Key removed.'); }}>Remove key</button>
        )}
        {msg && <span class="small good" role="status">{msg}</span>}
      </div>
    </form>
  );
}
