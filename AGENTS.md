# AGENTS.md — Foundry conventions

Engineering guide for **Foundry** (Abhijit Bansal's portfolio website), for human contributors and AI coding agents. [`CLAUDE.md`](./CLAUDE.md) imports this file so Claude Code always loads it. User-facing overview: [`README.md`](./README.md).

Foundry is a personal portfolio site (one 3D tree grown from the repos' weekly history): every project (public + private) with status, story, and links; expertise areas; shared via LinkedIn. Process and model-routing rules below are ported from the Cubby repo's battle-tested AGENTS.md (Part 2 — portable engineering process) and adapted for a website project.

---

## Project decisions

| Decision | Value | Notes |
|---|---|---|
| Stack | **Locked: Astro (static output) + TypeScript. One 3D runtime: `three`, for the tree only** (2026-12-23, the Tree redesign; reverses the 2026-10-06 "no 3D runtime" lock). The home climb and the framed stages on every other page (`TreeStage.astro`) share it. It loads as a lazy chunk after first paint and must always have the build-time SVG poster behind it. Default for all other UI: dependency-free build-time SVG/TS string builders (see `src/lib/tree/sprig.ts`, `harness-svg*.ts`) — no client framework unless a component is genuinely stateful and interactive. | **Scoped exception (2026-07-14):** React + `@astrojs/react` are a real dependency for the harness page's one interactive figure (`src/components/harness/RoutingCard.tsx`, `client:visible`) — every other component on the site, including that page's other four figures, stays dependency-free. Don't reach for React elsewhere without the same bar: hand-rolled vanilla JS would cost more than the dependency. |
| Content source | `PROJECTS.md` is the inventory of record for project pages | Regenerate via `gh repo list` sweep when repos change |
| Private repos on the site | Curated descriptions + status only — **never code, secrets, or repo internals** | Reviewed before publish. **Scoped exception (2026-07-14):** the `/harness/` page's Paper section + easter egg quote verbatim internals of the private `cubby` repo (size, doc structure, policy text) as its deliberate subject — a public case study of Cubby's own engineering harness, not an incidental leak. User-approved; the "reviewed before publish" checkpoint for this page specifically. |
| Design assets | Generative exploration via **Higgsfield MCP** (see below); curated finals committed under `assets/` | Raw generations stay in gitignored `.assets-inbox/` |
| Deploy | **Locked: GitHub Pages, custom domain** (`abhijitbansal.com`, via `public/CNAME`) | Static `astro build` output, no server runtime |

## Design → build model routing

The core lesson imported from Cubby: **route by tier, decide routing at plan time, never let both knobs (model + effort) inherit implicitly.**

> **Current tier mapping (edit me, not the rules):** planner/design tier = **Fable/Opus** · executor tier = **Sonnet** · chore tier = **Haiku**.

- **Fable designs; Sonnet builds.** All design work — visual direction, information architecture, 3D concept, stack selection, plan authoring, adversarial review/judging — runs at planner tier, high–xhigh effort. Implementation of a locked design runs at executor tier, medium–high. Inventory sweeps, digests, checklist generation run at chore tier, low.
- **Routing is decided at plan-writing time, task-by-task.** Plan header declares the default executor tier; tasks tag only divergences. Executors never re-route themselves.
- **Escalation is orchestrator-owned, effort before tier:** escalate when the identical diagnostic survives two materially different fix strategies, on a framework-level anomaly, or when a task turns out to amend a locked decision. Bump effort one step first, then tier. Log both with cause.
- **Never dispatch with both knobs implicit** — an unset knob inherits the orchestrator's top-tier/high-effort, pure waste on mechanical work.
- **Caching etiquette:** subagents don't share the session prompt cache — anchor `file:line`, never re-paste repo code; continue warm agents via SendMessage instead of respawning; schema every data-returning dispatch.

### Which design skill applies here

Skill routing is global (`design-router`); this is what that router resolves to **in this repo**.

- UI here uses House DS `--ds-*` custom properties with inline styles — **no Tailwind, no CSS modules, no hardcoded color values**. Any skill that assumes utility classes is the wrong tool.
- **`design-taste-frontend` and `high-end-visual-design` are not eligible in this repo.** Both assume React/Next + Tailwind. Foundry carries React only as the narrowly scoped `RoutingCard.tsx` exception and has no Tailwind, so the router's `React AND Tailwind` gate correctly excludes them — React alone is not the signal.
- Sanctioned set here: `impeccable:impeccable`, `redesign-existing-projects`, `apple-design`, and the motion trio (`find-animation-opportunities`, `improve-animations`, `review-animations`).
- `impeccable:impeccable` needs `/impeccable:impeccable init` run in this repo before its **script-backed** routes work (critique/audit/planning don't run `context.mjs` and need no init). The plugin ships no `commands/` directory, so `/impeccable init` is not a valid invocation.
- Skill routing composes with the model-tier routing above; it does not replace it. Design still runs at planner tier, implementation at executor tier.

## Orchestration modes

Pick the cheapest mode that fits the task shape — escalate the mode, not by default:

| Mode | When |
|---|---|
| **Solo** | Single-file fixes, conversational turns, copy tweaks |
| **Single agent dispatch** | One bounded delegation: a search, a focused review, a doc lookup |
| **Workflow** | Deterministic fan-out over a known work-list (e.g. per-repo inventory sweep); find→verify pipelines; schema-validated aggregation |
| **Agent team** | Long-lived roles needing cross-talk across phases |

A standing ultracode/session directive authorizes orchestration; it does not mandate the heaviest mode. Verification-heavy work (audits, reviews, research) defaults to Workflow with adversarial verify.

## Agent behavior

- **Surgical changes only.** Touch only what the task requires — no drive-by reformatting or restructuring. If your change orphans an import/variable/helper, remove it; pre-existing dead code gets flagged, not deleted.
- **Think before coding; surface tradeoffs on anything touching a locked decision** — never quietly pick the expedient path. State assumptions; present competing interpretations.
- **Simplicity first.** Minimum code that solves the problem. No speculative abstractions.
- **Goal-driven execution.** Convert tasks to testable success criteria; loop until verified.

## Branch & commit strategy

Solo developer, no human co-reviewers. Simpler than Cubby's wave workflow (no device-test gate here) but same spine:

- **Never commit work directly to `main`** (single exception: the initial repo bootstrap commit). Feature work = short-lived branch → PR → merge → delete branch.
- **One branch per session, not a stack of small PRs.** Solo dev, no co-reviewers — reviewing five tiny stacked PRs in sequence is pure overhead compared to one branch with several atomic commits. When a session spans multiple phases/tasks, keep them all on the single branch that session started (rename/consolidate onto one branch if a session accidentally splits into several) and open one PR at the end covering the whole session's work. This does not relax the "atomic commits" rule below — many small commits on one branch is exactly right; many small *branches/PRs* is not.
- **Commits are task-level and atomic** — conventional format (`feat:`, `fix:`, `docs:`, `chore:`, …), one logical change each. No history rewriting.
- **Gates before push:** build/lint green → tests green → reviewer pass on the diff (e.g. `/code-review`) with no CRITICAL/HIGH unfixed → `npx npm@10 ci` succeeds if `package.json`/`package-lock.json` changed (CI's Node 22 setup uses npm 10, which validates lock-file consistency strictly; local npm 11 has silently tolerated a mismatched lock file twice now — `npm ci` passing locally is not sufficient proof CI will pass).
- Multi-phase work (2+ dependent phases) gets a plan doc in `docs/plans/` first; the plan's task structure is authoritative.
- Branch-end manual-test checklist (interactive HTML, per global rules) goes in `.scratch/` — this repo has no committed-checklist mandate.

## Session logs

Every AI coding session that makes commits logs to **`docs/sessions/`** (one markdown file per session, `docs/sessions/README.md` is index + counter) — same template and rules as Cubby: checkpoint at phase boundaries and session end with **Achieved / Decisions / Follow-ups / Resume pointer / Models**. Read the latest log before resuming stale work. Log commits are separate `docs:` commits after the work they describe. A decision that constrains future sessions gets folded into this file — a decision living only in a session log is session-local by definition.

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
- Console `%c` styles (`eggs.ts`, `harness-hatch.ts`) and `public/favicon.svg` carry literal hex; they can't read CSS vars.

## SVG figures & fullscreen/modal overlays

Learned the hard way (session 6, harness page) — three CSS traps that will bite again the moment a new figure or overlay is added:

- **Tokens are set everywhere.** `canopy.css` sets every token at `html:root[data-theme]` and on each `.brand-*` class, so overlays outside a `.brand-*` wrapper no longer inherit the Paperix fallback.
- **A `viewBox`-only `<svg>` (no `width`/`height` attributes) has no intrinsic size.** Giving it `width:auto` inside a shrink-to-fit parent (or capping it with a *percentage* `max-width`/`max-height` relative to that same parent) is a circular size dependency — verified in-browser that Chrome resolves it by collapsing both to 0×0, not by falling back to any default. Fix: give the wrapper a definite width (viewport units or px, not `%`, not `auto`), then leave the svg's own `width:100%;height:auto` alone — it resolves against that definite width the same way it already does in every non-modal embed on this site.
- **`transform:scale()` on an svg doesn't push down HTML that follows it in document flow.** Zooming only the `<svg>` inside a card that also has trailing caption/paragraph content visibly overlaps that text. Scale the whole card (wrapper), not the svg alone.

## Telemetry data: the archive is a ratchet, not a snapshot

`scripts/stats/parse_sessions.py` can only ever see the ~30 days of Claude Code transcripts still on disk, so **every number it computes is a sliding window, and `data/stats-archive.json` is what makes the site's "everything since May 1st 2026" claim true.** The archive accretes both per-day aggregates and (since 2026-09-06) per-repo rollups, merged per-field with `max` — a past value never shrinks, because a smaller one only ever means transcripts were purged. Two fields can't use `max` and don't: `first_ts`/`last_ts` bracket, and `prompts` (a percentile summary) keeps whichever distribution came from more prompts.

- **A repo never leaves the ledger once it has earned a row.** Before the per-repo archive existed, `claude-skills`, `floorprint`, `memekit` and `design-system` silently vanished from `data/stats.json` as their transcripts aged out. Rows predating 2026-09-06 were recovered from this repo's own committed `stats.json` history.
- **Per-repo numbers are a floor, not a total.** `max` over sliding windows means a repo's `sessions`/`lines_added` is "the largest window ever observed". The site-wide totals and daily series *are* genuinely all-time (they accrete per day). Don't describe a per-repo figure as an exact all-time count.
- **`orca-local` is a card, never a limb.** It's a local-only fork of someone else's app (stablyai/orca). Its transcript volume would dominate the tree, and the ratchet would make that permanent. `tests/unit/allowlist.test.ts` pins it off `PROJECTS_ALLOWLIST`. `home-assistant` is deliberately unlisted (2026-10-10).
- **Coming-soon, private, deliberately general blurbs:** `jarvis`, `job-finder`, `beast_explainer`, `pandorras_box`, `ghostlap`, `pdm-loop`. `smokejumper` and `steadyhand` went public on GitHub and became active cards on 2026-12-23.
- **Some repos have a public site but a private repo** (`cubby`, `doc-scan`, `floorprint`, `purix`): link the site, never the source, which 404s for visitors. `tests/unit/projects.test.ts` pins this.
- Claude Code encodes `_` as `-` in transcript dir names, so `repo_from_dirname` matches the dashed form.
- **The allowlist is enforced twice on purpose** — when merging into the archive and again when writing `data/stats.json`. The public file's guarantee must not depend on the archive file being clean, and a repo removed from `PROJECTS.md` has to actually disappear rather than being skipped over and republished forever.

## Higgsfield / generative design assets

- Higgsfield is a **design-exploration tool, not a runtime dependency** — the shipped site never calls generative APIs at runtime.
- Raw generations land in gitignored `.assets-inbox/`; only curated, optimized finals are committed under `assets/` (with compression appropriate for web — no multi-MB hero images).
- MCP: the **official hosted Higgsfield MCP server** is registered project-scoped in `.mcp.json` (`https://mcp.higgsfield.ai/mcp`, streamable HTTP). Auth is **OAuth** — first use opens a browser to sign into the Higgsfield account (`/mcp` in Claude Code to authenticate); no API key in the repo or env. Billing is credit-based against the Higgsfield plan.
- Capability note: Higgsfield outputs **2D cinematic images/video (4K image gen, image-to-video, upscale, reframe)** — no exportable 3D meshes. For real 3D geometry (glTF/mesh generation), the candidates are fal.ai or Replicate MCPs (TripoSR/Hunyuan3D-class models) — add only when design phase actually needs them.

## Security & content rules

- No secrets in the repo, ever (`.env` gitignored; `.env.example` documents required vars).
- The site describes private projects — **review every private-project blurb before publish**: no internal URLs, no credentials, no business-sensitive detail.
- **The day job is title only (2026-11-06, owner's call):** "Director of Software Engineering, responsible for a range of global applications". No employer name and no team-size or scale figures anywhere on the site, and it stays plain fact, never a pitch. `/craft/` keeps manager as a comparison, not biography. Copy makes no factual claim about when the work happens (no "evenings", no "on my own time"); "by night" stays only as a figure of speech.
- No analytics/telemetry beyond privacy-respecting basics if ever added — decide explicitly, record here.
