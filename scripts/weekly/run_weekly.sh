#!/bin/zsh
# run_weekly.sh — the Monday-morning automation entrypoint, invoked by
# com.abhijitbansal.foundry-weekly.plist (see that file's comments for the
# launchd/caffeinate rationale, ported from the sift project's precedent).
#
# Pipeline: refresh all-time + weekly stats -> AI highlight pass -> build,
# test and check that the week reached the site -> push to a dedicated
# branch -> open a PR -> refresh the abhijitbansal profile-README telemetry from the same stats.json -> notify.
#
# Deliberately NOT a direct commit to main: AGENTS.md's branch rule is
# "never commit directly to main" with a single named exception (the
# initial bootstrap commit) that doesn't cover this.
#
# Auto-merges via `gh pr merge --auto` — main has branch protection
# requiring the `build-and-test` status check (.github/workflows/ci.yml),
# and the repo has "Allow auto-merge" enabled, so this is a real gate, not
# a bare bypass: the PR only merges once that CI run's `npm run build`
# actually succeeds against the new data. A genuinely new
# repo needs no manual step: the homepage tree places its limb by itself.
#
# Optional $1: explicit ISO week id ("2026-W28") to target instead of
# auto-detecting the most recently completed Mon-Sun week. The auto-detect
# math only gives the right answer when run ON a Monday (that's what the
# plist's StartCalendarInterval guarantees for the real cron); a manual
# same-week backfill run on any other weekday needs this override, or it
# silently re-targets last week.
#
# Optional DRY_RUN=true env var: runs every stage for real (parse, weekly
# digest, highlight pass, build, test, telemetry generation) but skips
# every git-mutating step (commit/push/PR/merge in both repos) and prefixes
# the notification with "[DRY RUN]" instead. Local files still get written
# (data/stats.json etc in the automation clones) since that's how you see
# what a real run WOULD have produced — `git diff` in either clone
# afterward shows exactly what a real run would have pushed. Usage:
# `DRY_RUN=true ./scripts/weekly/run_weekly.sh [week-id]`
set -euo pipefail

WEEK_OVERRIDE="${1:-}"
DRY_RUN="${DRY_RUN:-false}"

# Runs from a dedicated automation clone, NOT the working checkout — same
# pattern as sift's ~/projects/sift-publish. The working repo can be mid-
# branch/dirty at 9am Monday; this clone always pulls latest main, runs
# the full setup (npm ci), and pushes its digest branch, without ever
# touching in-progress work. Bootstraps itself on first run.
REPO_DIR="$HOME/projects/foundry-weekly"
REPO_URL="git@github.com:abhijitbansal/foundry.git"
LOG_PREFIX="[foundry-weekly $(date -u +%Y-%m-%dT%H:%M:%SZ)]"

# Persistent per-run log, OUTSIDE any git-tracked directory (both automation
# clones get hard-reset every run, which would otherwise wipe or churn a
# log file living inside them). `tee` mirrors everything below to both the
# console (still captured by the plist's StandardOut/ErrorPath) and this
# timestamped file, so a failure at 9am Monday has a specific file to open
# instead of only the plist's single overwritten-in-place out/err logs.
# Retains the last 20 runs; an ERR trap below logs the exact failing line.
LOG_DIR="$HOME/projects/foundry-weekly-logs"
mkdir -p "$LOG_DIR"
RUN_LOG="$LOG_DIR/run-$(date -u +%Y%m%dT%H%M%SZ)$(if [[ "$DRY_RUN" == "true" ]]; then echo "-dryrun"; fi).log"
exec > >(tee -a "$RUN_LOG") 2>&1
ls -1t "$LOG_DIR"/run-*.log(N) 2>/dev/null | tail -n +21 | xargs -r rm -f
trap 'echo "$LOG_PREFIX ERROR: command failed, exit $? at line $LINENO — see the output just above for what actually failed. Full log: $RUN_LOG"' ERR

if [[ ! -d "$REPO_DIR/.git" ]]; then
	echo "$LOG_PREFIX automation clone missing — cloning $REPO_URL to $REPO_DIR"
	git clone "$REPO_URL" "$REPO_DIR"
fi

cd "$REPO_DIR"
echo "$LOG_PREFIX starting in $REPO_DIR (log: $RUN_LOG, dry_run: $DRY_RUN)"

