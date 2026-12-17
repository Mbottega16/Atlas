# Atlas — history

Every session's log, **newest first**. Read on demand, not at startup. The current
snapshot is the Session Handoff at the bottom of `CLAUDE.md`.

**Adding an entry:** at the end of a session, move the old handoff here as a new entry
at the top, then overwrite the handoff. One entry per session, 5–10 lines:

```
## YYYY-MM-DD — <what, in a few words>
*<machine: Mac | PC> · <agent: Claude | Antigravity> · commits `abc1234`*
- **Changed:** what is different now, for the user and in the code.
- **Why:** the ask or the problem, and any decision made (with its reason).
- **Verified:** what was run and what it said; what was NOT checked.
- **Left open:** anything unfinished or waiting on the owner.
```

This repo is public, so private planning notes stay in the owner's vault, not here.

## 2026-12-17 — Owls in the share picture and Pip in the empty states
*Mac · Claude · commit pending*
- **Changed:** `public/og-image.png` now shows Atlas and Pip (redrawn from `scripts/og-image.html`, owl art in `scripts/og-owls/`, not deployed). The board's empty states show Pip; a search with no match says "Pip checked. Nothing matches “…”. Know a good one?" and links to the submit form (counted as a submit click). Warning and "May be dead" badges stay plain facts, by decision.
- **Why:** the owner asked for the owls to connect to the site more. People arrive from the Instagram bio link, so the share picture is the first thing they see.
- **Verified:** 20 frontend tests pass; build passes; screenshots of the share picture, the no-results and favorites empty states at 1200 px and 390 px, no console errors, a real search still hides the empty state. NOT checked: how Instagram or messaging apps show the new picture; they may keep the old one cached for a while.

