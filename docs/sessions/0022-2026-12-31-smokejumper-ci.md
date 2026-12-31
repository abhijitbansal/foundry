# Session 0022 — Smokejumper in CI, report only (2026-12-31)

Branch: `ci/smokejumper`

## Achieved

- **Each pull request gets the built site crawled** by [Smokejumper](https://github.com/abhijitbansal/smokejumper): five pages at four screen sizes, one comment, no model and no key. `smokejumper.config.yaml` says what runs; `.github/workflows/smokejumper.yml` builds the site and starts the Action.
- **First run on this Mac:** nothing that would fail a job. Two real accessibility findings, not fixed here:
  - `/harness/`: four labels in `--ds-text-faint` have a contrast of 2.43:1; 4.5:1 is needed.
  - `/updates/`: the `.fy-branch-wrap` boxes scroll sideways on a phone and the keyboard cannot reach them. The `pre` on `/telemetry/` is the same.

## Decisions

- **Report only (`ci.gate: false`).** Findings do not fail the job until the first results have been looked at.
- The site does not list smokejumper as a dependency; the Action brings its own copy.

## Follow-ups

- The end of the workflow is marked TEMPORARY: it builds Smokejumper from its branch. It becomes one line when 0.9.0 is released. Do not merge before that.
- Fix the two findings, then remove `gate: false`.

## Resume pointer

Branch `ci/smokejumper`: draft PR, waiting for the release of Smokejumper 0.9.0.

## Models

Orchestrator Opus 5.6. Reviewer Opus (medium).
