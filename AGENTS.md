# AGENTS.md — Foundry conventions

Engineering guide for **Foundry**, Abhijit Bansal's portfolio website (one 3D tree grown from the repos' weekly history, shared via LinkedIn), for humans and AI agents. [`CLAUDE.md`](./CLAUDE.md) imports this file. Overview: [`README.md`](./README.md).

## Project decisions

| Decision | Value | Notes |
|---|---|---|
| Stack | **Locked: Astro (static output) + TypeScript. One 3D runtime: `three`, for the tree only** (2026-12-23; reverses the 2026-10-06 "no 3D runtime" lock). The home climb and the framed stages on every other page (`TreeStage.astro`) share it. It loads as a lazy chunk after first paint and must always have the build-time SVG poster behind it. All other UI is dependency-free build-time SVG/TS string builders (see `src/lib/tree/sprig.ts`, `harness-svg*.ts`). No client framework unless a component is genuinely stateful and interactive. | **Scoped exception (2026-07-14):** React + `@astrojs/react`, for `src/components/harness/RoutingCard.tsx` only (`client:visible`). More React must meet the same bar: hand-rolled vanilla JS would cost more than the dependency. |
| Content source | `PROJECTS.md` is the inventory of record for project pages | Regenerate with a `gh repo list` sweep when repos change |
| Private repos on the site | Curated descriptions and status only. **Never code, secrets, or repo internals.** | Reviewed before publish. **Scoped exception (2026-07-14):** the `/harness/` page's Paper section and easter egg quote internals of the private `cubby` repo (size, doc structure, policy text) on purpose, as a case study. User-approved; that approval is this page's review. |
| Deploy | **Locked: GitHub Pages, custom domain** (`abhijitbansal.com`, via `public/CNAME`) | Static `astro build` output, no server runtime |

## Design → build model routing

> **Current tier mapping (edit me, not the rules):** planner/design tier = **Fable/Opus** · executor tier = **Sonnet** · chore tier = **Haiku**.

- **Fable designs; Sonnet builds.** Design work (visual direction, information architecture, stack selection, plans) runs at planner tier. Building a locked design runs at executor tier. Sweeps, digests and checklists run at chore tier.
- **Decide routing when writing the plan.** The plan header sets the default executor tier, tasks tag only divergences, and executors never re-route themselves.

### Which design skill applies here

Skill routing is global (`design-router`). In this repo:

- UI uses House DS `--ds-*` custom properties with inline styles. **No Tailwind, no CSS modules, no hardcoded colour values** (the exceptions are listed under The Tree). A skill that assumes utility classes is the wrong tool.
- Sanctioned set: `impeccable:impeccable`, `apple-design`, and the motion trio (`find-animation-opportunities`, `improve-animations`, `review-animations`). Run `/impeccable:impeccable init` here before impeccable's script-backed routes.

## Agent behavior

- **Surgical changes only.** Touch only what the task needs. Remove what your change orphans; flag older dead code, don't delete it. No speculative abstractions.
- State your assumptions. Raise anything that touches a locked decision, with the competing options; never quietly pick the expedient path.

## Branch & commit strategy

Solo developer, no human co-reviewers.

- **Never commit work to `main`.** Use a short-lived branch, then a PR.
- **One branch and one PR per session**, holding many atomic commits, not a stack of small PRs.
- **Commits are atomic and conventional** (`feat:`, `fix:`, `docs:`, `chore:`, …), one logical change each. No history rewriting.
- **Gates before push:** `npm run build` and `npm test` green; a reviewer pass on the diff (e.g. `/code-review`) with no CRITICAL or HIGH finding open; and `npx npm@10 ci` if `package.json` or `package-lock.json` changed. CI (Node 22) uses npm 10, which rejects lock files that newer local npm accepts, so a passing local `npm ci` is not proof that CI will pass.
- **Multi-phase work** (2+ dependent phases) gets a plan in `docs/plans/` first; its task structure is authoritative.
- Branch-end manual-test checklists go in `.scratch/`.

## Session logs

- Every AI coding session that makes commits logs to **`docs/sessions/`**, one file per session. [`docs/sessions/README.md`](./docs/sessions/README.md) is the index and counter.
- Checkpoint at phase boundaries and at session end with **Achieved / Decisions / Follow-ups / Resume pointer / Models**.
- Read the latest log before resuming stale work.
- Log commits are separate `docs:` commits after the work they describe.
- A decision that binds future sessions is folded into this file. One that lives only in a session log is session-local.

