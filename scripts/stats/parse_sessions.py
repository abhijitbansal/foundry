#!/usr/bin/env python3
"""
Parse local Claude Code session transcripts into data/stats.json.

Source : ~/.claude/projects/**/*.jsonl   (one file = one session, this
         machine only — there's no API for cross-machine session history)
Output : <repo root>/data/stats.json

Adapted from ~/projects/cc-dashboard/parse_sessions.py (same schema, same
aggregation logic) with two differences:
1. Output path is this repo's data/stats.json, not cc-dashboard's own.
2. The per-repo `repos` array is filtered to PROJECTS.md's public-facing
   repo names before writing. Unfiltered, this mines EVERY local project
   directory's session/LOC/tool/model activity — including scratch clones,
   abandoned prototypes, and hashed/anonymized dir names never meant to be
   publicly enumerable. This repo is public; that array is not. Site-wide
   aggregate totals (totals/daily_*/top_tools/models/etc) are NOT filtered
   — those carry no repo names and are meant to cover all activity, per
   the "always all the stats since May 1st 2026" telemetry requirement.

Method notes (surfaced on the site so numbers are interpretable):
- "lines added/removed" are TRANSCRIPT-DERIVED from Edit/Write/MultiEdit tool
  inputs, NOT from git. An Edit counts the line-spans of old_string/new_string,
  so a 1-char tweak inside a 10-line block counts as 10 removed + 10 added.
  This is the standard transcript approximation; it tracks editing *effort*,
  not net git churn.
- "prompt size" counts only human-authored user text (string content or text
  blocks), excluding tool_result feedback. Approx tokens = chars / 4.
- tokens come from message.usage on assistant records (input / output / cache).
"""
import json
import os
import glob
import collections
import re
from datetime import datetime, timezone, timedelta

HOME = os.path.expanduser("~")
ROOT = os.path.join(HOME, ".claude", "projects")
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(os.path.dirname(SCRIPT_DIR))
OUT = os.path.join(REPO_ROOT, "data", "stats.json")

# Claude Code purges local transcripts after ~30 days (cleanupPeriodDays),
# so a fresh parse can only see a sliding window — an earlier run of this
# script had data back to 2026-05-22 that a later run silently lost. The
# archive file accretes per-day aggregates across runs so "always all the
# stats since May 1st 2026" survives transcript rotation. Committed to the
# repo like data/stats.json; per-field max is the merge rule (a past day's
# true counts never shrink — a lower value only ever means transcripts for
# that day were purged mid-window).
#
# It accretes the PER-REPO rollups on the same rule, for the same reason.
# Without that, a repo whose transcripts have all aged out simply vanishes
# from `repos` and its building disappears from the homepage yard — which
# is billed as an all-time plan. The yard lost claude-skills, floorprint,
# memekit and design-system that way between July and September 2026
# before anyone noticed. Two consequences worth knowing:
#   - A per-repo number is now "the largest window ever observed", not a
#     true all-time sum: each run only ever sees a sliding transcript
#     window, so max() is a floor, not a total. The site-wide totals and
#     the daily series ARE all-time (they accrete per day).
#   - Once a repo enters this archive it never leaves, so a repo that is
#     allowlisted but has no YARD slot in src/lib/works-layout.ts breaks
#     the build permanently rather than for one transcript window. That is
#     the intended "fail loudly, add a slot" behaviour, just less patient.
ARCHIVE = os.path.join(REPO_ROOT, "data", "stats-archive.json")

# per-day archived fields (besides "sessions" and "thinking_blocks")
DAY_FIELDS = (
    "user_msgs", "assistant_msgs", "lines_added", "lines_removed",
    "files_written", "files_edited", "in_tokens", "out_tokens",
    "cache_read_tokens", "cache_creation_tokens",
)

IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".heic")
CHARS_PER_TOKEN = 4  # rough approximation for display only

