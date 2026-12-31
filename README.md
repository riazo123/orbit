# Orbit 2027

Offline personal planner. Yearly goals → milestones → dated daily actions → check-offs, with a week view, calendar, trackers, ledger, journal and vision board.

- **Stack:** plain HTML, CSS, ES modules. No build step, no dependencies, no framework.
- **Storage:** `localStorage` under the key `orbit.v1`. Everything is JSON.
- **Network:** none. No fonts, no CDNs, no analytics, no AI.
- **Routines:** nothing personal ships in the app. Import your own routine privately on
  the Tracker tab — `{ "groups": [ { "group": "Morning", "items": ["Drink 2L water"] } ] }`.
  It is stored only in your browser and never uploaded. Imports add missing items only.
- **Motion:** ring count-ups, easing progress bars, staggered card entrance, gold
  spark bursts on completion, hover lift, pulsing focus timer. All of it disabled
  automatically under `prefers-reduced-motion`.
- **Locale:** UK dates shown as dd/mm/yyyy internally ISO `YYYY-MM-DD`; money in GBP.
- **Weeks:** 53 Monday–Sunday ranges for 2027, clipped to the calendar year —
  week 1 = Fri 01/01 – Sun 03/01, week 53 = Mon 27/12 – Fri 31/12.

## Run it

```bash
python3 -m http.server 8080     # then open http://localhost:8080
```

Opening `index.html` directly with `file://` works too; the service worker
(installable offline PWA) only registers over http/https.

## Test

```bash
node tests/core.test.mjs        # 24 assertions, no framework
node tests/ui.spec.mjs          # 39 browser checks (needs a local server + Playwright)
node tests/anim.mjs             # 13 animation checks
```

## Files

| File | Purpose |
|---|---|
| `index.html` | shell + nav |
| `style.css` | midnight-blue/gold theme |
| `js/core.js` | dates, weeks, state, progress, backup — pure, no DOM |
| `js/ui.js` | render helpers |
| `js/views.js` | the nine screens |
| `js/app.js` | state, routing, events, timer, import/export |
| `sw.js` | offline cache |
| `tests/core.test.mjs` | logic tests |

## Backup / restore

Settings → *Download backup* writes `orbit-2027-backup-YYYY-MM-DD.json`.
Restore that file on any other device to move your data. That is the whole
sync story by design — no server, no account.

## Licence

MIT. See `CREDITS.md` for the MIT projects that informed the design.