## The Tree (2026-12-23)

The site is one tree (plan: `docs/plans/2026-12-23-the-tree.md`). Code lives in `src/lib/tree/`: `model.ts` (pure, seeded), `season.ts` (colour by date), `climb.ts` (scroll → state), `scene.ts`/`wood.ts`/`shaders.ts` (three.js), `poster.ts` and `sprig.ts` (build-time SVG), `mount.ts` (home climb), `stage.ts` (framed trees on inner pages), `kit.ts` (gestures, hover, theme, GPU loss, shared by both), `loop.ts`, `labels.ts`, `rings.ts`.

- **Every part is data:** height = week, limb = repo, leaf = 100 lines added, leaf colour = season written, berry = merged PR, ground leaves = lines removed. Don't add decoration that looks like data. Weather in the air is the one exception. Never call a leaf a commit: the record has no commits.
- **Every page shows the tree growing.** Updates: a sticky stage that follows the week being read. Telemetry: a grove (`buildGrove`, one tree per repo) and growth rings. Harness: leaves off. Craft: from the ground. 404: a sapling. One WebGL context per page.
- **Only `createLoop` may call `requestAnimationFrame` for a scene**: a second path leaks a loop on every tab switch.
- **No hand placement.** Limb angle comes from order of first appearance. A new allowlisted repo needs no layout work.
- **Two sources, never mixed in one figure:** weekly files give the tree, sprigs and captions; `stats.json` gives per-repo totals, which are floors ("at least").
- **Colour rule:** the interface is sky and ink-blue. Ink = interaction, at rest and on hover (`--ds-accent` is `--ds-text`; hover thickens the underline). All other hue comes from `season.ts`. `--ds-secondary` = heat and peaks only, never a link, focus ring or toggle.
- Interface colour lives in `src/styles/canopy.css` (loads last), tree colour in `season.ts` and `scene.ts`. `tests/unit/palette.test.ts` keeps retired palettes out; `tests/unit/tokens.test.ts` holds AA contrast. Status tokens (`--ds-success/--ds-warning/--ds-danger/--ds-info`) keep the vendored hues. The vendored `src/styles/tokens/*.css` stay unedited.
- **Type is Recursive, self-hosted:** `Recursive Casual` for text and headings (`"CASL" 1` on display), `Recursive Mono` for data. Always set both axes in `font-variation-settings`; each file ignores the other's. No request may leave the site at load (`check-tree.mjs` asserts it).
- **Leaf corner** (`--fy-leaf-corner`, two opposite corners rounded) is the site's one shape, for buttons, tags and panels.
- **Reduced motion, no JS and no WebGL** get one screen with the poster. `data-climb` on `<html>` (set before paint) is the only thing that gives the section its scroll height; `data-stages` does the same job for framed trees.
- Text over the canvas sits on a `--ds-bg` panel, except the arrival copy, which has clear sky behind it.
- **Seven things are hidden on purpose** (`src/lib/secrets.ts` is the list: hints, typed words, finds). Each needs a hint in the footer hunt (`Secrets.astro`), a `found()` call where the effect really happens, and a check in `check-tree.mjs`. Finds live in `sessionStorage` only. Weather and gold are visitor effects: they never change what the data says once dismissed.
- **The saw line** on the home page's trunk fells the tree: `timber.ts` is the timing, `felling.ts` the button and ring panel, `stump.ts` the sawn face, `topple()` in `shaders.ts` the fall. Rings use the same `ringWidths` as `/telemetry/`.
- **`growth.ts` owns how many weeks a framed tree shows.** The slider is written from the goal, never from the lagging week.
- **Machines get their own door:** `/llms.txt` and `/tree.txt` (`src/lib/machine.ts`), built from the same data. They inform and never instruct. The word `heartwood` appears there and nowhere a person would see it. Never link a private repo's source in them.
- **The Monday job needs nothing from a new page if the page reads `data/weekly/`.** `scripts/weekly/check_build.mjs` (run by the job and by CI) fails when the week did not reach the site; extend it when a new page shows weekly data.
- After touching the tree: `npm run build && node scripts/dev/check-tree.mjs`, then look at `node scripts/dev/shoot-tree.mjs`. `public/og-image.png` is a capture of the arrival screen; retake it with `node scripts/dev/shoot-og.mjs` when that screen changes.
- **Rewriting `/harness/` freezes the old one first.** Copy its changed sections to `src/components/harness/archive/<year-month>/`, give it a page at `/harness/<year-month>/` marked Archived, and keep its figure facts as their own edition in `src/lib/harness-editions.ts`. Never edit a frozen edition's facts. Measure every number on the page again.
- Console `%c` styles (`eggs.ts`, `harness-hatch.ts`) and `public/favicon.svg` carry literal hex; they can't read CSS vars.
- **Tokens are set everywhere.** `canopy.css` sets every token at `html:root[data-theme]` and on each `.brand-*` class, so overlays outside a `.brand-*` wrapper no longer inherit the Paperix fallback.

