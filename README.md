# Saadhyam: weight, food and fasting

**Saadhyam (సాధ్యం)** is Telugu and Sanskrit for *possible*: your goal is possible, and you can do it.

A personal web app for iPhone and Mac. Log your weight each day and see a smoothed trend with goal
predictions, log meals with calorie estimates, and run a fasting timer. It works offline after the first
load, and your data stays on your device. There is no server and no account.

## Features

- **Weight trend** (like Happy Scale): daily weigh-ins smoothed with a 10% exponential moving average,
  weekly rate of loss from the last 2–4 weeks, milestones every 5 lb (or your own), predicted dates for
  each milestone and the goal, and your projected weight on the 1st of next month or any date you pick.
- **Food log**: type what you ate ("2 roti, 1 katori dal, salad"). The app splits it into items, finds
  each food in its offline table (about 3,000 USDA foods, about 170 everyday foods and about 300 Indian
  dishes with Indian measures), and shows an itemized estimate for you to confirm or correct. Corrections
  are remembered, and you can save meals as one-tap combos.
- **Calorie target**: Mifflin-St Jeor resting energy × activity level, minus the deficit for your chosen
  weekly loss. Never below 1,500 kcal (men) or 1,200 kcal (women); the app tells you when it held the floor.
- **Fasting** (like Fasty): ring timer, 16:8 / 18:6 / 20:4 / OMAD / custom plans, approximate fasting
  stages, history, streaks and longest fast. Logging a meal can end the running fast.
- **Motivation**: wins from your own data, logging and fasting streaks, badges, milestone celebrations
  and a daily tip. After a gain it points to the trend instead of scolding.
- **Reminders through Calendar**: "Remind me when the fast ends" and a daily weigh-in reminder are
  added as Calendar events with alerts, so they fire even when the app is closed.
- **Optional online lookups**: barcode scanning with Open Food Facts (no key), and AI meal estimates with
  your own free Google Gemini key. The app falls back to the offline estimate without signal.

## Put it on your iPhone (one-time setup)

You need a free GitHub account. Node.js is only needed if you want to change the code.

1. Create a new repository on GitHub, for example `saadhyam`. It can be public or private
   (GitHub Pages on a private repository needs a paid GitHub plan).
2. Push this folder to it:
   ```sh
   git remote add origin https://github.com/<your-user>/saadhyam.git
   git push -u origin main
   ```
3. On GitHub, open the repository's **Settings → Pages** and set **Source** to **GitHub Actions**.
   The included workflow (`.github/workflows/pages.yml`) runs the tests, builds the app and publishes it.
   After a minute or two it's live at `https://<your-user>.github.io/saadhyam/`.
4. On the iPhone, open that address in **Safari**, tap **Share → Add to Home Screen**, and open the app
   from the new icon. It works offline from then on.

Only the app's code is hosted. Your weights, meals and fasts are stored in the browser's database on
each device and are never uploaded.

If you name the repository `<your-user>.github.io`, change `BASE_PATH` in the workflow to `/`.

## Using it on the Mac

Open the same address in Safari or Chrome on the Mac. To see your iPhone data there:

1. On the iPhone: **Settings → Export backup**, then AirDrop the file to the Mac (or save it to iCloud Drive).
2. On the Mac: **Settings → Import backup** and pick the file.

Importing merges entry by entry, and the most recently edited version of each entry wins, so you can import
again later without creating duplicates. Deletions are carried across too.

## Backups

Your data lives only on the device. iOS keeps a Home Screen app's data, but if you delete the app or
clear Safari's website data, the entries are gone. Export a backup now and then; the app reminds you
after 7 days. The backup is a JSON file you can keep in iCloud Drive. Your AI key is never put in a backup.

## Reminders

- **Fast end**: on the Fast tab, open "Remind me when the fast ends" and tap **Add to Calendar**.
- **Daily weigh-in**: in Settings, choose a time and tap **Add daily reminder**. Delete the event in
  Calendar to stop it.

iPhone web apps can't schedule their own notifications without a push server, so the Calendar app does
the reminding. When Calendar shows the event, tap **Add to Calendar** (or **Add All**). If nothing opens
from the Home Screen app, tap **Share file** and choose Calendar or Save to Files, or do it once from the
same page in Safari.

## Online estimates (optional)

- **Barcode**: Food tab → **Scan barcode**. Allow camera access, or type the number under the barcode.
  Data comes from Open Food Facts, and only the barcode number is sent.
- **AI estimate**: get a free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
  (no credit card for the free tier), paste it in **Settings → Online estimates**, then use
  **Look up online** in the calorie check. Only the meal text is sent to Google. On the free tier Google
  may use prompts to improve its products, and free-tier rate limits apply. The model name can be
  changed in Settings if Google retires the default.

The Content-Security-Policy only lets the app contact `world.openfoodfacts.org` and
`generativelanguage.googleapis.com`.

## Updating the app

Change the code, commit, and push to `main`. The workflow redeploys it. The app checks for a new
version when it starts and switches to it on the next launch: close it fully (swipe it away) and reopen it.

## Develop

```sh
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (Vitest)
npx playwright install webkit   # once
npm run e2e          # end-to-end tests in WebKit, Safari's engine, on an iPhone viewport
npm run build        # production build in dist/
npm run foods        # rebuild src/data/usda-foods.json from the USDA download
npm run icons        # regenerate the app icons
SCREENSHOTS=1 npx playwright test screens   # screenshots in test-results/screens/
```

Code layout:

| Path | What it holds |
|---|---|
| `src/domain/` | Pure logic with unit tests: trend, predictions, calorie target, fasting, motivation, backup, .ics |
| `src/food/` | Meal text parser, food matching and calorie calculation |
| `src/data/` | Food tables, tips, and `SOURCES.md` (where the numbers come from) |
| `src/online/` | Open Food Facts and Gemini clients |
| `src/db/` | IndexedDB schema (Dexie) and data access |
| `src/screens/`, `src/components/` | The UI (Preact) |
| `e2e/` | Playwright tests |

## Limits

- Calorie numbers are estimates. Home cooking varies a lot with oil, ghee and portion size; check and
  correct the estimate, and the app learns your versions.
- Fasting stage timings are rough general guides, not medical advice.
- The Gemini request was tested against mocked responses only; it needs a real key to try end to end.
