# BECE Prep Zone – project handoff (v1.15.0)

Paste this file (or its contents) at the start of a new chat, together with the zip, so work continues without the GES Promotion app.

## What it is
Exam-prep app for Ghana JHS 1/2/3 (Basic 7/8/9) learners, run by one teacher/admin.
- Live: https://becepreps-bs789.mojtettehgml.workers.dev
- Repo (public): github.com/mojtettehgml-promo/BECEPreps_Bs789 – Cloudflare Workers Builds deploys on every commit.
- Cloudflare Worker `becepreps-bs789`, D1 database `bece-prep-zone` (binding DB), static files in `public/`, API at `/api` (`run_worker_first:["/api"]`).
- Secrets (set in Cloudflare, never in chat): ADMIN_USERNAME, ADMIN_PASSWORD, PASSWORD_VAULT_KEY.
- The GES Trainer / GES Promotion app (repo Otchie-s-Trainer) is a SEPARATE project. Do not mix them.

## Layout
- `src/core.mjs` – all server actions (`if (action === "...")`), `src/d1store.mjs` – D1 key/value store (`kv(k,v)`, `list({prefix,values})`, `deletePrefix`), `src/worker.js` – entry.
- `client/js1..js6.js`, `client/style.css` → run `python3 client/build.py` to produce `public/index.html` (always re-run after client edits).
- `public/sw.js` service worker (offline shell), `public/_headers` (CSP etc.), `public/figs/*.json` lesson figures, `public/vendor/` mammoth + pdf.js, `public/logo.webp`, `public/icons/`.
- Tests: `npm test` (test_kids.mjs + test_d1.mjs). Local run: create `.dev.vars` (ADMIN_USERNAME, ADMIN_PASSWORD, PASSWORD_VAULT_KEY), `npx wrangler dev --port 8799 --local`; reset with `rm -rf .wrangler/state`.
- Bundle check: `npx wrangler deploy --dry-run --outdir /tmp/dr | grep -i gzip` (currently about 2274 KiB gz; free limit about 3 MB).
- D1 free plan allows about 50 queries per request: avoid per-row gets; use `store.list({prefix,values:true})` / `vals(prefix)` and `deletePrefix`.

## Features shipped (by version)
1.8 Computing JHS1-3 lessons; 1.8.1 admin lesson tree; 1.9 admin reader + page editor; 1.10 logo, Kente themes, activity log, learner progress views, one sign-up request per phone/device; 1.11 drag-and-drop ordering of lessons/topics.
1.12 Exams tab: Paper 1 (MCQ from Word/PDF/text, name as typed, answer key under each question or Answers list, time allowed, "Exam questions" in general practice); Paper 2 written papers (`asg` type 'paper': sections/questions/parts/marks parsed from Word/PDF, model answers, Ga keypad); homework from any Word/PDF (typed and/or photo answers); notices (banner, pop-up, counts on Homework and Exams tabs).
1.12.1 timed papers (server clock; questions hidden until Start; locked at zero until hand-in; read-only review after; Paper 1 timer + "Check every question"). 1.12.2 admin "Working now" panel with countdowns.
1.13 admin Storage tab (clear photos only, auto clean-up 14-90 days after marking), learner script download/print, smaller photos. 1.13.1 marking tools (✔ ✘ buttons, 0.5 steps, per-question colours, pen/highlighter/tick/cross/note on pages, tick totals).
1.14.0 up to 40 pages per hand-in + adding pages after marking (marks kept, NEW flag), lazy page loading, fixed bottom score bar with source switch (questions / ticks / both), saved marking drafts (server + device), offline mode (IndexedDB saved copies + outbox queue + service worker; "Save lessons for offline use"; admin "Save these scripts for offline marking"), thinner pen-width ticks.
1.15.0 games: Play tab, daily goal + streak savers, 25 badges, topic crowns (50/70/90%), combos (best run per lesson, max +6), daily challenge (server-marked, 2 stars each), weekly leaderboard (top 10 per year + own rank, Monday reset, 300/day cap), 4 renamable houses, teacher Games tab with missions. Fixed Subject challenge crash (undefined `ordered`). `boot()` now at the end of js6.js (last file).

## Data model (KV keys)
`asg:<id>` assignment (type homework|paper, level, minutes, mode, showScheme, max, nq...), `asgb:<id>` blocks+scheme, `sub:<u>:<aid>` submission meta, `subp:<u>:<aid>:<i>` page JPEG data URL, `suba:` typed answers, `anno:<u>:<aid>` page marks, `draft:<aid>:<u>` marking draft, `astart:<u>:<aid>` timed start, `pstart:<u>` Paper 1 live, `seen:<u>` notices, `cfg:photoKeep`, games: `lb:<u>` weekly score card (written on saveState: wk, ws, s, ms), `gamecfg` (lb, houses, dc, hn), `mis:<id>` missions, `dcq:<date>:<level>` daily challenge set; user record `house` 0-3; progress adds `days[k].s` (stars that day), `cb` combo bonus per lesson, `dc` daily results (server-written only), `badges`, `mb` mission badges, `ms` mission progress, `goal`, counters `fx` `xn` `gn` `cbx`, streak `f` savers / `g` / `gd` / `used`, lessons `lesson:<id>` (exam papers `ex-<level>-<subject>-<slug>-NN`), index `lidx`.

## How the user uploads updates
Only changed files go in an update zip (never `wrangler.jsonc` or `.dev.vars`). User uploads to GitHub in batches of at most 100 files, waits for the Cloudflare build to show Success, presses "➕ Add the built-in lessons" in admin Settings only when new built-in lessons were added, and everyone presses Ctrl+F5.
Packaging pattern: copy changed files to `/tmp/pk/vXXX/` keeping folders, zip, send with SendUserFile with plain upload steps.

## User preferences
Professional, no guessing, check accuracy; JHS curriculum (Basic 7/8/9: Mathematics, Science, Computing, later Ga); do not over-summarise notes; ask before executing risky commands; never take passwords/tokens in chat (guide the user to set them in Cloudflare).

## Open items
- Stars and badges are counted on the learner's device (as before v1.15); the server keeps the best of each device and caps leaderboard stars at 300 a day, and daily-challenge marks are server-only.
- `listUsers` and `exportAll` still read each learner one by one (2 queries per learner); on the Workers Free plan (50 queries per request) the Learners tab may fail above about 24 learners. Could switch to `vals()`.
- Ga subject lessons not started. Science/Computing written tasks lack model answers.
- Paper 1 timer is client-side only (Paper 2 and homework timers are server-enforced).
- Photos live in D1 (500 MB free limit): consider R2 if many learners; watch the Storage tab.
- Paper parser built on the general BECE layout; ask the user for a real Science/Computing/Ga Paper 1 and 2 if a file misparses.
- Play Store wrapper later. Confirm Maths seeding completed (v1.7.1).
- Could add: "View/edit questions" button for uploaded Paper 1 papers in admin.