## SVG figures & fullscreen/modal overlays

Two CSS traps (full detail in `src/styles/global.css`, near `.harness-fs-active`):

- **A `viewBox`-only `<svg>` has no intrinsic size.** `width:auto`, or a percentage `max-width`/`max-height`, inside a shrink-to-fit parent collapses both to 0×0. Give the wrapper a definite width (px or viewport units) and keep the svg at `width:100%;height:auto`.
- **`transform:scale()` does not reflow.** Scaling only the `<svg>` overlaps the text after it; scale the whole card.

## Telemetry data: the archive is a ratchet, not a snapshot

`scripts/stats/parse_sessions.py` sees only the ~30 days of Claude Code transcripts still on disk, so **every number it computes is a sliding window**. `data/stats-archive.json` accretes them, per day and per repo, with per-field `max` (two exceptions are commented in the script). A value never shrinks, because a smaller one only means transcripts were purged. The archive is what makes "everything since May 1st 2026" true.

- **A repo never leaves the ledger once it has earned a row.**
- **Per-repo numbers are a floor, not a total:** the largest window ever observed. Site-wide totals and daily series are all-time. Never present a per-repo figure as an exact all-time count.
- **`orca-local` is a card, never a limb.** It's a local-only fork of someone else's app (stablyai/orca). Its transcript volume would dominate the tree, and the ratchet would make that permanent. `tests/unit/allowlist.test.ts` pins it off `PROJECTS_ALLOWLIST`. `home-assistant` is deliberately unlisted (2026-10-10).
- **Coming-soon, private, deliberately general blurbs:** `jarvis`, `job-finder`, `pandorras_box`, `ghostlap`, `pdm-loop`. `smokejumper` and `steadyhand` went public on GitHub and became active cards on 2026-12-23.
- **Some repos have a public site but a private repo** (`cubby`, `doc-scan`, `floorprint`, `purix`, `beast_explainer`): link the site, never the source, which 404s for visitors. `tests/unit/projects.test.ts` pins this.
- Claude Code encodes `_` as `-` in transcript dir names, so `repo_from_dirname` matches the dashed form.
- **The allowlist is enforced twice on purpose,** when merging into the archive and again when writing `data/stats.json`. The public file must not depend on a clean archive, and a removed repo must really disappear.

## Higgsfield / generative design assets

- **Design-time only.** The shipped site never calls generative APIs at runtime.
- Raw output goes to gitignored `.assets-inbox/`. Commit only curated finals, compressed for web (no multi-MB hero images); committed images live in `public/`.
- MCP: the hosted Higgsfield server is in `.mcp.json`. Sign in with OAuth (`/mcp` in Claude Code); no API key goes in the repo or env. Generations cost credits.

## Security & content rules

- No secrets in the repo, ever (`.env` is gitignored).
- The site describes private projects. **Review every private-project blurb before publish:** no internal URLs, credentials or business-sensitive detail.
- **The day job is title only (2026-11-06, owner's call):** "Director of Software Engineering, responsible for a range of global applications". No employer name and no team-size or scale figures anywhere on the site, and it stays plain fact, never a pitch. `/craft/` keeps manager as a comparison, not biography. Copy makes no factual claim about when the work happens (no "evenings", no "on my own time"); "by night" stays only as a figure of speech.
- No analytics/telemetry beyond privacy-respecting basics if ever added. Decide explicitly and record it here.
