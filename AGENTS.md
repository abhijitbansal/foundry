# AGENTS.md — Foundry conventions

Engineering guide for **Foundry** (Abhijit Bansal's portfolio website), for human contributors and AI coding agents. [`CLAUDE.md`](./CLAUDE.md) imports this file so Claude Code always loads it. User-facing overview: [`README.md`](./README.md).

Foundry is a personal portfolio site (drawing-set theme, isometric yard hero): every project (public + private) with status, story, and links; expertise areas; shared via LinkedIn. Process and model-routing rules below are ported from the Cubby repo's battle-tested AGENTS.md (Part 2 — portable engineering process) and adapted for a website project.

---

## Project decisions

| Decision | Value | Notes |
|---|---|---|
| Stack | **Locked: Astro (static output) + TypeScript.** No 3D runtime: the Three.js hero scene was retired in the Drawing Set redesign (2026-10-06); the isometric yard SVG is the hero. Default for all new UI: dependency-free build-time SVG/TS string builders (see `works.ts`/`works-svg.ts`, `harness-svg*.ts`) — no client framework unless a component is genuinely stateful and interactive. | **Scoped exception (2026-07-14):** React + `@astrojs/react` are a real dependency for the harness page's one interactive figure (`src/components/harness/RoutingCard.tsx`, `client:visible`) — every other component on the site, including that page's other four figures, stays dependency-free. Don't reach for React elsewhere without the same bar: hand-rolled vanilla JS would cost more than the dependency. |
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

## Drawing Set theme (2026-10-06)

The site is a set of architectural drawing sheets (plan: `docs/plans/2026-10-06-drawing-set.md`).

- **Colour-family rule:** ink = interaction, at rest and on hover (`--ds-accent` is `--ds-text`; hover thickens the underline, never changes hue). Redline (`--ds-secondary`) = revisions, heat and lit windows only — never a link, focus ring or toggle.
- **All colour lives in `src/styles/drawing-set.css`**, enforced by `tests/unit/palette.test.ts` (no retired cyan/ember hex anywhere in `src/` (outside the vendored `src/styles/tokens/`) or `public/*.svg`) and `tests/unit/drawing-set-tokens.test.ts`. The Night Shift palette appears only for the yard egg.
- Status tokens (`--ds-success/--ds-warning/--ds-danger/--ds-info`) keep the vendored hues — they carry good/bad meaning on /harness/ and are the one sanctioned exception to "redline is the only hue".
- `/404` reuses sheet code A-01 with a "Sheet missing" kicker (the home yard hero owns A-01 otherwise).
- The vendored `src/styles/tokens/*.css` stay unedited; `drawing-set.css` loads last and overrides them.
- Type is Archivo + IBM Plex Mono, square corners, no uppercase tracked eyebrows.
- Every page opens with `SheetHead` and a code from `src/lib/sheet.ts` — except the home page, whose yard hero carries sheet A-01 in its own title block.
- One hex exception to the no-literal-colour rule: console `%c` styles in `src/lib/eggs.ts` and `src/lib/harness-hatch.ts` can't read CSS vars. `public/favicon.svg` also carries literal day-palette hex (an SVG favicon can't read CSS vars).
- The yard re-themes through tokens only — never edit `works-svg.ts` for colour.

## SVG figures & fullscreen/modal overlays

Learned the hard way (session 6, harness page) — three CSS traps that will bite again the moment a new figure or overlay is added:

- **Tokens are set everywhere.** `drawing-set.css` sets every token at `html:root[data-theme]` and on each `.brand-*` class, so overlays outside a `.brand-*` wrapper no longer inherit the Paperix fallback.
- **A `viewBox`-only `<svg>` (no `width`/`height` attributes) has no intrinsic size.** Giving it `width:auto` inside a shrink-to-fit parent (or capping it with a *percentage* `max-width`/`max-height` relative to that same parent) is a circular size dependency — verified in-browser that Chrome resolves it by collapsing both to 0×0, not by falling back to any default. Fix: give the wrapper a definite width (viewport units or px, not `%`, not `auto`), then leave the svg's own `width:100%;height:auto` alone — it resolves against that definite width the same way it already does in every non-modal embed on this site.
- **`transform:scale()` on an svg doesn't push down HTML that follows it in document flow.** Zooming only the `<svg>` inside a card that also has trailing caption/paragraph content visibly overlaps that text. Scale the whole card (wrapper), not the svg alone.

## Telemetry data: the yard is a ratchet, not a snapshot

`scripts/stats/parse_sessions.py` can only ever see the ~30 days of Claude Code transcripts still on disk, so **every number it computes is a sliding window, and `data/stats-archive.json` is what makes the site's "everything since May 1st 2026" claim true.** The archive accretes both per-day aggregates and (since 2026-09-06) per-repo rollups, merged per-field with `max` — a past value never shrinks, because a smaller one only ever means transcripts were purged. Two fields can't use `max` and don't: `first_ts`/`last_ts` bracket, and `prompts` (a percentile summary) keeps whichever distribution came from more prompts.