# PROJECTS.md's repo inventory — keep in sync with that file by hand (it
# changes rarely; a drifted allowlist just under- or over-hides a repo, it
# doesn't silently leak anything since this is an allowlist, not a denylist).
# Exception: card-only repos listed in PROJECTS.md (orca-local, a fork)
# stay off this set on purpose — see AGENTS.md. Allowlisting one gives it a
# permanent yard building via the archive ratchet, and a missing YARD slot
# fails the build.
PROJECTS_ALLOWLIST = {
    "cubby", "doc-scan", "floorprint", "folix",
    "claude-skills", "cartoon", "memekit", "sift", "purix",
    "foundry", "design-system", "cubby-site", "paperix-site",
    "floorprint-site", "mr_lender", "second-wind", "raja", "swatkats",
    "jarvis", "job-finder", "portable-artifacts", "beast_explainer",
    "smokejumper", "pandorras_box", "steadyhand", "ghostlap", "pdm-loop",
}


def line_span(s):
    """Number of lines a string occupies (0 for empty)."""
    if not s:
        return 0
    return s.count("\n") + 1


def repo_from_path(path):
    """Map an absolute cwd to a repo bucket."""
    if not path:
        return None
    parts = path.split("/")
    if "projects" in parts:
        i = parts.index("projects")
        if i + 1 < len(parts) and parts[i + 1]:
            return parts[i + 1]
        return "(projects root)"
    return "other"


def repo_from_dirname(dirname):
    """Decode the encoded project dir name when no cwd is present."""
    # e.g. -Users-abhijitbansal-projects-doc-scan  ->  /Users/.../projects/doc-scan
    # The encoding turns "/" into "-", so a hyphenated repo name can't be
    # recovered by decoding alone ("doc-scan" would become "doc"; "_" is
    # encoded as "-" too, so "beast_explainer" becomes "beast"). Match
    # allowlisted names first, longest first, so worktree subdirs
    # ("claude-skills--claude-worktrees-…") and "cubby-site" vs "cubby" resolve.
    marker = "-projects-"
    if marker in dirname:
        rest = dirname.split(marker, 1)[1]
        for name in sorted(PROJECTS_ALLOWLIST, key=len, reverse=True):
            # "_" is encoded as "-" like "/", so match the dashed form.
            enc = name.replace("_", "-")
            if rest == enc or rest.startswith(enc + "-"):
                return name
    decoded = dirname.replace("-", "/")
    return repo_from_path(decoded) or "other"


