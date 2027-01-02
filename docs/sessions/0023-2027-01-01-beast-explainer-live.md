# Session 0023 — beast_explainer goes live on the site (2027-01-01)

Branch: `feat/beast-explainer-live`

## Achieved

- The beast_explainer card moves from coming soon to active, with links to its site and to the Underexplained YouTube channel, and a blurb that says what it now publishes.
- `PROJECTS.md` and AGENTS.md match. The unit test that keeps private sources unlinked now covers beast_explainer.

## Decisions

- No GitHub link: the repo is private, so visitors would get a 404. The owner chose the site and YouTube links instead.
- The card keeps the name `beast_explainer`, which joins it to its limb. The blurb and link carry the public name, Underexplained.

## Follow-ups

- If the repo ever goes public, add `repoUrl` and take it off the private-source list in `tests/unit/projects.test.ts`.

## Part two: the harness page

Branches: `fix/harness-contrast` (PR #69), then `feat/harness-2027-01` on top of it.

- **Contrast:** small text and figure captions on `/harness/` now clear AA in both themes. Two unit tests keep `--ds-text-faint` off words.
- **Archive:** the page as of 2026-12-23 is frozen at `/harness/2026-12/`. Its text was compared with the page it copies: only the archive notice and the console hint differ.
- **Current page:** re-measured on 2027-01-01. Startup text is 12.5 KB (8,493 bytes of `CLAUDE.md` plus 4,055 characters from two start-up hooks), cubby's rulebook 40,797 bytes, 19 plugins on. New: the plan reviewer, the question hook, the relay's clean-up step, and a rewritten list of known gaps.
- **Decisions:** dated figure facts live in `src/lib/harness-editions.ts`, and a rewrite freezes the old page first (AGENTS.md). The no-score rule stands; the owner chose a private report.
- **Known oddity:** December's tracker line says 173 archived. Cubby's archive files hold 149, in December and now. The frozen page keeps the published number.

## Part three: the page after the fixes

- The owner picked four fixes from the private report. They live in `~/.claude` and in a cubby PR, not here.
- Three lines under "What still needs work" were corrected to match. The sizes on the page were measured before the fixes, which added about 0.25 KB to `CLAUDE.md`.

## Resume pointer

PRs #68, #69 and #70 are merged and live. Part three is on `fix/harness-weak-list`.

## Models

Orchestrator Opus 5.6. One Opus reviewer.
