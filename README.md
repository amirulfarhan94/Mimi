# Mimi 💕

A sweet little PWA made for Sayang — daily diary, expense tracker and duit kutu groups in one app.

Every time the app opens, the dashboard greets her with:

> **Hi Sayang ❤️**
> What would you like to do today?

…with today's 💌 love letter from Hubby right below it.

## Features

- **💌 Mimi Love Letter** — a daily note from Hubby on the dashboard. Tap the card to read today's one letter — it changes by itself every day — with special letters on **2 April** (Mimi's birthday 🎂), **10 October** (Hubby's birthday 🎂) and **30 November** (anniversary 💍).
- **🔔 Reminders** — push notifications at 8:00 am for today's to-dos, kutu payments and your kutu turn, plus timed to-dos at their time and a daily weigh-in reminder (needs the small free server in [`push-worker/`](push-worker/README.md)).
- **📔 Diary** — daily entries with a mood, search, and a writing streak.
- **✅ To-do** — quick add, Today / Upcoming / All views, custom lists with emoji (🏠 Home, 🛒 Shopping, 💼 Work, 💕 Personal…), due date & time, ★ important, and **repeating tasks** (daily, weekly, monthly or every X days — ticking one creates the next).
- **⚖️ Weight** — one weigh-in a day (kg, 1 decimal, optional note), a trend chart (7D / 30D / 3M / All) with a 7-day average, week / month / since-start changes, lowest & highest, editable history. Extras: a **goal** with a progress bar and optional target date, **BMI** (Malaysian cut-offs) once your height is set, a daily **weigh-in reminder** (only on days not yet logged; no numbers are sent) and **gentle mode** (on by default: soft colours and kind words, no red for small ups).
- **💸 Expenses** — expenses & income by category, month navigation, category breakdown and monthly balance. Add your own categories (🎵 TikTok is there already) right from the record form or under **Categories** — rename, change the emoji or delete them any time; built-in ones always stay.
- **🤝 Duit kutu** — manage many groups at once: **weekly**, **every 10 days**, **monthly**, or any custom interval.
  - Set the turn order (or 🎲 shuffle), tick **Me** on your slot(s) — more than one is fine.
  - Automatic round schedule with dates & recipients, per-member payment ticks, overdue rounds flagged ⚠️.
  - Ticking your own payment adds a Kutu expense; receiving your pot adds Kutu income.
- **🏠 Dashboard** — today's to-dos (tick them right there), today's weight with a sparkline, spent today / this month, balance, 7-day chart, upcoming kutu, your next payout, today's diary.

## PWA

- Installable (Android/Chrome: *Install app*; iPhone/Safari: *Share → Add to Home Screen*).
- Works **offline** — the app shell, icons and fonts are all cached by the service worker.
- "Lilac Glass" look: frosted glass cards over soft lilac & pink light, always dark; mobile-first, app shortcuts.

## Love letters

The 365 daily letters and the special-date messages are bundled with the app (they work offline and never leave the device):

- `js/data/loveLetters.js` — 365 letters, day 1 = 1 January … day 365 = 31 December. Edit any `text` directly.
- `js/data/specialLetters.js` — birthdays & anniversary. Each occasion has a `messages` list; add more messages and the app shows one of them per year (rotating). `signature: null` hides the "— Hubby" sign-off. The sign-off name is `SIGNATURE` in `js/data/loveLetters.js`.
- `js/data/letterOverrides.js` — pick a different letter for one exact date, e.g. `'2026-09-26': 2`. Every other day is unaffected; special dates still win.
- `scripts/import-love-letters.py <workbook.xlsx>` — regenerate both files from the review workbook (`pip install openpyxl`).

How a date picks its letter (`js/loveLetter.js`): special dates first; otherwise the day of the year on a non-leap calendar (so 1 March is always #60 and 31 December #365). 29 February gets a stable "bonus" letter chosen from the year. After editing letters, bump `VERSION` in `sw.js`.

## Data

All data stays **on the device** (localStorage) — no server, no account.
Use **Settings → Export JSON** for regular backups and **Import JSON** to restore or move to a new phone.

## Run locally

No build step — plain static files (HTML, CSS, ES modules).

```bash
npx serve .          # or: python3 -m http.server 8080
```

Service workers need `localhost` or HTTPS.

### Deploy

Upload this folder to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).
All paths are relative, so it also works from a sub-folder (e.g. `username.github.io/Mimi/`).

> Whenever you change app files, bump `VERSION` in `sw.js` so installed copies pick up the update.
> The new version installs itself in the background: the app shows *"A new version is available — Reload"*,
> and the next time it is opened it is already up to date.

## Structure

```
index.html              app shell
manifest.webmanifest    PWA manifest
sw.js                   service worker (offline cache)
css/style.css           styles (Lilac Glass theme, always dark)
fonts/                  Quicksand + Dancing Script (SIL OFL)
js/app.js               hash router, navigation, FAB, SW updates
js/store.js             localStorage store + backup
js/kutu.js              kutu logic: round schedule, status, payments
js/todo.js              to-do logic: sorting, repeating tasks, lists
js/categories.js        expense categories: built-in + your own
js/weight.js            weight logic: stats, 7-day average, goal, BMI
js/reminders.js         push reminders: builds the list, syncs with push-worker/
js/loveLetter.js        love letter logic: date → letter, special dates
js/data/                bundled love letters (daily + special dates)
scripts/                import-love-letters.py (workbook → js/data)
js/views/*.js           Dashboard, Diary, To-do, Weight, Expenses, Kutu, Settings, Love Letter card & popup
icons/                  app icons generated from the Mimi logo (any + maskable + Apple)
```