# Self-heal, don't just pull: a failed previous run leaves modified tracked
# files (stats.json/stats-archive.json) and possibly a stale digest branch
# in this persistent clone, and `git pull --ff-only` would then refuse to
# merge forever after. Nothing in this clone is ever hand-edited, so
# discarding local state is always safe here (NOT in the working checkout).
git fetch origin
git checkout -f main
git reset --hard origin/main
# reset leaves untracked files: a bad digest from a failed run would break
# every later build, since the site reads the whole folder.
git clean -fdq data/weekly

python3 scripts/stats/parse_sessions.py
python3 scripts/stats/weekly_stats.py ${WEEK_OVERRIDE}

if [[ -n "$WEEK_OVERRIDE" ]]; then
	WEEK_ID="$WEEK_OVERRIDE"
else
	WEEK_ID=$(python3 -c "
from datetime import date, timedelta
today = date.today()
monday = (today - timedelta(days=today.weekday())) - timedelta(days=7)
y, w, _ = monday.isocalendar()
print(f'{y}-W{w:02d}')
")
fi
WEEK_FILE="data/weekly/${WEEK_ID}.json"

if [[ ! -f "$WEEK_FILE" ]]; then
	echo "$LOG_PREFIX ERROR: expected $WEEK_FILE to exist after weekly_stats.py, it doesn't — aborting"
	exit 1
fi

# Snapshot stats.json OUTSIDE the repo now, before anything below touches
# git state. Stage 2 needs this run's freshly-generated stats.json, but
# further down this script does `git checkout main` after committing the
# digest branch — which resets the working tree's data/stats.json back to
# whatever's on main (the OLD pre-refresh version), since the fresh one
# only exists inside the digest branch's commit at that point. Reading
# "$REPO_DIR/data/stats.json" directly in Stage 2 would silently pick up
# stale data every week this branch actually has changes to commit.
STATS_SNAPSHOT="$(mktemp -t foundry-weekly-stats).json"
cp data/stats.json "$STATS_SNAPSHOT"

# Highlight-writer pass: headless Claude Code session, natural-language
# instruction rather than a specific --agents flag (this repo's
# .claude/agents/weekly-highlights.md is auto-discovered as a dispatchable
# subagent in any session, including -p/headless ones — no special CLI
# syntax needed, and this avoids depending on exact flag names that may
# change between CLI versions).
claude -p "Use the weekly-highlights subagent to fill in the highlights field of ${WEEK_FILE}. It currently has \"highlights\": null. Only paraphrase data already in that file — never invent a number." \
	|| echo "$LOG_PREFIX highlight pass failed or was skipped — digest ships with highlights:null, not fatal"

# The whole site is rebuilt from data/: the tree, its rings, the posters, the
# updates page, llms.txt and tree.txt. check_build.mjs proves this week reached
# them. A failure here publishes nothing, on the profile README either, but
# the run carries on so that the notification says so. One && chain on purpose: `set -e` does not apply inside
# an `if` condition.
BUILD_OK=false
if npm ci && npm run build && npm test && node scripts/weekly/check_build.mjs "$WEEK_ID"; then
	BUILD_OK=true
fi

# Network steps of the digest publish (push, PR create, auto-merge queue)
# retry transient failures instead of trusting one call. Two real runs were
# lost to a single "connection reset by peer": 2026-W32's `gh pr create`
# (PR #30 existed server-side, `set -e` killed the run, never merged) and
# 2026-W40's `gh pr merge --auto` (PR #42 left open while the run reported
# "auto-merge queued"). A reset can drop the response AFTER the request
# landed, so the GitHub steps re-check state before each attempt and once
# after the last instead of blindly re-sending. A step that still fails no
# longer aborts the run: it sets DIGEST_STATUS and falls through, so Stage 2
# and the Stage 3 notification still happen and say what went wrong.
RETRY_ATTEMPTS=3
RETRY_BASE_SECONDS=30

# retry <label> <command...> — up to RETRY_ATTEMPTS tries with linear
# backoff. Logs go to stderr so callers can capture the command's stdout.
retry() {
	local label="$1" attempt
	shift
	for (( attempt = 1; attempt <= RETRY_ATTEMPTS; attempt++ )); do
		if "$@"; then
			return 0
		fi
		echo "$LOG_PREFIX ${label} attempt ${attempt}/${RETRY_ATTEMPTS} failed" >&2
		if (( attempt < RETRY_ATTEMPTS )); then
			sleep $(( attempt * RETRY_BASE_SECONDS ))
		fi
	done
	return 1
}

# Prints the URL of the open PR for branch $1; fails if there is none.
# --state open: a same-week rerun must not pick up an older closed PR.
find_open_pr() {
	local url
	url=$(gh pr list --head "$1" --state open --json url --jq '.[0].url // empty') || return 1
	[[ -n "$url" ]] || return 1
	echo "$url"
}
open_or_find_pr() {
	find_open_pr "$BRANCH" \
		|| gh pr create --title "Weekly digest: ${WEEK_ID}" --base main --head "$BRANCH" --body "Automated weekly stats refresh, generated $(date -u +%Y-%m-%d) by run_weekly.sh. Auto-merges once the required \`build-and-test\` check passes (branch protection on main gates this — not a bare bypass)."
}

# Takes the PR URL, not the branch name — same closed-PR reason as above.
merge_landed() {
	local landed
	landed=$(gh pr view "$1" --json state,autoMergeRequest \
		--jq 'if .state == "MERGED" or .autoMergeRequest != null then "yes" else "no" end' || true)
	[[ "$landed" == "yes" ]]
}
queue_or_find_merge() {
	merge_landed "$1" || gh pr merge "$1" --auto --merge
}

DIGEST_STATUS="no changes"
git add data/stats.json data/stats-archive.json data/weekly/
if [[ "$BUILD_OK" != "true" ]]; then
	git reset >&2
	DIGEST_STATUS="FAILED — build, tests or the site check failed for ${WEEK_ID}, nothing published. Log: ${RUN_LOG}"
	echo "$LOG_PREFIX ${DIGEST_STATUS}"
elif ! git diff --cached --quiet; then
	CHANGED_SUMMARY=$(git diff --cached --stat | tail -1)
	if [[ "$DRY_RUN" == "true" ]]; then
		echo "$LOG_PREFIX [DRY RUN] would commit digest for ${WEEK_ID} (${CHANGED_SUMMARY}), push weekly-digest-${WEEK_ID}, open a PR, queue auto-merge"
		git reset >&2
		DIGEST_STATUS="[DRY RUN] would open PR for ${WEEK_ID} (${CHANGED_SUMMARY})"
	else
		BRANCH="weekly-digest-${WEEK_ID}"
		# -B, not -b: a same-week retry after a transient push/PR failure must not
		# die on "branch already exists" in this persistent clone.
		git checkout -B "$BRANCH"
		git commit -m "chore(weekly): digest for ${WEEK_ID}"
		if ! retry "git push" git push -u origin "$BRANCH"; then
			DIGEST_STATUS="FAILED — ${BRANCH} not pushed after ${RETRY_ATTEMPTS} attempts, no PR opened. If origin already has ${BRANCH} from an earlier run, a rerun hits the same non-fast-forward rejection until that branch is deleted"
		elif ! PR_URL=$(retry "gh pr create" open_or_find_pr || find_open_pr "$BRANCH"); then
			DIGEST_STATUS="FAILED — ${BRANCH} pushed but no PR opened after ${RETRY_ATTEMPTS} attempts; open it by hand"
		elif retry "gh pr merge --auto" queue_or_find_merge "$PR_URL" || merge_landed "$PR_URL"; then
			DIGEST_STATUS="PR opened (auto-merge queued): ${PR_URL}"
		else
			DIGEST_STATUS="PR opened but auto-merge NOT queued — needs a manual merge: ${PR_URL}"
		fi
		echo "$LOG_PREFIX ${WEEK_ID}: ${DIGEST_STATUS}"

		git checkout main
		git branch -D "$BRANCH"
	fi
else
	echo "$LOG_PREFIX no changes to commit for ${WEEK_ID}"
fi

# ---- Stage 2: abhijitbansal profile-README telemetry refresh ----
# Same dedicated-clone, hard-reset pattern as this repo, in its own sibling
# checkout (~/projects/abhijitbansal-weekly) — the profile repo's working
# checkout is never touched by automation, same rationale as this repo's
# own header comment. Reads THIS run's freshly-generated data/stats.json as
# its source of truth, so it always reflects the same numbers as the digest
# above. Runs after the foundry digest is fully committed/pushed so a
# failure here never rolls back or blocks the foundry side.
AB_STATUS="skipped, the site build failed"
AB_DIR="$HOME/projects/abhijitbansal-weekly"
AB_URL="git@github.com:abhijitbansal/abhijitbansal.git"
if [[ "$BUILD_OK" == "true" && ! -d "$AB_DIR/.git" ]]; then
	echo "$LOG_PREFIX abhijitbansal automation clone missing — cloning $AB_URL to $AB_DIR"
	git clone "$AB_URL" "$AB_DIR" || true
fi
if [[ "$BUILD_OK" != "true" ]]; then
	echo "$LOG_PREFIX abhijitbansal: ${AB_STATUS}"
elif [[ -d "$AB_DIR/.git" ]]; then
	# set +e around the capture: a `$(...)` used as the tested element of an
	# `&&`/`||` list suppresses `set -e` for everything evaluated to produce
	# it, INCLUDING inside the subshell — a failure anywhere in this block
	# (a bad push, a crashing generator) would otherwise fall through
	# silently to the final `echo "updated"` and get reported as success by
	# both notification channels below. Capturing $? directly, outside any
	# &&/|| context, is the only reliable way to see a real failure here.
	# Every command except the final status echo is redirected to stderr
	# (outside this capture) so its stdout can't leak into AB_STATUS and
	# corrupt the notification strings.
	set +e
	AB_RESULT=$(
		set -e
		cd "$AB_DIR"
		git fetch origin >&2
		git checkout -f main >&2
		git reset --hard origin/main >&2
		node scripts/generate-telemetry.mjs --stats "$STATS_SNAPSHOT" >&2
		node scripts/build.mjs >&2
		git add data/telemetry.json assets/
		if git diff --cached --quiet; then
			echo "no changes"
			exit 0
		fi
		if [[ "$DRY_RUN" == "true" ]]; then
			echo "[DRY RUN] would commit + push telemetry refresh: $(git diff --cached --stat | tail -1)" >&2
			git reset >&2
			echo "[DRY RUN] would update"
			exit 0
		fi
		git commit -m "chore(telemetry): refresh from foundry stats, $(date -u +%Y-%m-%d)" >&2
		git push origin main >&2
		echo "updated"
	)
	AB_EXIT=$?
	set -e
	if [[ $AB_EXIT -eq 0 ]]; then
		AB_STATUS="$AB_RESULT"
	else
		AB_STATUS="FAILED (exit ${AB_EXIT}) — check $LOG_PREFIX above"
	fi
	echo "$LOG_PREFIX abhijitbansal: ${AB_STATUS}"
else
	AB_STATUS="FAILED — clone missing"
fi

# ---- Stage 3: notify ----
# `claude -p` here is a second, separate headless call from the
# weekly-highlights one above — narrowly scoped to reporting status, not
# touching any files. PushNotification is assistant-side; whether it
# actually reaches a device from an unattended launchd context (no active
# terminal, no guaranteed Remote Control link) isn't guaranteed the way it
# is in an interactive session, so `osascript` is a same-machine fallback
# that doesn't depend on it.
NOTIFY_PREFIX=$([[ "$DRY_RUN" == "true" ]] && echo "[DRY RUN] " || echo "")
claude -p "Call the PushNotification tool once, status proactive, message: '${NOTIFY_PREFIX}Foundry weekly ${WEEK_ID}: ${DIGEST_STATUS}. abhijitbansal telemetry: ${AB_STATUS}.' Do nothing else." \
	|| echo "$LOG_PREFIX PushNotification call failed or was skipped — not fatal"
osascript -e "display notification \"${DIGEST_STATUS} · abhijitbansal: ${AB_STATUS}\" with title \"${NOTIFY_PREFIX}Foundry weekly ${WEEK_ID}\"" \
	|| echo "$LOG_PREFIX osascript notification failed — not fatal (e.g. no GUI session)"

rm -f "$STATS_SNAPSHOT"
echo "$LOG_PREFIX done — digest: ${DIGEST_STATUS} — abhijitbansal: ${AB_STATUS}"

# A failed publish no longer aborts mid-run (so Stage 2 and the notifications
# above still happen), but launchd's last exit status must still say it
# failed — both notification channels are best-effort.
if [[ "$DIGEST_STATUS" == FAILED* || "$DIGEST_STATUS" == *"NOT queued"* ]]; then
	exit 1
fi
