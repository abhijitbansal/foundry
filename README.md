# Foundry

Personal portfolio website for **Abhijit Bansal** — the place where all my projects are forged and shown. Live at [abhijitbansal.com](https://abhijitbansal.com).

## Vision

A visually distinctive site — one 3D tree, grown from the repos' own weekly history — that:

- **Showcases every project** — public and private — with current status, a short story of what it is, and links (repo, live site, App Store where applicable). Private projects show curated information, not their code.
- **Shows expertise** — the domains I build in: iOS apps (Swift 6 / SwiftUI), AI agent tooling, CLI tools, web.
- **Is the link I share** — on LinkedIn and elsewhere, one URL that tells the whole story.
- **Is not a template portfolio** — height is time, a limb is a project, a leaf is 100 lines added in the colour of its season, a berry is a merged pull request. Scrolling grows it from a sapling.

## Current state

**Live.** Astro (static output) + TypeScript, deployed to GitHub Pages on a custom domain. The tree is three.js, on every page, loaded after first paint; a build-time SVG of the same model (`/tree.svg`) is the poster and the whole picture for no-JS, no-WebGL and reduced motion. Everything else is dependency-free build-time SVG/TS, except one React island on the harness page (see [AGENTS.md](./AGENTS.md)'s Stack row). Fonts are self-hosted.

Pages:

- `/` — the tree and its climb, how to read it, all projects (from [PROJECTS.md](./PROJECTS.md)) with a sprig each, notes, the numbers in one line.
- `/telemetry/` — a 3D grove with one tree per project, growth rings, and full telemetry (parsed from local Claude Code session logs) and the per-project ledger.
- `/craft/` — the craft essay.
- `/updates/` — weekly digest archive beside a live tree that grows to the week being read, newest-first, generated every Monday by `scripts/weekly/run_weekly.sh` (setup and moving machines: `scripts/weekly/README.md`; stage-by-stage detail: `docs/automation/weekly-pipeline.md`).
- `/llms.txt` and `/tree.txt` — the site and the tree as plain text, for AI crawlers.
- `/harness/` — a showcase of the Claude Code harness that runs this repo (and, as a case study, the private `cubby` repo): routing, hook lifecycle, dev-tracker, the CLAUDE.md/AGENTS.md story, the enabled arsenal, the December 2026 cut and the advice behind it, and the session relay. Has its own three-layer easter egg for anyone (human or agent) who reads the page source.
- `/harness/2026-12/` — the same page as it stood on 2026-12-23, archived.

Session-log history of how the site got built lives in `docs/sessions/` (index: `docs/sessions/README.md`).

## Repo map

| File | Purpose |
|---|---|
| [PROJECTS.md](./PROJECTS.md) | Inventory of all my repos — status + what each one is. Source material for the site's project pages. |
| [AGENTS.md](./AGENTS.md) | Engineering conventions for humans and AI agents — model routing (Fable designs, Sonnet builds), workflow, session logs, locked stack/deploy decisions. |
| `src/pages/` | Astro routes — one file per page. |
| `src/components/` | Page sections and reusable UI, organized by feature (e.g. `src/components/harness/`). |
| `src/lib/` | Build-time logic: SVG generators, stats/telemetry parsing, theme, easter-egg runtime. |
| `data/` | Generated/committed data snapshots (`stats.json`, `weekly/*.json`) consumed at build time. |
| `docs/design/handoff/` | Design-reference material (HTML/JSX mockups) each feature was built against — kept for provenance, not shipped. |
| `docs/sessions/` | One markdown file per AI coding session that made commits — what shipped, why, and where to resume. |
| `docs/plans/` | Multi-phase implementation plans written before larger features. |
| `docs/automation/` | How the scheduled jobs (weekly digest) work and how to debug them. |
| `.scratch/` | Gitignored working area for generated artifacts (test checklists, etc.). |

## Local development

```sh
npm install
npm run dev       # dev server with HMR
npm run build     # static build to dist/
npm run preview   # serve the built output locally
npm test          # vitest unit tests (tests/unit/)
node scripts/dev/check-tree.mjs   # exercise the built tree in Chrome
node scripts/dev/shoot-tree.mjs   # screenshots of every page, both themes
```

## Process

Solo dev, no co-reviewers — see [AGENTS.md](./AGENTS.md) for the full engineering playbook: branch/commit strategy, model-tier routing for AI-assisted work, and the session-log convention.
