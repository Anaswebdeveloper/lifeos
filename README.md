# LifeOS

A local-first personal dashboard. One place for your profile, goals, tasks, notes, journal,
calendar, news, weather, and a set of fun widgets — with gamification (XP, streaks, daily
rewards, achievements) to keep daily check-ins satisfying.

**No accounts. No servers. No tracking.** Everything is stored on your device in
`localStorage` + IndexedDB. You can install it offline and it keeps working — the
weather and news panels degrade gracefully to cached content when you're not connected.

## Run it

LifeOS is plain static files. Serve the folder over HTTP (a service worker requires a
`http://` origin, not `file://`):

```powershell
cd LifeOS
python -m http.server 8000
```

Then open http://localhost:8000.

(If you don't have Python: `npx http-server`, `npx serve`, or any static file server pointed
at the `LifeOS` folder works.)

## What's inside

- **Dashboard** — a customizable widget grid. Drag to reorder, resize, add/remove widgets,
  and apply or save presets (Minimal, Productivity, Gaming, Aesthetic, Information Hub,
  Developer, Complete).
- **Profile** — name, birth date, avatar, bio, interests. Drives greetings and personalization.
- **Tasks & Goals** — daily tasks, multi-day goals, and habit streaks.
- **Calendar & Journal** — events plus a daily journal with a mood note.
- **Notes** — quick scratchpad notes.
- **News** — your own feed list. Add a few RSS/JSON headlines you trust; content is cached
  so you can read it offline. Nothing is invented — if a feed can't be reached, you see the
  last cached items or an empty state, never fake headlines.
- **Weather** — current conditions, hourly and 5-day forecast. Location is only requested
  when you ask for it, with manual city search as the default.
- **Fun Zone** — a couple of light interactive widgets to make the space feel like yours.
- **Achievements** — XP, levels, streak milestones, and badges that unlock as you use the app.
- **Favorites** — save the things you keep coming back to.
- **Settings** — appearance (theme, accent color, font, size, roundedness, glass, opacity,
  motion), your XP reward rates, news interests, weather preferences, dashboard layout, and
  full **data export / import / backup**.

## Data & privacy

- All personal data lives in your browser's storage under the `lifeos:` namespace
  (light data in `localStorage`, larger payloads in IndexedDB).
- **Export** downloads a single JSON backup of everything; **Import** restores it.
- **Reset** wipes the app's local data on this device only.
- No analytics, no telemetry, no third-party requests beyond the weather/news providers
  you explicitly enable.

## File map

```
index.html        app shell + nav
manifest.json     install / PWA metadata
css/              style.css (design system) · dashboard.css · responsive.css
js/               storage.js · data.js · profile.js · widgets.js · gamify.js ·
                  weather.js · news.js · tasks.js · calendar.js · features.js ·
                  customization.js · app.js (router + boot)
sw.js             service worker (offline shell + caching)
assets/icons/     install icons
```
