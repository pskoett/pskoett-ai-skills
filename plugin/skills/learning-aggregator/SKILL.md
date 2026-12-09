---
name: learning-aggregator
description: '[Beta] Cross-session analysis of accumulated .learnings/ files. Reads all entries, groups by pattern_key, computes recurrence across sessions, and outputs ranked promotion candidates. This is the outer loop''s inspect step — it turns raw learning data into actionable gap reports. Use on a regular cadence (weekly, before major tasks, or at session start for critical projects). Can be invoked manually or scheduled.'
user-invocable: true
argument-hint: '[--since YYYY-MM-DD] [--min-recurrence N] [--area AREA]'
---

# Learning Aggregator

Reads accumulated `.learnings/` files across all sessions, finds patterns, and produces a ranked list of promotion candidates. This is the outer loop's **inspect** step.

Without this skill, `.learnings/` is a write-only log. Patterns accumulate but nobody synthesizes them. The same gap resurfaces two weeks later because no one looked.

## When to Use

- **Weekly cadence** — scheduled or manual, review accumulated learnings
- **Before major tasks** — check if the task area has known patterns
- **After a burst of sessions** — consolidate findings from a sprint or incident
- **When an entry's `Recurrence-Count` reaches the promotion threshold (>= 3)** — verify the candidate with full context

## What It Produces

A **gap report** — a ranked list of patterns that have crossed (or are approaching) the promotion threshold, with evidence and recommended actions.

## Step 1: Read All Learning Files

Read these files in `.learnings/`:

| File | Contains |
|------|----------|
| `LEARNINGS.md` | Corrections, knowledge gaps, best practices, recurring patterns |
| `ERRORS.md` | Command failures, API errors, exceptions |
| `FEATURE_REQUESTS.md` | Missing capabilities |
| `HEALS.md` | Verified runtime recoveries filed by `self-healing` — including `Handoff` blocks flagging recurring patterns ready for promotion |

