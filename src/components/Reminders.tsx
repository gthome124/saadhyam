import { useState } from 'preact/hooks';
import { fastEndEvent, weighInEvent } from '../domain/ics';
import { getSetting, setSetting } from '../db/repo';
import { addDays, dayKey } from '../lib/date';
import { useLive } from '../lib/hooks';
import { download, shareOrDownload } from '../lib/share';
import type { Fast } from '../db/types';

const IOS_HELP =
  'On iPhone, choose "Add to Calendar" (or "Add All") when Calendar shows the event. If nothing opens from the Home Screen app, ' +
  'tap "Share file" and pick Calendar or Save to Files, then open the file. Opening this page in Safari also works.';

function CalendarButtons({ name, ics, label }: { name: string; ics: () => string; label: string }) {
  const [done, setDone] = useState('');
  return (
    <div>
      <div class="row">
        <button type="button" class="primary" onClick={() => { download(name, 'text/calendar', ics()); setDone('Calendar file opened.'); }}>
          📅 {label}
        </button>
        <button type="button" onClick={async () => {
          const r = await shareOrDownload(name, 'text/calendar', ics());
          if (r !== 'cancelled') setDone('Calendar file shared.');
        }}>Share file</button>
      </div>
      {done && <p class="small good" role="status">{done}</p>}
    </div>
  );
}

export function FastReminder({ fast }: { fast: Fast }) {
  return (
    <details class="small" style={{ marginTop: '8px' }}>
      <summary>Remind me when the fast ends</summary>
      <p class="muted">Adds an event with an alert to your Calendar at the end of this fast. Calendar alerts work even when the app is closed.</p>
      <CalendarButtons name="fast-complete.ics" label="Add to Calendar" ics={() => fastEndEvent(fast)} />
      <p class="muted">{IOS_HELP}</p>
    </details>
  );
}

export function WeighInReminderCard() {
  const saved = useLive(() => getSetting<string>('weighInTime', '07:00'));
  const [time, setTime] = useState<string | undefined>();
  const value = time ?? saved ?? '07:00';
  return (
    <div class="card" aria-label="Reminders">
      <h2>Daily weigh-in reminder</h2>
      <p class="small muted">Adds a repeating daily event with an alert to your Calendar. There's no server, so the Calendar app does the reminding.</p>
      <div class="field">
        <label for="weigh-time">Time</label>
        <input id="weigh-time" type="time" value={value} onInput={(e) => {
          const v = (e.target as HTMLInputElement).value;
          setTime(v);
          if (v) void setSetting('weighInTime', v);
        }} />
      </div>
      <CalendarButtons name="daily-weigh-in.ics" label="Add daily reminder" ics={() => weighInEvent(addDays(dayKey(), 1), value)} />
      <p class="small muted">{IOS_HELP} To stop the reminder, delete the event in Calendar.</p>
    </div>
  );
}