def iter_image_paths(obj):
    """Yield image file paths found anywhere in a nested input/result object."""
    if isinstance(obj, str):
        low = obj.lower()
        if low.endswith(IMAGE_EXTS) and ("/" in obj or "\\" in obj):
            yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from iter_image_paths(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from iter_image_paths(v)


def new_session():
    return {
        "session_id": None,
        "repo": None,
        "cwd": None,
        "git_branches": set(),
        "models": collections.Counter(),
        "model_tokens": collections.defaultdict(lambda: collections.Counter()),
        "model_day": collections.defaultdict(lambda: collections.defaultdict(lambda: collections.Counter())),
        "versions": set(),
        "first_ts": None,
        "last_ts": None,
        "user_msgs": 0,
        "assistant_msgs": 0,
        "prompt_chars": [],          # one entry per human prompt
        "thinking_blocks": 0,
        "tools": collections.Counter(),
        "agents": collections.Counter(),
        "skills": collections.Counter(),
        "slash_commands": collections.Counter(),
        "mcp_tools": collections.Counter(),
        "lines_added": 0,
        "lines_removed": 0,
        "files_written": 0,
        "files_edited": 0,
        "in_tokens": 0,
        "out_tokens": 0,
        "cache_read_tokens": 0,
        "cache_creation_tokens": 0,
        "web_search": 0,
        "web_fetch": 0,
        "image_paths": set(),
        "had_pr_link": False,
    }


SLASH_RE = re.compile(r"<command-name>\s*(/[^<\s]+)", re.I)


def handle_user(d, S):
    msg = d.get("message", {})
    content = msg.get("content")
    if isinstance(content, str):
        text = content
    elif isinstance(content, list):
        # only count human text blocks; tool_result blocks are tool output
        texts = [b.get("text", "") for b in content
                 if isinstance(b, dict) and b.get("type") == "text"]
        # if the message is purely tool_result, it's not a typed prompt
        is_tool_feedback = any(isinstance(b, dict) and b.get("type") == "tool_result"
                               for b in content)
        text = "\n".join(t for t in texts if t)
        # collect images from tool_result attachments too
        for p in iter_image_paths(content):
            S["image_paths"].add(p)
        if is_tool_feedback and not text:
            return  # pure tool feedback, not a human prompt
    else:
        return

    if not text.strip():
        return
    S["user_msgs"] += 1
    S["prompt_chars"].append(len(text))
    m = SLASH_RE.search(text)
    if m:
        S["slash_commands"][m.group(1).split()[0]] += 1


def handle_assistant(d, S):
    S["assistant_msgs"] += 1
    if not S["cwd"] and d.get("cwd"):
        S["cwd"] = d["cwd"]
    if d.get("gitBranch"):
        S["git_branches"].add(d["gitBranch"])
    if d.get("version"):
        S["versions"].add(d["version"])
    ts = d.get("timestamp")
    if ts:
        if S["first_ts"] is None or ts < S["first_ts"]:
            S["first_ts"] = ts
        if S["last_ts"] is None or ts > S["last_ts"]:
            S["last_ts"] = ts

    msg = d.get("message", {})
    u = msg.get("usage") or {}
    model = msg.get("model")
    if model:
        S["models"][model] += 1
        mt = S["model_tokens"][model]
        mt["messages"] += 1
        mt["in"] += u.get("input_tokens", 0) or 0
        mt["out"] += u.get("output_tokens", 0) or 0
        mt["cache_read"] += u.get("cache_read_input_tokens", 0) or 0
        mt["cache_creation"] += u.get("cache_creation_input_tokens", 0) or 0
        if ts:
            dm = S["model_day"][ts[:10]][model]
            dm["messages"] += 1
            dm["in"] += u.get("input_tokens", 0) or 0
            dm["out"] += u.get("output_tokens", 0) or 0
            dm["cache_read"] += u.get("cache_read_input_tokens", 0) or 0
            dm["cache_creation"] += u.get("cache_creation_input_tokens", 0) or 0
    S["in_tokens"] += u.get("input_tokens", 0) or 0
    S["out_tokens"] += u.get("output_tokens", 0) or 0
    S["cache_read_tokens"] += u.get("cache_read_input_tokens", 0) or 0
    S["cache_creation_tokens"] += u.get("cache_creation_input_tokens", 0) or 0
    stu = u.get("server_tool_use") or {}
    S["web_search"] += stu.get("web_search_requests", 0) or 0
    S["web_fetch"] += stu.get("web_fetch_requests", 0) or 0

    content = msg.get("content")
    if not isinstance(content, list):
        return
    for b in content:
        if not isinstance(b, dict):
            continue
        bt = b.get("type")
        if bt == "thinking":
            S["thinking_blocks"] += 1
        elif bt == "tool_use":
            name = b.get("name", "?")
            S["tools"][name] += 1
            inp = b.get("input", {}) or {}
            if name.startswith("mcp__"):
                S["mcp_tools"][name] += 1
            if name in ("Agent", "Task"):
                # subagent_type is a fixed, catalog-style value ("general-purpose",
                # "ecc:code-reviewer", "Explore") — safe for a public repo. The
                # `description` fallback is freeform prose written per-dispatch
                # and has been observed to contain private-repo task detail
                # verbatim (e.g. "Implement X1: Add-items-to-collection flow in
                # Cubby iOS app") — never fall back to it here; that field only
                # feeds an internal counter that never reaches the public site.
                st = inp.get("subagent_type") or "(unnamed dispatch)"
                S["agents"][st] += 1
            if name == "Skill":
                S["skills"][inp.get("skill", "?")] += 1
            if name == "Write":
                S["files_written"] += 1
                S["lines_added"] += line_span(str(inp.get("content", "")))
            elif name == "Edit":
                S["files_edited"] += 1
                S["lines_added"] += line_span(str(inp.get("new_string", "")))
                S["lines_removed"] += line_span(str(inp.get("old_string", "")))
            elif name == "MultiEdit":
                for e in inp.get("edits", []) or []:
                    if isinstance(e, dict):
                        S["files_edited"] += 1
                        S["lines_added"] += line_span(str(e.get("new_string", "")))
                        S["lines_removed"] += line_span(str(e.get("old_string", "")))
            # any image paths referenced by tool inputs (Read/SendUserFile/etc)
            for p in iter_image_paths(inp):
                S["image_paths"].add(p)


def parse_file(path, dirname):
    S = new_session()
    S["session_id"] = os.path.splitext(os.path.basename(path))[0]
    try:
        with open(path, "r", errors="replace") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    d = json.loads(line)
                except Exception:
                    continue
                t = d.get("type")
                if t == "user":
                    handle_user(d, S)
                elif t == "assistant":
                    handle_assistant(d, S)
                elif t == "pr-link":
                    S["had_pr_link"] = True
                elif t == "attachment":
                    for p in iter_image_paths(d):
                        S["image_paths"].add(p)
    except Exception:
        return None
    # resolve repo
    S["repo"] = repo_from_path(S["cwd"]) or repo_from_dirname(dirname)
    return S


def main():
    files = glob.glob(os.path.join(ROOT, "**", "*.jsonl"), recursive=True)
    sessions = []
    parsed = skipped = 0
    for path in files:
        dirname = os.path.basename(os.path.dirname(path))
        S = parse_file(path, dirname)
        if S is None:
            skipped += 1
            continue
        # skip empty sessions (no human + no assistant content)
        if S["user_msgs"] == 0 and S["assistant_msgs"] == 0:
            skipped += 1
            continue
        parsed += 1
        sessions.append(S)

    # ---- aggregate ----
    repos = collections.defaultdict(lambda: {
        "sessions": 0, "user_msgs": 0, "assistant_msgs": 0,
        "lines_added": 0, "lines_removed": 0, "files_written": 0, "files_edited": 0,
        "in_tokens": 0, "out_tokens": 0, "cache_read_tokens": 0, "cache_creation_tokens": 0,
        "tools": collections.Counter(), "prompt_chars": [],
        "first_ts": None, "last_ts": None, "models": collections.Counter(),
        "agents": collections.Counter(), "skills": collections.Counter(),
        "image_paths": set(),
    })

    g_tools = collections.Counter()
    g_agents = collections.Counter()
    g_skills = collections.Counter()
    g_slash = collections.Counter()
    g_mcp = collections.Counter()
    g_models = collections.Counter()
    g_versions = collections.Counter()
    g_prompt_chars = []
    daily = collections.Counter()            # date -> sessions active
    daily_tokens = collections.Counter()     # date -> out tokens
    daily_lines = collections.Counter()      # date -> lines added
    day_full = collections.defaultdict(collections.Counter)  # date -> full per-day counters (archived)
    # date -> {"tools"/"agents"/"skills"/"slash"/"mcp"/"models": Counter} —
    # archived alongside the scalars so the breakdown cards (top tools,
    # model mix, tool_by_month, model_breakdown) also survive the purge,
    # not just the daily series/totals.
    day_nested = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))
    tool_by_month = collections.defaultdict(collections.Counter)
    all_images = set()
    g_model_tokens = collections.defaultdict(lambda: collections.Counter())
    g_model_day = collections.defaultdict(lambda: collections.defaultdict(lambda: collections.Counter()))

    totals = collections.Counter()

    for S in sessions:
        r = S["repo"]
        R = repos[r]
        R["sessions"] += 1
        for k in ("user_msgs", "assistant_msgs", "lines_added", "lines_removed",
                  "files_written", "files_edited", "in_tokens", "out_tokens",
                  "cache_read_tokens", "cache_creation_tokens"):
            R[k] += S[k]
            totals[k] += S[k]
        R["tools"].update(S["tools"])
        R["agents"].update(S["agents"])
        R["skills"].update(S["skills"])
        R["models"].update(S["models"])
        R["prompt_chars"].extend(S["prompt_chars"])
        R["image_paths"].update(S["image_paths"])
        if S["first_ts"] and (R["first_ts"] is None or S["first_ts"] < R["first_ts"]):
            R["first_ts"] = S["first_ts"]
        if S["last_ts"] and (R["last_ts"] is None or S["last_ts"] > R["last_ts"]):
            R["last_ts"] = S["last_ts"]

        g_tools.update(S["tools"])
        g_agents.update(S["agents"])
        g_skills.update(S["skills"])
        g_slash.update(S["slash_commands"])
        g_mcp.update(S["mcp_tools"])
        g_models.update(S["models"])
        for model, mt in S["model_tokens"].items():
            g_model_tokens[model].update(mt)
        for day, models in S["model_day"].items():
            for model, dm in models.items():
                g_model_day[day][model].update(dm)
        for v in S["versions"]:
            g_versions[v] += 1
        g_prompt_chars.extend(S["prompt_chars"])
        all_images.update(S["image_paths"])
        totals["sessions"] += 1
        totals["thinking_blocks"] += S["thinking_blocks"]
        totals["web_search"] += S["web_search"]
        totals["web_fetch"] += S["web_fetch"]

        if S["first_ts"]:
            day = S["first_ts"][:10]
            month = S["first_ts"][:7]
            daily[day] += 1
            daily_tokens[day] += S["out_tokens"]
            daily_lines[day] += S["lines_added"]
            rec = day_full[day]
            rec["sessions"] += 1
            rec["thinking_blocks"] += S["thinking_blocks"]
            rec["web_search"] += S["web_search"]
            rec["web_fetch"] += S["web_fetch"]
            for k in DAY_FIELDS:
                rec[k] += S[k]
            nested = day_nested[day]
            nested["tools"].update(S["tools"])
            nested["agents"].update(S["agents"])
            nested["skills"].update(S["skills"])
            nested["slash"].update(S["slash_commands"])
            nested["mcp"].update(S["mcp_tools"])
            nested["models"].update(S["models"])
            for tool, c in S["tools"].items():
                tool_by_month[month][tool] += c

    # existing images on disk (for gallery)
    existing_images = sorted(p for p in all_images if os.path.isfile(p))

    def pct(vals, p):
        if not vals:
            return 0
        s = sorted(vals)
        k = int(round((p / 100) * (len(s) - 1)))
        return s[k]

    def summarize_prompts(vals):
        if not vals:
            return {"count": 0, "avg": 0, "median": 0, "p90": 0, "max": 0,
                    "avg_tokens": 0, "hist": []}
        avg = sum(vals) / len(vals)
        # histogram buckets by char length
        buckets = [(0, 50), (50, 150), (150, 400), (400, 1000),
                   (1000, 3000), (3000, 10**9)]
        labels = ["<50", "50-150", "150-400", "400-1k", "1k-3k", "3k+"]
        hist = [0] * len(buckets)
        for v in vals:
            for i, (lo, hi) in enumerate(buckets):
                if lo <= v < hi:
                    hist[i] += 1
                    break
        return {
            "count": len(vals),
            "avg": round(avg, 1),
            "median": pct(vals, 50),
            "p90": pct(vals, 90),
            "max": max(vals),
            "avg_tokens": round(avg / CHARS_PER_TOKEN, 1),
            "hist": list(zip(labels, hist)),
        }

    # Per-repo rollups for THIS run's transcript window, in archive shape
    # (nested breakdowns stay full maps here; they are trimmed to
    # most_common only when data/stats.json is finally written, so the
    # archive keeps the long tail across runs).
    live_repos = {}
    for r, R in repos.items():
        # Privacy allowlist: only PROJECTS.md-listed repos get a per-repo
        # breakdown in the committed, public data/stats.json. Every OTHER
        # repo's activity still counts in the site-wide `totals` above
        # (already accumulated before this filter runs) — only the
        # per-repo row is dropped. See module docstring.
        if r not in PROJECTS_ALLOWLIST:
            continue
        live_repos[r] = {
            "sessions": R["sessions"],
            "user_msgs": R["user_msgs"],
            "assistant_msgs": R["assistant_msgs"],
            "lines_added": R["lines_added"],
            "lines_removed": R["lines_removed"],
            "files_written": R["files_written"],
            "files_edited": R["files_edited"],
            "in_tokens": R["in_tokens"],
            "out_tokens": R["out_tokens"],
            "cache_read_tokens": R["cache_read_tokens"],
            "cache_creation_tokens": R["cache_creation_tokens"],
            "tools": dict(R["tools"]),
            "agents": dict(R["agents"]),
            "skills": dict(R["skills"]),
            "models": dict(R["models"]),
            "prompts": summarize_prompts(R["prompt_chars"]),
            "first_ts": R["first_ts"],
            "last_ts": R["last_ts"],
            "image_count": len(R["image_paths"]),
        }

    all_ts = [S["first_ts"] for S in sessions if S["first_ts"]] + \
             [S["last_ts"] for S in sessions if S["last_ts"]]
    date_min = min(all_ts)[:10] if all_ts else None
    date_max = max(all_ts)[:10] if all_ts else None

    # ---- merge this run's per-day aggregates into the persistent archive ----
    NESTED_FIELDS = ("tools", "agents", "skills", "slash", "mcp", "models")
    archive_days = {}
    archive_repos = {}
    if os.path.exists(ARCHIVE):
        try:
            with open(ARCHIVE) as fh:
                loaded = json.load(fh)
            if not (isinstance(loaded, dict) and isinstance(loaded.get("days"), dict)):
                raise ValueError("expected top-level {'days': {...}}")
            archive_days = loaded["days"]
            archive_repos = loaded.get("repos") or {}
            if not isinstance(archive_repos, dict):
                raise ValueError("expected 'repos' to be a mapping")
        except Exception as e:
            raise SystemExit(
                f"ERROR: {ARCHIVE} exists but is unreadable ({e}) — refusing to "
                "overwrite the accreted history; fix or remove the file and rerun."
            )

    def merged_counter(old_map, live_counter):
        out = {k: int(v) for k, v in (old_map or {}).items()}
        for name, cnt in (live_counter or {}).items():
            out[name] = max(out.get(name, 0), int(cnt))
        return out

    for day in set(day_full) | set(d for d in g_model_day):
        old = archive_days.get(day, {})
        merged = dict(old)
        for k, v in day_full.get(day, {}).items():
            merged[k] = max(int(old.get(k, 0) or 0), int(v))
        nested = day_nested.get(day, {})
        for k in NESTED_FIELDS:
            if nested.get(k) or old.get(k):
                merged[k] = merged_counter(old.get(k), nested.get(k))
        live_mt = g_model_day.get(day, {})
        if live_mt or old.get("model_tokens"):
            mt_out = {m: {f: int(c) for f, c in fields.items()}
                      for m, fields in (old.get("model_tokens") or {}).items()}
            for m, fields in live_mt.items():
                tm = mt_out.setdefault(m, {})
                for f, cnt in fields.items():
                    tm[f] = max(tm.get(f, 0), int(cnt))
            merged["model_tokens"] = mt_out
        archive_days[day] = merged

    # ---- merge this run's per-repo rollups into the persistent archive ----
    REPO_SCALARS = (
        "sessions", "user_msgs", "assistant_msgs", "lines_added",
        "lines_removed", "files_written", "files_edited", "in_tokens",
        "out_tokens", "cache_read_tokens", "cache_creation_tokens",
        "image_count",
    )
    REPO_NESTED = ("tools", "agents", "skills", "models")
    for r in set(archive_repos) | set(live_repos):
        # A repo can only leave via the allowlist, never via a purge — and
        # "leave" has to mean DROPPED, not skipped. `continue` alone would
        # leave a de-allowlisted row sitting in the archive to be
        # re-serialized and re-published on every subsequent run, which is
        # the exact opposite of what removing it from PROJECTS.md means.
        if r not in PROJECTS_ALLOWLIST:
            archive_repos.pop(r, None)
            continue
        old = archive_repos.get(r) or {}
        live = live_repos.get(r) or {}
        merged = dict(old)
        for k in REPO_SCALARS:
            merged[k] = max(int(old.get(k, 0) or 0), int(live.get(k, 0) or 0))
        for k in REPO_NESTED:
            if live.get(k) or old.get(k):
                merged[k] = merged_counter(old.get(k), live.get(k))
        # Timestamps bracket rather than max: first_ts is the earliest
        # session ever seen, last_ts the most recent.
        stamps = [t for t in (old.get("first_ts"), live.get("first_ts")) if t]
        merged["first_ts"] = min(stamps) if stamps else None
        stamps = [t for t in (old.get("last_ts"), live.get("last_ts")) if t]
        merged["last_ts"] = max(stamps) if stamps else None
        # Percentiles can't be merged across windows — keep this run's when
        # it saw any of the repo's sessions, otherwise carry the last set
        # that was computed from real transcripts.
        # Percentiles can't be summed across windows, so keep whichever
        # distribution was computed from more prompts. Preferring the live
        # one unconditionally would let a single stray session in a dormant
        # repo overwrite a 636-prompt distribution with a 1-prompt one —
        # the one field that would break this file's never-shrinks rule.
        def prompt_count(rec):
            return ((rec or {}).get("prompts") or {}).get("count", 0)
        merged["prompts"] = (live if prompt_count(live) >= prompt_count(old) else old).get("prompts")
        archive_repos[r] = merged

    # Allowlist again at the point of writing, not only at the merge: the
    # public file's guarantee should not depend on the archive being clean.
    repo_out = [{
        "repo": r,
        **{k: R.get(k, 0) for k in REPO_SCALARS},
        "top_tools": collections.Counter(R.get("tools") or {}).most_common(6),
        "top_agents": collections.Counter(R.get("agents") or {}).most_common(5),
        "top_skills": collections.Counter(R.get("skills") or {}).most_common(5),
        "models": collections.Counter(R.get("models") or {}).most_common(),
        "prompts": R.get("prompts"),
        "first_ts": R.get("first_ts"),
        "last_ts": R.get("last_ts"),
    } for r, R in archive_repos.items() if r in PROJECTS_ALLOWLIST]
    repo_out.sort(key=lambda x: x["lines_added"], reverse=True)

    with open(ARCHIVE, "w") as fh:
        json.dump({
            "note": ("Per-day aggregates accreted across parse_sessions.py runs; "
                     "survives the ~30-day local transcript purge. Scalars plus "
                     "tools/agents/skills/slash/mcp/models breakdowns and "
                     "per-model token counters; merge rule is per-field max (a "
                     "past day's true counts never shrink). Days before "
                     "2026-06-10 were recovered from an earlier stats.json "
                     "snapshot and only carry sessions/out_tokens/lines_added. "
                     "Per-repo rollups accrete under 'repos' on the same "
                     "max rule for scalars and breakdowns, so a repo keeps "
                     "its building on the yard once earned; first_ts/last_ts "
                     "bracket rather than max, and 'prompts' keeps whichever "
                     "distribution was computed from more prompts. Rows there "
                     "predating 2026-09-06 were recovered from this repo's "
                     "own committed stats.json history by "
                     "scripts/stats/seed_repo_archive.py. Live-window-only by "
                     "design: versions."),
            "days": {d: archive_days[d] for d in sorted(archive_days)},
            "repos": {r: archive_repos[r] for r in sorted(archive_repos)},
        }, fh, indent=2)
        fh.write("\n")

    # Fold the archive's surplus over this run's live coverage into every
    # aggregate: for each day and field, add max(0, archived - live). For
    # fully-live days the delta is 0; for purged days the delta is the whole
    # archived value; for a partially-purged boundary day it's exactly the
    # lost remainder — totals, breakdowns, and the daily series all stay
    # consistent with each other.
    for day, rec in archive_days.items():
        month = day[:7]
        live_scal = day_full.get(day, {})
        live_nest = day_nested.get(day, {})
        live_mt = g_model_day.get(day, {})
        for k, v in rec.items():
            if k in NESTED_FIELDS or k == "model_tokens":
                continue
            delta = int(v) - int(live_scal.get(k, 0))
            if delta > 0:
                totals[k] += delta
        for k, target in (("tools", g_tools), ("agents", g_agents),
                          ("skills", g_skills), ("slash", g_slash),
                          ("mcp", g_mcp), ("models", g_models)):
            for name, cnt in (rec.get(k) or {}).items():
                delta = int(cnt) - int((live_nest.get(k) or {}).get(name, 0))
                if delta > 0:
                    target[name] += delta
                    if k == "tools":
                        tool_by_month[month][name] += delta
        for m, fields in (rec.get("model_tokens") or {}).items():
            for f, cnt in fields.items():
                delta = int(cnt) - int(live_mt.get(m, {}).get(f, 0))
                if delta > 0:
                    g_model_tokens[m][f] += delta
                    g_model_day[day][m][f] += delta

    if archive_days:
        archive_min, archive_max = min(archive_days), max(archive_days)
        date_min = min(date_min, archive_min) if date_min else archive_min
        date_max = max(date_max, archive_max) if date_max else archive_max
        daily = {d: r.get("sessions", 0) for d, r in archive_days.items()}
        daily_tokens = {d: r.get("out_tokens", 0) for d, r in archive_days.items()}
        daily_lines = {d: r.get("lines_added", 0) for d, r in archive_days.items()}

    # ---- model breakdown: all-time + rolling windows (calendar-inclusive, UTC) ----
    today = datetime.now(timezone.utc).date()
    cutoff_7 = today - timedelta(days=6)
    cutoff_90 = today - timedelta(days=89)

    def model_rows(counters):
        rows = []
        for model, c in counters.items():
            rows.append({
                "model": model,
                "messages": c.get("messages", 0),
                "in_tokens": c.get("in", 0),
                "out_tokens": c.get("out", 0),
                "cache_read_tokens": c.get("cache_read", 0),
                "cache_creation_tokens": c.get("cache_creation", 0),
            })
        rows.sort(key=lambda r: r["out_tokens"], reverse=True)
        return rows

    window_7 = collections.defaultdict(lambda: collections.Counter())
    window_90 = collections.defaultdict(lambda: collections.Counter())
    for day, models in g_model_day.items():
        try:
            day_date = datetime.strptime(day, "%Y-%m-%d").date()
        except ValueError:
            continue
        for model, dm in models.items():
            if day_date >= cutoff_90:
                window_90[model].update(dm)
            if day_date >= cutoff_7:
                window_7[model].update(dm)

    model_breakdown = {
        "window": {
            "today": today.isoformat(),
            "cutoff_7d": cutoff_7.isoformat(),
            "cutoff_90d": cutoff_90.isoformat(),
            "last_activity": date_max,
        },
        "all": model_rows(g_model_tokens),
        "last_7d": model_rows(window_7),
        "last_90d": model_rows(window_90),
    }

    out = {
        "meta": {
            "files_found": len(files),
            "sessions_parsed": parsed,
            "sessions_skipped": skipped,
            "date_min": date_min,
            "date_max": date_max,
            "chars_per_token": CHARS_PER_TOKEN,
        },
        "totals": dict(totals),
        "repos": repo_out,
        "global_prompts": summarize_prompts(g_prompt_chars),
        "top_tools": g_tools.most_common(30),
        "top_agents": g_agents.most_common(20),
        "top_skills": g_skills.most_common(25),
        "top_slash": g_slash.most_common(25),
        "top_mcp": g_mcp.most_common(20),
        "models": g_models.most_common(),
        "model_breakdown": model_breakdown,
        "versions": g_versions.most_common(),
        "daily_sessions": sorted(daily.items()),
        "daily_out_tokens": sorted(daily_tokens.items()),
        "daily_lines": sorted(daily_lines.items()),
        "tool_by_month": {m: c.most_common(8) for m, c in sorted(tool_by_month.items())},
        # No "sample" path list here (cc-dashboard's own schema has one, for
        # its private local gallery view): those paths are absolute local
        # filesystem paths (/Users/abhijitbansal/...) spanning every local
        # project directory, allowlist or not — real leak, confirmed present
        # in an earlier run of this data. Nothing in this site's components
        # reads `images` at all, so there's no functional reason to carry it.
        "images": {
            "referenced": len(all_images),
            "existing_on_disk": len(existing_images),
        },
    }

    with open(OUT, "w") as fh:
        json.dump(out, fh, indent=2)
        fh.write("\n")
    print(f"files_found      : {len(files)}")
    print(f"sessions_parsed  : {parsed}")
    print(f"sessions_skipped : {skipped}")
    print(f"date range       : {date_min} -> {date_max}")
    print(f"repos (public)   : {len(repo_out)}")
    print(f"total out tokens : {totals['out_tokens']:,}")
    print(f"total lines added: {totals['lines_added']:,}")
    print(f"images on disk   : {len(existing_images)} / {len(all_images)} referenced")
    print(f"models (7d)      : {[(r['model'], r['out_tokens']) for r in model_breakdown['last_7d']]}")
    print(f"models (90d)     : {[(r['model'], r['out_tokens']) for r in model_breakdown['last_90d']]}")
    print(f"wrote            : {OUT}")


if __name__ == "__main__":
    main()
