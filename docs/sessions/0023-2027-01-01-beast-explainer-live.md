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

## Resume pointer

Nothing open beyond the owner's merge of this branch's PR.

## Models

Opus 5.6, solo.
