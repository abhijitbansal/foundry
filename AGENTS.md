# AGENTS.md — Foundry conventions

Engineering guide for **Foundry**, Abhijit Bansal's portfolio website (drawing-set theme, isometric yard hero, shared via LinkedIn), for humans and AI agents. [`CLAUDE.md`](./CLAUDE.md) imports this file. Overview: [`README.md`](./README.md).

## Project decisions

| Decision | Value | Notes |
|---|---|---|
| Stack | **Locked: Astro (static output) + TypeScript. No 3D runtime:** the isometric yard SVG is the hero. New UI is dependency-free build-time SVG/TS string builders (see `src/lib/works.ts`, `src/lib/works-svg.ts`, `src/lib/harness-svg.ts`). No client framework unless a component is genuinely stateful and interactive. | **Scoped exception (2026-07-14):** React + `@astrojs/react`, for `src/components/harness/RoutingCard.tsx` only (`client:visible`). More React must meet the same bar: hand-rolled vanilla JS would cost more than the dependency. |
| Content source | `PROJECTS.md` is the inventory of record for project pages | Regenerate with a `gh repo list` sweep when repos change |
| Private repos on the site | Curated descriptions and status only. **Never code, secrets, or repo internals.** | Reviewed before publish. **Scoped exception (2026-07-14):** the `/harness/` page's Paper section and easter egg quote internals of the private `cubby` repo (size, doc structure, policy text) on purpose, as a case study. User-approved; that approval is this page's review. |
| Deploy | **Locked: GitHub Pages, custom domain** (`abhijitbansal.com`, via `public/CNAME`) | Static `astro build` output, no server runtime |

## Design → build model routing

> **Current tier mapping (edit me, not the rules):** planner/design tier = **Fable/Opus** · executor tier = **Sonnet** · chore tier = **Haiku**.

- **Fable designs; Sonnet builds.** Design work (visual direction, information architecture, stack selection, plans) runs at planner tier. Building a locked design runs at executor tier. Sweeps, digests and checklists run at chore tier.
- **Decide routing when writing the plan.** The plan header sets the default executor tier, tasks tag only divergences, and executors never re-route themselves.

### Which design skill applies here

Skill routing is global (`design-router`). In this repo:

- UI uses House DS `--ds-*` custom properties with inline styles. **No Tailwind, no CSS modules, no hardcoded colour values** (exceptions are listed under Drawing Set theme). A skill that assumes utility classes is the wrong tool.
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

## Drawing Set theme (2026-10-06)

The site is a set of architectural drawing sheets (plan: `docs/plans/2026-10-06-drawing-set.md`).

- **Colour families:** ink = interaction, at rest and on hover (`--ds-accent` is `--ds-text`; hover thickens the underline, never changes hue). Redline (`--ds-secondary`) = revisions, heat and lit windows only, never a link, focus ring or toggle.
- **All colour lives in `src/styles/drawing-set.css`.** Only partly enforced: `tests/unit/palette.test.ts` blocks the 13 retired hexes (in `src/` outside `src/styles/tokens/`, and in `public/*.svg`), so a new literal hex would pass. `tests/unit/drawing-set-tokens.test.ts` checks token presence, contrast and the ink/redline pairs. The Night Shift palette appears only for the yard egg.
- **Hex exceptions:** console `%c` styles in `src/lib/eggs.ts` and `src/lib/harness-hatch.ts`, and literal day-palette hex in `public/favicon.svg`. None of them can read CSS vars.
- Status tokens (`--ds-success/--ds-warning/--ds-danger/--ds-info`) keep the vendored hues: they carry good/bad meaning on /harness/ and are the one exception to "redline is the only hue".
- The vendored `src/styles/tokens/*.css` stay unedited; `drawing-set.css` loads last and overrides them.
- Type is Archivo + IBM Plex Mono, square corners, no uppercase tracked eyebrows.
- Every page opens with `SheetHead` and a code from `src/lib/sheet.ts`, except home, whose yard hero carries A-01 in its own title block.
- `/404` reuses code A-01 with a "Sheet missing" kicker.
- The yard re-themes through tokens only. Never edit `works-svg.ts` for colour.

## SVG figures & fullscreen/modal overlays

Two CSS traps (full detail in `src/styles/global.css`, near `.harness-fs-active`):

- **A `viewBox`-only `<svg>` has no intrinsic size.** `width:auto`, or a percentage `max-width`/`max-height`, inside a shrink-to-fit parent collapses both to 0×0. Give the wrapper a definite width (px or viewport units) and keep the svg at `width:100%;height:auto`.
- **`transform:scale()` does not reflow.** Scaling only the `<svg>` overlaps the text after it; scale the whole card.

## Telemetry data: the yard is a ratchet, not a snapshot

`scripts/stats/parse_sessions.py` sees only the ~30 days of Claude Code transcripts still on disk, so **every number it computes is a sliding window**. `data/stats-archive.json` accretes them, per day and per repo, with per-field `max` (two exceptions are commented in the script). A value never shrinks, because a smaller one only means transcripts were purged. The archive is what makes "everything since May 1st 2026" true.

- **A repo never leaves the yard once it has earned a building.**
- **Per-repo numbers are a floor, not a total:** the largest window ever observed. Site-wide totals and daily series are all-time. Never present a per-repo figure as an exact all-time count.
- **An allowlisted repo with no `YARD` slot in `src/lib/works-layout.ts` fails the build once it has activity.** Some have no slot today. The fix is adding the slot. The escape hatch is removing the repo from `PROJECTS_ALLOWLIST`, which also deletes its archive row on the next run.
- **Before adding or moving a slot, badge or label,** read the placement rules in `src/lib/works-layout.ts` and sample in a real browser twice: real data, then every repo at 8 storeys. No test catches a hidden badge or label.
- **`orca-local` is a card, never a building:** a local-only fork of stablyai/orca. Its transcript volume could make it a top-tier building, permanently. Don't allowlist it to fix its `—` schedule number. `tests/unit/allowlist.test.ts` pins it off `PROJECTS_ALLOWLIST`.
- **`home-assistant` is deliberately unlisted** (2026-10-10). Don't add it in a repo sweep.
- **Plate 05's label names a status** (`05 · COMING SOON`): rename it or move the building when one of its repos ships. Blurbs of coming-soon repos stay deliberately general (owner's call).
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