- **A repo never leaves the yard once it has earned a building.** Before the per-repo archive existed, `claude-skills`, `floorprint`, `memekit` and `design-system` silently vanished from `data/stats.json` (and so from the homepage yard) as their transcripts aged out — the yard went from ten buildings in July to seven by September before anyone noticed. Rows predating 2026-09-06 were recovered from this repo's own committed `stats.json` history.
- **Per-repo numbers are a floor, not a total.** `max` over sliding windows means a repo's `sessions`/`lines_added` is "the largest window ever observed". The site-wide totals and daily series *are* genuinely all-time (they accrete per day). Don't describe a per-repo figure as an exact all-time count.
- **Consequence for new repos:** once a repo is in the archive it is permanent, so an allowlisted repo with no `YARD` slot in `src/lib/works-layout.ts` fails the build until someone adds one. That's the intended loud failure, just no longer self-healing after a purge. `cubby-site`, `paperix-site`, `floorprint-site`, `mr_lender` and `second-wind` are allowlisted with no slot today — one session in any of them arms this. Adding the slot is the fix; the escape hatch is dropping the repo from `PROJECTS_ALLOWLIST`, which now deletes its archive row on the next run rather than merely hiding it.
- **`orca-local` is a card, never a building.** It's a local-only fork of someone else's app (stablyai/orca), so it's listed in `projects.ts` but deliberately kept off `PROJECTS_ALLOWLIST`. Its transcript volume (several times raja's) would likely make it a top-tier yard building overnight — and the ratchet would make that permanent. Don't allowlist it to "fix" its `—` schedule number. `tests/unit/allowlist.test.ts` pins it off `PROJECTS_ALLOWLIST`. `home-assistant` is deliberately unlisted (2026-10-10).
- **`jarvis` and `job-finder` are ordinary yard buildings, marked coming soon** (2026-10-31, owner's call). They sit on hand-placed plate 05, whose label names the status — rename it or move them when either ships (`beast_explainer` and `steadyhand` share the plate, below). Their blurbs stay deliberately general.
- **`portable-artifacts` and `beast_explainer` are yard buildings too** (2026-11-20, owner's call). `portable-artifacts` (public; moved out of claude-skills) sits on plate 02; `beast_explainer` (private, coming soon) joins plate 05, widened east for it. Claude Code encodes `_` as `-` in transcript dir names, so `repo_from_dirname` matches the dashed form — an underscored repo name still resolves when a transcript has no cwd.
- **`smokejumper`, `pandorras_box`, `steadyhand`, `ghostlap` and `pdm-loop` are yard buildings** (2026-12-09, owner's call). All five are private and coming soon, with cards in the AI / agent tooling group. `smokejumper` sits on plate 02; `steadyhand` joins plate 05 (its open south strip, in front of job-finder); `pandorras_box`, `ghostlap` and `pdm-loop` share the new hand-placed plate 06 (`06 · EXPERIMENTS`) in the sky between cubby's tower and plate 05. Their blurbs stay deliberately general. Only `smokejumper` and `pandorras_box` have transcript rows so far; the other three are allowlisted and slotted ahead of their first session.
- **The allowlist is enforced twice on purpose** — when merging into the archive and again when writing `data/stats.json`. The public file's guarantee must not depend on the archive file being clean, and a repo removed from `PROJECTS.md` has to actually disappear rather than being skipped over and republished forever.
- **A vacant lot is a data state, not a layout property.** `arch: 'lot'` in `YARD` is a default, not a decision: `buildingEls` draws the lot when `storeys <= 0` and a real silhouette otherwise, so the plan can't announce "62,418 lines added" over bare dirt (folix did, at rank 03, for two months).
- **Nameplates need a browser, not arithmetic.** The yard paints back-to-front; a badge parked where a nearer building's roof lands is painted over, and a single `elementFromPoint` at its centre still passes over a 0.5px hairline through the digits. Sample the whole badge disc in a real browser after moving one. `yardFootprints()` (`src/lib/works.ts`) plus its unit test covers building and annex footprints only — not chimney `stacks` (which sit outside their parent's box), not `np` positions, not the crane/rail/flatcar furniture, and not screen-space occlusion.
- **Place for growth, not for today's heights.** Buildings only ever get taller (the ratchet), and a building hides any badge in its screen column (`x − y`) whose parent building paints earlier (buildings paint in ascending `x + y`; a badge takes its parent's depth, not its own `np`). District labels paint under every building, so any building tall enough to reach one hides it, whatever its depth. So sample a new slot twice: with real data, and with every repo forced to 8 storeys. The 8-storey pass must hide nothing that `main` doesn't already hide at 8 storeys (2026-12-09: cubby, purix and claude-skills badges; labels 01, 04 and 05). smokejumper's first slot passed the real-data check but hid swatkats' badge from 4 storeys up.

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
