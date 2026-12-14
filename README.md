# Personal Life 🕵️

A web quiz game: identify a celebrity from the section headings of their Wikipedia
**“Personal life”** article section. Headings stream in one at a time — answer early
for more points.

**Play:** https://jeffehobbs.github.io/personal-life/

## How to play

- 10 rounds per game. Each round shows the subheadings from one celebrity's
  Wikipedia "Personal life" section, revealed one at a time (~4 seconds apart).
- You get 3 choices, always plausible — decoys come from the same corner of fame.
- Scoring: answering after the 1st heading is worth **5 points**, dropping to
  **1 point** once five headings are showing. Run out of time and you score **0**.
- The article title stays redacted until you answer.
- **Timerless mode** (secondary button on the title screen): the whole section
  appears at once, scrambled, with no timers — every correct answer is worth a
  flat **5 points**.
- Keyboard: press **1**, **2**, or **3** to answer.

## Running locally

Just open `index.html` in a browser — no server or build step required.
(Or serve it: `python3 -m http.server 8000`.)

## PWA / offline play

The game is an installable PWA: `site.webmanifest` plus a `sw.js` service
worker that caches the app and your question set. Service workers require
http(s), so install/offline play works on the
[GitHub Pages URL](https://jeffehobbs.github.io/personal-life/) or when
serving the folder locally — not via `file://`. On phones, use the browser's
"Install" / "Add to Home Screen" option; the installed app then plays fully
offline with the last-synced questions.

## How the data is built

The game ships with a baked-in dataset (`data.js`) and never calls Wikipedia at
runtime. The dataset is rebuilt with build-time scripts:

1. `candidates.mjs`, `candidates2.mjs`, `candidates3.mjs` — curated lists of
   Wikipedia page titles, tagged by category (history, music, film, sports).
2. `node discover.mjs` — discovers more candidates by searching Wikipedia for
   pages whose wikitext contains a "Personal life" heading in a given category
   (`insource:` + `incategory:`), writing `candidates4.mjs`.
3. `node rank-fame.mjs` — ranks discovered candidates by real Wikipedia
   pageviews (last full month) and keeps only the most famous per category.
4. `node fetch-data.mjs candidatesN.mjs raw-dataN.json` — fetches each article's
   rendered HTML from Wikipedia's REST API
   (`https://en.wikipedia.org/api/rest_v1/page/html/{Title}`), extracts the
   "Personal life" section's subheadings, and saves them to JSON. Requests are
   politely spaced (1.5s) with retry/backoff for rate limits.
5. `node curate.mjs` — merges all `raw-data*.json` files, dedupes, filters to
   pages with 2–8 subheadings, and writes the final `data.js`.

## Images

`node build-images.mjs` regenerates everything in `img/` from two master art
files (`splash.png` and `icon.png`; kept outside the repo): the `og:image`
JPG (1200×630), PWA icons (512/192), apple-touch-icon, and favicon. Requires
`npm install` (sharp).

## Data & attribution

Section headings are sourced from [Wikipedia](https://en.wikipedia.org) and are
licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Each round links to the full article. This is a fan-made project and is not
affiliated with the Wikimedia Foundation.