Parse each entry's metadata:
- `Pattern-Key` — the stable deduplication key
- `Recurrence-Count` — how many times this pattern has been seen
- `First-Seen` / `Last-Seen` — date range
- `Priority` — low / medium / high / critical
- `Status` — pending / in_progress / resolved / wont_fix / promoted / promoted_to_skill (the writer's vocabulary; promotion readiness is computed from `Recurrence-Count`, not stored as a status)
- `Area` — frontend / backend / infra / tests / docs / config
- `Related Files` — which parts of the codebase are affected
- `Source` — conversation / error / user_feedback / simplify-and-harden
- `Tags` — free-form labels
- `Task-ID`, `Session-ID`, `Occurrence-ID`, `Source-Ref`, `Copied-From` — optional provenance
  fields from newer writers

## Step 2: Group and Aggregate

Build canonical occurrences before grouping:

1. Collapse copied entries with the same entry ID and normalized content, even when they appear in
   multiple repo locations.
2. Collapse matching `Occurrence-ID` values across `.learnings/`, cloud/local mirrors, forks,
   forwarded transcripts, and trace sources.
3. When `Occurrence-ID` is absent, use explicit `Task-ID`, `Session-ID`, `Source-Ref`, and
   `Copied-From` lineage plus normalized evidence to identify copies. Do not infer independence from
   different file paths or snapshot/commit IDs alone.
4. Treat one `.learnings` entry and one trace event describing the same task occurrence as one
   occurrence, while retaining both source references as corroborating evidence.
5. For legacy entries without stable task/session provenance, label lineage `unknown`. They may
   contribute their declared recurrence once per canonical entry, but all unknown-lineage evidence
   counts as at most one distinct task and cannot by itself prove the cross-task threshold.

Then group canonical occurrences by `Pattern-Key`. For each group:

1. **Count deduplicated recurrences** across canonical occurrences. Do not sum duplicate copies of
   the same entry's `Recurrence-Count`.
2. **Count distinct tasks** from stable task/session lineage, not source-file count
3. **Compute time window** — days between First-Seen and Last-Seen
4. **Collect all related files** — union of all entries' file references
5. **Take highest priority** across entries in the group
6. **Collect evidence** — the Summary and Details from each entry

For entries without a `Pattern-Key`, use conservative grouping only:
- **Exact match**: Same `Area` AND at least 2 identical `Tags`
- **File overlap**: Same `Related Files` path (exact path match, not substring)
- **Do NOT fuzzy-match** on Summary text — false groupings are worse than ungrouped entries

Flag ungrouped entries separately with a recommendation to assign a `Pattern-Key`. Ungrouped entries are common and expected — they may be one-off issues or genuinely novel problems.

## Step 3: Rank and Classify

### Promotion Threshold
An entry is **promotion-ready** when:
- `Recurrence-Count >= 3` across the group
- Seen in `>= 2 distinct tasks` proven by stable provenance
- Within a `30-day window`

Statuses are part of promotion state, not just display metadata:

- `promoted`, `promoted_to_skill`, `resolved`, and `wont_fix` are terminal for the recorded
  occurrence. Keep them as history, but do not surface a terminal-only group as promotion-ready.
- If a newer `pending` or `in_progress` occurrence appears after the latest terminal event, classify
  it as a regression/reopened pattern and compute readiness from the post-terminal occurrences.
- A `Handoff` block is evidence that the threshold was previously reached, not permission to
  re-promote an already terminal pattern.

### Approaching Threshold
An entry is **approaching** when:
- `Recurrence-Count >= 2` or
- `Priority: high/critical` with any recurrence

### Classification
For each promotion candidate, classify the gap type and select the **highest feasible fix tier** before recommending prose instructions (code/API design -> executable lint/type/schema/test check -> instructions/skill only when not mechanically enforceable):

| Gap Type | Signal | Preferred Fix Target |
|----------|--------|----------------------|
| **API / architecture gap** | Footgun API, unsafe default, or unclear module boundary agents misuse | Refactor API, safe default, or module boundary in code |
| **Constraint gap** | Mechanically checkable invariant violated repeatedly | Add lint rule, type/schema check, preinstall/CI check, or regression test (and retire redundant prose) |
| **Tool gap** | Agent improvised around missing capability | Add or update MCP tool / script |
| **Skill gap** | Same multi-step workflow keeps failing across repos | Create or update a skill (use `/skill-creator`, validate with `quick_validate.py`, register `skill-check` eval) |
| **Knowledge gap** | Irreducible project fact or convention that code and checks cannot enforce | Update project instruction files (`CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md`) or add a retrieval pointer |
| **Ambiguity** | Conflicting interpretations of spec/prompt | Tighten spec/instructions or add examples |
| **Reasoning failure** | Agent had the knowledge but reasoned wrong | Constrain in code/types if possible; otherwise add explicit decision rules |

## Step 4: Produce Gap Report

Output a structured report:

```markdown
## Learning Aggregator: Gap Report

**Scan date:** YYYY-MM-DD
**Period:** [since date] to [now]
**Entries scanned:** N
**Patterns found:** N
**Promotion-ready:** N
**Approaching threshold:** N

### Promotion-Ready Patterns

#### 1. [Pattern-Key] — [Summary]

- **Recurrence:** N times across M tasks
- **Window:** First-Seen → Last-Seen
- **Priority:** high
- **Gap type:** constraint gap  # api/architecture | constraint | tool | skill | knowledge | ambiguity | reasoning
- **Promotion tier:** executable check  # code/api | executable check | instructions/skill
- **Area:** backend
- **Related files:** path/to/file.ext
- **Evidence:**
  - [LRN-YYYYMMDD-001] Summary of first occurrence
  - [LRN-YYYYMMDD-002] Summary of second occurrence
  - [ERR-YYYYMMDD-001] Summary of related error
- **Recommended action:** Add [lint rule / type check / test / code fix] enforcing "[invariant]" (or, only if not mechanically enforceable, add concise rule to `CLAUDE.md`/`AGENTS.md`/`.github/copilot-instructions.md`)
- **Eval candidate:** Yes — [description of what to test]

#### 2. ...

### Approaching Threshold

#### 1. [Pattern-Key] — [Summary]
- **Recurrence:** 2 times across 1 task
- **Needs:** 1 more recurrence or 1 more distinct task
- ...

### Ungrouped Entries (no Pattern-Key)

- [LRN-YYYYMMDD-005] "Summary" — needs pattern_key assignment
- ...

### Dismissed / Stale

- Entries with Last-Seen > 90 days ago and Status: pending → recommend dismissal
- Terminal-only patterns → report as historical, not promotion-ready
- Legacy groups without enough stable task provenance → report as unverified cross-task recurrence
```

## Step 5: Handoff

The gap report feeds into:

1. **self-improvement skill** — the main agent follows its constraint-first promotion workflow to revalidate candidates, prefer code/API or executable-check diffs over instruction edits, show proposed diffs, and apply human-approved changes. Pass the Pattern-Key, evidence, recurrence, gap type, promotion tier, recommended action, related files, and tracker. No dedicated agent preset is required.
2. **eval-creator skill** — takes eval candidates and creates permanent test cases
3. **Human review** — for patterns classified as "reasoning failure" or "ambiguity" (these need human judgment)

## Filtering

- `--since YYYY-MM-DD` — only scan entries after this date
- `--min-recurrence N` — raise the promotion threshold
- `--area AREA` — filter to a specific area (frontend, backend, etc.)
- `--deep` — also analyze available native session history and git/provider records (see Session History Analysis below)

## Session History Analysis

The outer loop reads from two complementary sources:

| Source | What it is | Cadence | Cost |
|--------|-----------|---------|------|
| `.learnings/` | Explicit entries written by self-improvement during sessions. Agent's own reflections: corrections, knowledge gaps, recurring patterns it noticed. | Every session (hot path) | Near-zero |
| Session & git history | Prior session transcripts exposed natively by your coding agent (e.g., Amp thread search/read, Claude Code/Codex/Copilot session history) plus git/provider records (commits, PR reviews, CI runs, issues). | Weekly or on-demand (cold path) | Higher — only run at cadence |

The default mode reads `.learnings/` and produces a gap report from what the agent explicitly logged. The `--deep` mode also analyzes available session history and git/provider records, then merges findings from both sources.

### Why both sources matter

`.learnings/` captures what the agent **noticed and chose to log** — a curated subset. Session and git history capture **what actually happened**, including patterns the agent worked around, retried, or never recognized as failures.

Examples of patterns visible in history but absent from `.learnings/`:

- **Retry loops**: The same tool call repeated 3+ times with small variations, or repeated fixup commits/CI reruns for the same failure. The agent eventually got it right but never logged the initial failures.
- **Silent user corrections**: The user said "no, that's wrong" mid-flow, or left a PR review comment correcting an approach. The agent corrected course but didn't log the misunderstanding.
- **Worked-around test failures**: A test failed, the agent changed approach, the new approach passed, the original failure was forgotten.
- **Context handoff causes**: Which drift signals actually triggered handoffs (from `.context-surfing/handoff-*.md` or session transcripts), not just that handoffs happened.
- **Reverts and follow-up fixes**: Commits or PRs that reverted or patched recently landed changes.

These patterns are high-value for the outer loop because the agent can't reliably self-report them.

### When to trigger --deep mode

History analysis is **not** per-session. It's cadenced:

- **Weekly scheduled** (recommended minimum): after a sprint or burst of sessions
- **Post-incident**: when something went wrong and you want to understand why
- **Pre-promotion**: before committing a pattern to project instruction files, verify it actually recurs in real sessions
- **Manual invocation**: `/learning-aggregator --deep --since 7d`

Running deep analysis per-session burns tokens without producing new signal — cross-session patterns only emerge over multiple sessions.

### Reading available history sources

When `--deep` is requested, use only the supported, authorized history sources available in the current environment — no third-party capture CLI is required:

1. **Native coding-agent session history** (when exposed by the host):
   - **Amp:** discover `find_thread` and read candidate threads with `read_thread` (full history when checking corrections or decisions).
   - **Claude Code, Codex, Copilot, and other agents:** use the host's supported session-history tools or user-supplied transcripts/links.
2. **Git and git-provider history** (always available in git repos):
   - Local git history (`git log --since=<date>`, revert commits, repeated fixups on the same files).
   - Git provider records via supported CLI/API tools (e.g., `gh` for GitHub or `glab` for GitLab: PR/MR review comments, requested changes, failed CI checks, linked issues).
3. **Structured local session artifacts**, when present:
   - Handoff files in `.context-surfing/handoff-*.md` (drift signals, exit reasons, modified context files).

Respect audience and authorization boundaries: only read sources whose content may be shared in the current context, and omit secrets or unrelated personal data.

If no session or git-provider history source is available, or the queried source returns zero sessions/records for the window, `--deep` falls back to `.learnings/`-only mode and reports the exact limitation in the gap report. An empty history query is not evidence that no sessions or recurrences occurred.

### What to extract from history

For each session, PR/MR, or commit cluster within the time window, inspect the available record and look for:

1. **Tool call repetition / CI churn** — same tool + similar args > 3 times, or repeated fixup commits/reruns on the same failure → Pattern-key: `retry-loop.<tool>`
2. **User correction markers** — user messages or PR review comments saying "no", "wrong", "actually", "instead" after an agent action → Pattern-key: `correction.<area>`
3. **Error patterns in tool or CI output** — error, failed, Traceback, etc. are candidate signals, not proof of failure; corroborate with recorded exit/check status → Pattern-key: `error.<category>`
4. **Handoff triggers** — context-surfing exit events and which drift signals fired → Pattern-key: `drift.<signal>`
5. **Approach changes & reverts** — agent switching strategy mid-task without explicit pivot, or follow-up revert/fix PRs → Pattern-key: `approach-switch.<domain>`
6. **Efficiency anomalies** — sessions with disproportionate turns/cost vs output (when exposed by the host) → Pattern-key: `cost.<task-type>`

Each finding is normalized to the same taxonomy as self-improvement (`harden.input_validation`, `simplify.dead_code`, etc.) where possible. Preserve the source type, stable session/PR/commit ID, and task lineage needed to deduplicate it against `.learnings/` evidence.

### How the two sources merge in the gap report

When `--deep` runs, each pattern in the gap report gets a `sources` field:

```yaml
promotion_ready:
  - pattern_key: "harden.input_validation"
    recurrence_count: 5
    sources:
      - .learnings/LEARNINGS.md (3 entries)
      - session-history (2 occurrences across 2 sessions)
      - git-provider (2 PR review comments across 2 PRs)
    confidence: high  # appears in both explicit learnings and history
    evidence:
      - "LRN-20260401-001: Missing bounds check on pagination"
      - "session:T-019d01b5: Retry loop on /api/search — pageSize rejected 4 times"
      - "pr:#142: Review comment 'validate before DB query'"
    source_refs:
      - session:T-019d01b5
      - pr:#142
```

A pattern in both `.learnings/` and session/git history is higher confidence than one from either alone. A pattern only in `.learnings/` might be over-logged by a diligent agent. A pattern only in history might be noise. The overlap is where the signal is strongest.

### Source compatibility

Any documented native agent session history or git provider source may serve as a `--deep` history source when the environment exposes:

- A way to list or search recent sessions, PRs/MRs, or commits within a date window (with stable ID and timestamp)
- The ability to read the session transcript, review comments, or diff/check details
- Stable task, session, or PR lineage for deduplication

Do not scrape undocumented private transcript locations or install third-party capture adapters when no documented source is available. Any source must emit the same stable task/session/source lineage and occurrence fingerprints used by Step 2. Report unsupported or empty sources instead of treating them as independent evidence.

## Persistence

Reads `.learnings/` from the working directory. This is the only persistence mode — the skill does not integrate with external memory backends in interactive sessions. For CI-side durable storage across workflow runs, see `learning-aggregator-ci`, which can optionally back its state with gh-aw's `repo-memory` (git-branch persistence). The resulting branch is a normal git branch and can be fetched locally if desired, but the interactive skill itself only reads local files.

### Tracker-id in gap reports

Each promotion candidate in the gap report includes a `tracker` field set to the pattern-key. The `self-improvement` promotion workflow preserves it in the handoff and optionally as a comment in project instruction files; `eval-creator` references it in eval cases. To audit inline provenance where enabled, search for `tracker:[pattern-key]` across the repo and GitHub.

## What This Skill Does NOT Do

- Does not modify `.learnings/` files (read-only analysis)
- Does not apply promotions (that's the human-gated self-improvement workflow)
- Does not create evals (that's eval-creator)
- Does not fix code or run tests
- Does not replace human judgment for ambiguous patterns
- Does not run `--deep` history analysis per-session — only on cadence or explicit invocation
- Does not require any third-party session capture tool — falls back to `.learnings/`-only mode when session/provider history sources are unavailable
