---
name: fissa-audit
description: Build a Fissa operational audit for a client — map its processes from public sources, score and rank automation opportunities, and produce the interactive bilingual walkthrough page used on the client call. Use when starting, updating, validating or rebuilding a client audit (for example "audit HESTIM", "rebuild the audit page", "add a process to the audit").
---

# Fissa audit

The audit is Fissa's first deliverable for a client. It shows the client how their business
runs, process by process, and where agents or automation would pay off first. The output is one
self-contained web page, presented live on a call, in French and English.

One engine, one data file per client:

| Part | Where | Client-specific? |
|---|---|---|
| Walkthrough page, scoring model, brand | `skills/fissa-audit/` | No |
| Audit data | `projects/<client>/audit/audit-data.json` | Yes |
| Built page (the deliverable) | `projects/<client>/audit/<slug>-audit.html` | Yes, generated |

Never put client facts in the engine. Never edit the built HTML by hand: change the data or
the engine, then rebuild.

## Workflow

1. **Research.** Collect public sources (website, governance pages, social accounts, job posts,
   press). Each becomes an entry in `sources` with `id`, `title`, `url`, `kind` and `accessed` date.
2. **Write the data.** Create `projects/<client>/audit/audit-data.json`. Copy the shape of an
   existing audit (`projects/hestim/audit/audit-data.json`) and replace every value.
3. **Validate.**
   ```bash
   node skills/fissa-audit/validate.mjs projects/<client>/audit/audit-data.json
   ```
   Fix every error. Read the warnings. Check that the printed top 3 makes sense.
4. **Build.**
   ```bash
   node skills/fissa-audit/build.mjs projects/<client>/audit/audit-data.json
   ```
5. **Publish** the built page as a claude.ai artifact with capabilities `{"sample": {}, "downloads": {}}`
   and record its link in `projects/<client>/audit/README.md`. To update a published audit, rebuild
   and publish to the same artifact URL.
6. **Present on the call.** The page opens in *call mode*, which shows only the processes listed in
   `call.validate`. The client sizes each estimate (less / about right / more) and sets priorities.
   Use **Export notes** afterwards to save the call as Markdown into `projects/<client>/docs/`.

## Scenes

Cover · Goals · What we learned · Organisation · Landscape (process map) · Validation ·
Priorities (value/effort matrix and ranking) · Flow & bottlenecks · Top 3 · Next steps.

## Evidence badges

Every number and claim carries a badge. The scoring model discounts value by confidence.

| Badge | Meaning | Weight |
|---|---|---|
| `fact` | Backed by a document or public source (`source` required) | 1.0 |
| `client` | Stated by the client, not yet documented (set during the call) | 0.8 |
| `inferred` | Reasoned from facts | 0.7 |
| `assumed` | Fissa's estimate; give a `reason` | 0.4 |

Never mark something `fact` without a source. What the client confirms on the call becomes
`client`, not `fact`.

## Scoring model (`src/scoring.mjs`)

Per process, value per year in MAD has three components, each discounted by its badge:

- **time** = hours per week × working weeks × loaded hourly cost × automatable share
- **revenue** = margin gained per year (never gross revenue)
- **risk** = expected loss avoided per year

Ranking score = weighted value × feasibility × pain. Feasibility is the mean of five gates
(`data`, `standardised`, `aiFit`, `integration`, `compliance`, each 0–5); any gate at or below
`gateBlockAt` blocks the process. Fissa's own price is deliberately not part of the ranking: it
only sets the effort axis, ROI and payback. A row where less than half the value rests on
fact / client / inferred inputs is an *estimate* and is shown as a range.

`scoring.mjs` is the single source of truth: the page and `validate.mjs` both use it.

## Engine files

| File | Role |
|---|---|
| `src/page.html` | Page skeleton with `{{TITLE}}`, `{{CSS}}`, `{{LOGO_DATA_URI}}`, `{{AUDIT_DATA}}`, `{{SCRIPT}}` |
| `src/theme.css` | Fissa brand tokens (lime #D9FF3F, black, off-white, grey), light and dark |
| `src/walkthrough.css` | Layout and components of every scene |
| `src/scoring.mjs` | Scoring model (ES module; its `export` line is stripped when inlined) |
| `src/app.js` | Page logic: rendering, call mode, edits, AI drafting, notes export |
| `assets/fissa-logo.png`, `assets/fonts/` | Fissa logo and Satoshi fonts, inlined at build |
| `validate.mjs` | Data checks and ranking preview |
| `build.mjs` | Validates, then inlines everything into one HTML file |

## Known limits

- Amounts are always formatted in MAD (`formatMAD`), whatever `meta.currency` says.
- Edits made during the call are stored in the presenter's browser only (`localStorage`), not
  shared between viewers. Export the notes before closing the browser.
- The JetBrains Mono font and GSAP animation library load from the network. Without them the page
  falls back to system fonts and no animation.