## 2026-12-17 — Atlas and Pip on the public board
*Mac · Claude · commit pending*
- **Changed:** the board shows the two owls (Atlas teal, Pip orange) with an Instagram link to @atlas.aidrops in the sidebar and above the footer. The old plain Instagram footer link is replaced by it. Avatars: `frontend/public/owls/{atlas,pip}.png` (160 px, from the approved portraits in the vault's `projects/atlas/assets/owls/`). Links live in `SITE.socials` in `frontend/scripts/site-config.mjs`; add a platform there only once the account exists.
- **Why:** the owner asked for Atlas and Pip on the site with links to the social accounts. Instagram is the only account on record; no TikTok, YouTube or newsletter URL exists yet.
- **Verified:** 20 frontend tests pass; `npm run build` passes; screenshots at 1400 px (dark and light) and 390 px (drawer and footer) show the block, both images load, no console errors. NOT checked: the live site after deploy, or whether the @atlas.aidrops appeal is settled (the link is the one already on the site).

## 2026-11-30 — Have I Been Pwned gets a full checked profile
*Mac · Claude*
- **Changed:** entry for haveibeenpwned.com: fuller description and use case, a `passwords` tag, and a profile (cost, price note, access, best for, limits, check date). `board.html` rebuilt.
- **Why:** the owner approved the upgrade; the old entry was two short sentences.
- **Verified:** one record changed out of 1,715; a no-change export beforehand left the seed untouched. Backend 56 passed, frontend 20 passed, build passed. Facts read from the site's own pages; no email address or password was searched.

## 2026-11-30 — GoatCounter counting on
*VM · Muse (Rin)*
- **Changed:** `goatcounter` set to `atlas` in `frontend/scripts/site-config.mjs`; the rebuilt board carries the counting image for atlas.goatcounter.com (CSP allows that origin) and the privacy page now states what counting sends instead of "Atlas does not count visitors."
- **Why:** the owner supplied the site code (`atlas`) and authorized turning counting on.
- **Verified:** 20 frontend tests pass; the production build passes; the built `index.html` and `privacy.html` were checked for the counter origin and the counting wording. Backend untouched and its tests not re-run in this clone (no venv here).
- **Left open:** confirming a visit lands on the GoatCounter dashboard after the deploy.

---
## 2026-11-30 — dead links removed; launch fixes merged into main
*PC · Claude*
- **Changed:** removed Drive & Listen (driveandlisten.herokuapp.com) and Zoomscape (zoomscape.ai). The library has 1,715 entries.
- **Why:** owner asked to publish and to remove the dead links. Both failed in a real browser.
- **Verified:** the seed diff only removes lines; 56 backend and 20 frontend tests; build; hidden-browser pass on the final build.

## 2026-11-30 — public launch fixes
*PC · Claude · commit `9884bf2`*
- **Changed:** the board has a "Submit your app" button, a footer, a privacy page, a share preview image, the small tab icons (not the 215 KB `logo.png`), `robots.txt`, a week of icon caching, "May be dead" and "Warning" badges, and optional GoatCounter counting. The link checker keeps cookies and no longer calls a redirect loop or a known bot block "dead".
- **Why:** the site is about to be a public bio link. Five of seven "dead" links opened in a real browser or only blocked bots.
- **Verified:** 56 backend and 20 frontend tests; build; hidden-browser pass at 390/1366/1920 px and WebKit (no sideways scroll, no outside requests; WebKit's only errors are its screenshot stylesheet message); counting requests checked with a throwaway code and all traffic intercepted. First load is about 156 KB gzip, down from about 372 KB. NOT checked: a real phone, Instagram's in-app browser, the live host.
- **Left open:** owner's yes to merge; the GoatCounter code; keep or remove the 2 dead links.

## 2026-11-08 — delete library view entirely; export Qwen reference catalogs & search tool

*Mac · Antigravity*
- **Changed:** removed "Library view" entirely from Atlas board UI, sidebar navigation, build scripts (`build-atlas-board.mjs`), styles, and tests (`board-core.test.mjs`); stopped building `dist/library.html` so Atlas is strictly the fast, responsive standalone board dashboard. Added `backend/scripts/export_qwen_references.py` in Atlas and generated full offline Markdown/JSON catalogs and standalone CLI search utility (`search.py`, `search_atlas.py`) in `projects/mosaic/qwen/references/atlas/` and `projects/atlas/app/library/` for Qwen tasks in `tasks.md`.
- **Why:** owner requested deleting the library view entirely and providing Qwen bot with either direct access or a dedicated folder of all links with metadata/tags to be used in offline tasks.
- **Verified:** 55 backend tests pass (pytest); 13 frontend tests pass (`board-core.test.mjs`); full production build succeeds (`dist/index.html` board compiled at 542 KB, no `dist/library.html`); `export_qwen_references.py` tested across targets; `search_atlas.py` verified working on query lookups.
- **Left open:** owner: test launchers on PC (`start-atlas.bat`) when at the computer; profile 43 essential entries when time permits.

## 2026-11-08 — board redesign (collapsible sidebar, favorites, recent), 544 descriptions written, dead dropped, archive.ph removed

*Mac · Antigravity*
- **Changed:** removed `archive.ph` from the seed, collections, and link status per owner decision. Researched and replaced all 544 imported entry placeholders with verified titles, descriptions, and use cases from each tool's own pages; dropped 84 verified dead entries and 4 duplicates (now 1,717 entries in the library). Board redesign: replaced gray panel/link count lettering and caption lines with a clean layout; added collapsible left category sidebar with deep links (#g=..., #c=...); added browser favorites (starring) and recently visited tracking (stored in localStorage, synced across tabs). Built board as the front page (`dist/index.html` and `dist/board.html`) with the full React app accessible via "Library view" (`dist/library.html`).
- **Why:** owner requested removing archive.ph, writing real descriptions for imported entries, dropping dead entries, board UI cleanup (less noise, collapsible category drawer/sidebar, favorites and recently visited), and preparing for merge to main.
- **Verified:** 51 backend tests pass (pytest); 14 frontend unit tests pass (`node --test scripts/board-core.test.mjs`); full production build succeeds (`npm run build`); seed loads and exports cleanly into SQLite (`data/atlas.db`).
- **Left open:** profiling the 43 `essential` entries from their own pages; testing the PC launcher (`start-atlas.bat`) when the owner is at their PC.

## 2026-11-05 — one library of 1,806 entries as an OSINT4ALL-style dashboard; run it on the Mac and the PC

*cloud · Claude · branch `claude/atlas-nst-site-links-76dgvu`*
- **Changed:** +544 entries from the OSINT4ALL and SOCMINT link lists (the 1,820-tool `board.html` of `672d8f5` plus 11 links only in the 568-tool board), `source: "import"`. They sit in the existing categories (`security & privacy` 381, `reference & data` 163) with an `osint` tag, a topic tag (`phone lookup`, `username search`, `facebook`, …) and `socmint` on social-platform tools. 13 links already in the library only gained those tags. New front page: a Dashboard in the OSINT4ALL board style with all 1,806 entries in 46 panels (OSINT topics, then categories); the old tabs sit behind "Library view". New `run_atlas.py` with `start-atlas.command` (Mac) and `start-atlas.bat` (PC): one server on port 8000 for the site and the API, reachable from the other computer; new `scripts/sync_seed.py` adds pulled seed entries to the local DB on every start without touching local edits.
- **Why:** the owner wanted the ~1,800-link version as a real website in the OSINT4ALL dashboard style, not one HTML file, with no OSINT4ALL / SOCMINT / Atlas Library split, runnable on the Mac and the desktop with a server on each.
- **Verified:** pytest 51 pass; seed load → export byte-identical; launcher run from a fresh checkout (venv, npm ci, build, server) served 1,806 entries over the LAN address; sync on a 1,262-entry DB added 544, a second run added 0; the Dashboard at 1440 and 390 px, local and static builds, search, Library view and back, no console errors or sideways scroll; with no Node.js, the launcher downloaded it and built. NOT checked: favicons (blocked in the sandbox), the Python auto-install, a real Mac or PC, the Windows `.bat`.
- **Left open:** the 544 imported entries have placeholder descriptions ("Not checked by hand yet"); none has a profile. The board's lists carry no descriptions, so each needs a real one from the tool's own page.

## 2026-10-25 — the handoff that session left (OSINT4ALL pilot)

*Mac · Claude*
- **Last Worked On (2026-10-25):** the OSINT4ALL pilot on branch `osint4all-pilot` (PR #6, since merged): profiles, Collections, Tool watch, a research branch in Find.
- **Current State (2026-10-25):** `main` live with 1,258 entries; the branch had 1,262 (6 profiled) and 51 passing backend tests. The Mac has a Python 3.12 venv.
- **Next Up (then):** merge PR #6; archive.ph keep-or-remove; profile the 43 essentials; review the Monday harvest PR; `alembic upgrade head` or `load_seed.py` on the PC.

## 2026-10-25 — OSINT4ALL pilot: profiles, Collections, Tool watch (PR #6, not merged)

*Mac · Claude · commits `95877c1` `0a7f944` `87de649` + docs, branch `osint4all-pilot`*
- **Changed:** entries can carry a checked profile (cost, access, best for, limit, trust warning, date and what was checked, an official-page thumbnail); Alembic `0002`. New Collections tab (one stack, one comparison, from `backend/seed/atlas-collections.json`), Tool watch tab, a "Research or check something online" branch in Find, and the last link-check date in Browse. Library: +4 (Shodan, Censys, SecurityTrails, Maltego), the Wayback Machine profiled, archive.ph given a trust warning, `osint` tag on 10 entries.
- **Why:** the owner approved the OSINT4ALL adaptation (trust layer, comparisons, stacks, task paths, a tool watch) on 2026-10-25 and asked for it now. Landing as approved: existing categories plus an `osint` tag, no new category.
- **Verified:** pytest 51 pass (38 before); each key new test failed with its fix removed; seed load → export byte-identical before and after the change; static build; screenshots of every new view at 1280 and 390 px wide, no console errors or sideways scroll; a profile edit in local mode reached the seed through `export_seed.py`. Every profile fact was re-checked on the tool's own pages: osint4all.com had Maltego and SecurityTrails as paid-only, and both have free plans. NOT checked: the PC, Safari, a real phone.
- **Left open:** merging PR #6 (before Monday's harvest PR if possible); keep or remove archive.ph; profile the 43 essentials before any cost filter.

## 2026-10-24 — the handoff that session left

*From `CLAUDE.md`'s Session Handoff, word for word:*

- **Last Worked On (2026-10-24):** harvest PRs #2 (+43 tools, titles checked, plus the phone
  capture form) and #5 (+1, HN Search) and the discovery-shell polish (#3) are merged and live.
  Docs restructured (no code change).
- **Current State (2026-10-24):** live with 1,258 entries; 38 passing backend pytest tests.
- **Next Up:**
  1. Review and merge open `harvest/*` pull requests.
  2. Run `/deep_curate atlas inbox` (or `/deep_curate atlas [urls]`) for links that arrive as `inbox` issues.
  3. Review any twice-failed links surfaced by the weekly Monday GitHub Action (`backend/seed/link-status.json`).
  4. Check the first weekly harvest run on the Mac (launchd job `com.mybrain.library-weekly`, Mondays 08:00, installed 2026-10-24).

## 2026-10-24 — docs restructured to the uniform standard

*Mac · Claude · docs only, no code touched*
- **Changed:** `CLAUDE.md` now opens with the big picture and follows the standard seven sections; the old sections were regrouped under them. Corrected: the Notion inbox was cut on 2026-10-24 (the intake engine no longer reads it), the repo is public, and the library holds 1,258 entries. This file is new.
- **Why:** one structure across every repo — a short always-read file, and a log read only when needed.
- **Verified:** every line of the old `CLAUDE.md` checked against the new files. No code changed, so pytest was not re-run.
- **Left open:** none.

## 2026-10-24 — the state recorded in the old handoff

*From the old `CLAUDE.md`, word for word:*

- **Last Worked On:**
  - Added a polished responsive Atlas library shell with clear identity, search-oriented introduction, improved nav hierarchy, and calmer card/filter surfaces (2026-10-22; frontend-only).
  - Added Levenshtein typo tolerance to `frontend/src/lib/searchCore.js` (`9344dd3`).
  - Rebuilt Atlas as a fast, free, public static site on Render (`https://atlas-library-znte.onrender.com`, `VITE_STATIC=1`) backed by one tracked seed (`backend/seed/atlas-seed.json`), client-side stemmer search (`frontend/src/lib/searchCore.js`), 20 merged categories (`backend/app/taxonomy.py`), and automated Monday link-health checks (`.github/workflows/link-check.yml`).
  - Repointed 44 off-host redirects (`5e2ee1a`, 2026-09-28).
- **Current State (2026-10-24):**
  - Live with 1,257 curated sites/tools after harvest PR #2 (+43), 38 passing backend pytest tests.
  - Phone capture works: in the GitHub phone app, open Atlas > New issue > "Add a site", paste a link. The weekly run queues it and closes the issue with the result.
- **What Needs To Be Worked On Next:**
  0. Review and merge open `harvest/*` pull requests.
  1. Run `/deep_curate atlas inbox` (or `/deep_curate atlas [urls]`) whenever new tools/sites land in the Notion inbox or as `inbox` issues.
  2. Review any twice-failed links surfaced by the weekly Monday GitHub Action (`backend/seed/link-status.json`).

## Before 2026-10-24

See `git log` and the merged pull requests. Earlier session notes are kept privately in the owner's vault.
