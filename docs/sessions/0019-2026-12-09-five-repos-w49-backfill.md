# Session 0019 — W49 digest backfill and five new yard buildings (2026-12-09)

Branch: `feat/yard-five-new-repos`

## Achieved

- **Monday job (W49).** The 2026-12-07 09:00 run never fired: the Mac wasn't awake. launchd fired the missed run at wake on 2026-12-09 13:10, during a dark wake, and it failed 6 seconds in on `ssh: connect to host ssh.github.com port 443` (no network yet). Ran `run_weekly.sh 2026-W49` by hand from a reset `~/projects/foundry-weekly`: PR #59 passed CI and auto-merged, and the profile README telemetry was pushed (`a626f6f`).
- **GitHub sweep.** `gh repo list` showed five repos missing from the site entirely: smokejumper, pandorras_box, steadyhand, ghostlap and pdm-loop, all private. The owner chose all five as yard buildings.
- **Five repos join the site** (executor-tier implementer, mirroring PR #56): PROJECTS.md entries, private coming-soon cards, `PROJECTS_ALLOWLIST`, YARD + STRIP slots, a new plate 06 (`06 · EXPERIMENTS`), a dashed-dirname test for pandorras_box and refreshed stats. smokejumper (147 sessions, 37k lines) and pandorras_box (37 sessions, 12k lines) have transcript rows. No transcript on this Mac has a cwd naming ghostlap, steadyhand or pdm-loop, so they stay vacant lots until a session runs in `~/projects/<name>`.
- **Browser badge and label sampling** (orchestrator; sampler in `.scratch/badge-sample.mjs`, gitignored). It caught what the implementer's geometric model missed: smokejumper's first slot hid swatkats' badge from 4 storeys up, and plate 06's first label spot was covered once pandorras_box reached 3 storeys (the reviewer found that one first). Both moved. Final result: every badge and label clear at 1440/1100/768px with real data; with every repo forced to 8 storeys the branch hides exactly what main hides.
- **Review.** Opus fresh-context review of the implementer diff: approve, 0 CRITICAL, 0 HIGH, 1 MEDIUM (plate 06 label, fixed), 12 LOW. The steadyhand blurb was reframed as built for others (day-job rule). The fix commits went to a second fresh reviewer: approve, 0 CRITICAL, 0 HIGH, 1 MEDIUM (no regression test for either fixed occlusion, deferred below), 9 LOW (two wording fixes applied).
- **Owner answers (same day).** Blurbs approved as written. steadyhand and job-finder both stay. All five go into the profile's `DISCLOSED_REPOS`: abhijitbansal PR #1 (branch `feat/disclose-five-new-repos`). A dry run of the generator against this branch's stats put smokejumper at #5 and pandorras_box at #10 in the repos chart.
- **Weekly plist waits for the network.** The template now tries `git ls-remote` up to 12 times, 10 s apart, before the clone or fetch. Checked with `plutil -lint`, `zsh -n` and a dry run of the command with `exec` swapped for `echo`. The installed copy in `~/Library/LaunchAgents` is not updated: the auto-mode classifier denied the reinstall, so the owner runs it.
- **Review of the follow-ups** (Opus, fresh context): no CRITICAL or HIGH. Fixed: ssh errors now reach the err log, each try has a 10 s connect timeout, the reinstall note says to refresh the automation clone first, and the profile script's comment and `_note` no longer claim the list mirrors the README table. Left open: profile PR #1 must merge after #60 (its branch already names the five publicly), zero-line repos still add language bytes, and a fetch that fails after the gate still runs last week's script (pre-existing).
- **Docs sweep.** The weekly README covers the network wait, the plist reinstall rule and the give-up message. The pipeline doc no longer says `DISCLOSED_REPOS` mirrors the profile README table.
- **Gates:** `npm test` 177/177, `python3 -m pytest tests/stats` 8/8, `npm run build` 6 pages.

## Decisions

- Yard slots are placed for growth: the 8-storey browser pass must hide nothing main doesn't already hide (folded into AGENTS.md → Telemetry).
- steadyhand stays a separate card from job-finder (owner's call).
- smokejumper, pandorras_box, steadyhand, ghostlap and pdm-loop are disclosed on the public profile chart (owner's call).

## Follow-ups

- Owner: merge foundry PR #60 and abhijitbansal PR #1 when ready.
- Owner: reinstall the weekly plist from the template so the network wait takes effect.
- MEDIUM deferred: no unit test catches badge or label occlusion at 8 storeys. Moving smokejumper or the plate 06 label back still passes all 177 tests. A geometric test that allowlists what main already hides would pin both.
- Owner taste call: the plate 06 label floats about 200px from its plate, above cubby, so it may read as naming cubby.

## Resume pointer

PR #60 (`feat/yard-five-new-repos`): blurbs approved, waiting on the owner's merge. abhijitbansal PR #1 waits the same way.

## Models

Orchestrator Opus 5.5. Implementer Sonnet (high). Reviewers Opus (medium) ×2.
