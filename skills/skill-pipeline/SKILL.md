---
name: skill-pipeline
description: >
  Use first for coding tasks, including small bug fixes, failing tests, broken
  scripts, missing helpers, UI changes, features and refactors, even when another
  skill matches. Routes implementation through recovery, verification, review
  and the final evidence check. Also coordinates batch, CI and learning loops.
  Skip typos, docs-only edits and read-only questions.
---

# Skill Pipeline

Route once per coding task. If a specialist started first, keep its work and resume at the first unmet step. A repaired command, passing test or successful commit alone does not close the task.

Before implementation, identify the outcomes, surface (`code`, `visual` or `interaction`) and whether PR proof applies. On committed work, use the **completion check** below, including when there is no PR. In Copilot chat ask: "Use skill-pipeline for this fix and check the final evidence."

## Task Classification

On every coding task, classify before acting. Evaluate scope signals and map to a task class.

**Input signals:** file count, task description, existing plan/handoff files, batch indicators, CI environment.

```
Task received
  │
  ├─ Trivial (typo, rename, version bump)
  │  → No skills. Just do it.
  │
  ├─ Small (isolated fix, single-file, <10 logic lines)
  │  → verify-gate + simplify-and-harden
  │
  ├─ Medium (feature in known area, 2-5 files)
  │  → morpheus + intent-framed-agent + session-context + verify-gate + simplify-and-harden
  │
  ├─ Large (complex refactor, new architecture, unfamiliar codebase, high-risk logic)
  │  → Full standard pipeline (morpheus first; plan-interview only if user invokes /plan-interview)
  │
  ├─ Long-running (multi-session, high context pressure, prior handoff exists)
  │  → Full standard pipeline with morpheus first and context-surfing as critical skill
  │
  └─ Batch (multiple features from spec, 5+ discrete tasks, issue triage)
     → Orchestrated standard pipeline with umbrella morpheus check, bounded work units, and independent audits
```

When uncertain, start with Medium. Add skills if drift or quality issues appear mid-task.

For detailed heuristics, edge cases, and examples: read `references/classification-rules.md`.

## Pipeline Selection

Route task class to the right variant:

| Task Class | Variant | Rationale |
|------------|---------|-----------|
| Trivial | None | No overhead needed |
| Small | Standard (minimal) | Verify + S&H + applicable PR proof (no Morpheus) |
| Medium | Standard (partial) | Morpheus + intent + session context + verify + review + applicable PR proof |
| Large | Standard (full) | Full inner loop starting with Morpheus |
| Long-running | Standard (full) | Morpheus first; context-surfing is critical |
| Batch | Orchestrated standard | Umbrella Morpheus check + bounded work units with per-unit gates |
| CI environment | CI | Headless review |
| Periodic | Outer loop | Cross-session improvement |

**Heuristic:** Use the standard pipeline for both depth and breadth. For batch work, split the scope into bounded units and use `control-session-orchestrator` only when persistent multi-session coordination is available and useful. CI pipeline applies when `CI=true` or `GITHUB_ACTIONS=true`.

## Activation Sequences

### Standard Pipeline (Inner Loop)

```
pre-flight-check (SessionStart hook — surfaces prior learnings + heals)
  → classify
  → morpheus (Medium, Large, Long-running, Batch ONLY — challenges timid framing before scope locks; skip on Trivial/Small)
  → (plan-interview ONLY if user explicitly invokes /plan-interview)
  → intent-framed-agent (clarify material gaps; emit initial frame)
  → session-context (invoked by intent framing; bounded history retrieval)
  → finalize approach in the same intent frame
  → context-surfing (Large/Long-running or explicit high-context-pressure use; concurrent with intent monitoring)
  → [IMPLEMENTATION]
  → self-healing  ← recover from unexpected failures or missing helpers.
  →                Diagnoses, patches, verifies, files HEAL- entry. Resumes when verified.
  → verify-gate (compile + test + lint; fix loop if red — fix loop calls self-healing)
  → simplify-and-harden (one self-pass for non-trivial diffs, then independent review where applicable)
  → irrefutable-proof (local PR reports from final evidence, including gaps)
  → self-improvement (on errors, corrections, S&H learning candidates, recurring heal handoffs)
```

**Skill-by-class activation:**

| Skill | Trivial | Small | Medium | Large | Long-running |
|-------|---------|-------|--------|-------|-------------|
| pre-flight-check | Hook | Hook | Hook | Hook | Hook |
| morpheus | - | - | Activate | Activate | Activate |
| plan-interview | Opt-in only | Opt-in only | Opt-in only | Opt-in only | Opt-in only |
| intent-framed-agent | - | - | Activate | Activate | Activate |
| session-context | - | On request | After frame | After frame | After frame; reuse on resume |
| context-surfing | - | - | - | Activate | Critical |
| verify-gate | - | Activate | Activate | Activate | Activate |
| self-healing | On failure | On failure | On failure | On failure | On failure |
| simplify-and-harden | - | If non-trivial | If non-trivial | If non-trivial | If non-trivial |
| irrefutable-proof | On request | PR proof | PR proof | PR proof | PR proof |
| self-improvement | On error only | On error only | On error/completion | On error/completion | On error/completion |

`morpheus` runs before `intent-framed-agent` on Medium and larger tasks (never on
Trivial or Small tasks unless explicitly invoked via `/morpheus`) so the
direction is tested from first principles before scope locks in.
`plan-interview` never runs automatically and is not recommended by default --
it activates only when the user explicitly invokes `/plan-interview`.
`intent-framed-agent` owns the call to `session-context`; these are ordered
steps, not two independent triggers. A missing history source or no useful
matches must not block implementation. On resume, reuse prior findings and
retrieve only for a concrete new gap. This routing is agent-followed guidance,
not a startup hook.

### PR proof

For PRs that change behavior (including small fixes), architecture or high-impact configuration, run `irrefutable-proof` locally by default. Skip trivial and docs-only work unless requested or required by repository policy. Respect an explicit opt-out. Route a direct request for existing reports or setup straight to that skill without starting implementation or another verification run.

Carry named criteria from intent through `verify-gate`. After final verification, including review edits, package once per PR. Include blocked and partial results even if review cannot start. If the skill or PR identity is missing, return evidence and gaps inline. Never open a PR, install workflows or publish to satisfy this step.

### Completion check

1. Before final verification, load `verify-gate` and follow **Local completion** in `irrefutable-proof`. Save the acceptance plan before recording the real check with `record-check.mjs`. A changed click, toggle, hover, focus, keyboard or drag flow is `interaction` and needs both screenshots and a recording.
2. After applicable review and any re-verification, run `node "$SKILL/scripts/pr-proof.mjs" --check "$RUN"` using the proof skill directory. Use the supplied offline PR identity when available. `local` omits HTML only when PR proof does not apply.
3. Require exit 0 **and** a passing gate and all required reviews before claiming completion. On a gap, keep partial PR reports, report the missing evidence and stop short of a pass. If the helper, runtime or committed revision is unavailable, verify the actual workspace and state the missing mechanical check. Never commit just to run it.

### Orchestrated Batch Pipeline

```
morpheus (challenge umbrella scope/assumptions before slicing into units)
  → classify (Batch)
  → (plan-interview ONLY if user explicitly invokes /plan-interview)
  → split the scope into bounded work units
  → control-session-orchestrator when persistent multi-session coordination is available
    ├─ each unit follows its appropriate standard-pipeline depth
    ├─ verify-gate per unit and on the combined result
    ├─ simplify-and-harden independent review loop on the combined result
    ├─ PR proof for the final head of each PR, never a mix of unit revisions
    └─ for PR stacks: green CI → final automated PR review → human review if authorized
  → self-improvement
```

For parallel feature builds, follow `control-session-orchestrator` from setup through PR readiness. Reserve a clean integration worktree for control and isolate each worker on its own branch and worktree. When authorized to publish, open stacked draft PRs. Keep them draft and unassigned until local verification, clean independent review within 3 rounds, required CI and a final automated PR review after green CI all pass for the current stack.

If persistent orchestration is unavailable, process the same bounded units
sequentially. Do not weaken verification, approval, or independent-review gates
because parallel execution is unavailable.

### CI Pipeline

```
classify (CI detected)
  → simplify-and-harden-ci (headless scan, PR changed files only)
  → self-improvement-ci (pattern aggregation, promotion recommendations)
```

### Outer Loop Pipeline

The outer loop runs across sessions, not within them. Trigger on cadence (weekly, sprint boundary) or when `pre-flight-check` surfaces promotion-ready patterns.

```
learning-aggregator (read .learnings/, find patterns, rank promotion candidates)
  → self-improvement (human-approved promotions to project instructions)
  → eval-creator (create permanent test cases from promoted patterns)
  → eval-creator run (regression check on all existing evals)
```

**When to trigger the outer loop:**
- Weekly: recommended minimum cadence
- Sprint boundary: after a burst of sessions
- When `pre-flight-check` reports promotion-ready count > 3
- After a significant incident or recurring failure
- Manually: user invokes `/learning-aggregator`

**Outer loop is always human-gated.** `learning-aggregator` produces a gap report. The main agent follows `self-improvement` to show proposed diffs for approval before applying promotions. No automatic writes to instruction files without human review.

## Depth Calibration

Not just which skills — how deep each goes:

| Dimension | Small | Medium | Large | Long-running | Batch |
|-----------|-------|--------|-------|-------------|-------|
| Pre-flight check | Hook | Hook | Hook | Hook | Hook |
| Morpheus check | - | Full first-principles check | Full first-principles check | Full first-principles check | Umbrella framing check |
| Planning passes | Opt-in only (`/plan-interview`) | Opt-in only (`/plan-interview`) | Opt-in only (`/plan-interview`) | Opt-in only (`/plan-interview`) | Opt-in only (`/plan-interview`) |
| Intent frame | - | Single frame | Full frame + monitoring | Full + handoff | Umbrella invariants + per-unit frames |
| Session context | On request | Bounded brief | Bounded brief | Bounded brief; reuse on resume | Share relevant brief; per-unit gaps only |
| Context-surfing | - | - | Active | Critical (exit protocol ready) | Per Large/Long-running unit |
| Verify-gate | Compile + test + E2E proof | Compile + test + E2E proof | Compile + test + lint + E2E proof (with screenshots if visual) | Compile + test + lint + E2E proof (with screenshots if visual) | Per unit + combined E2E proof |
| Self-healing | On failure (file HEAL) | On failure (file HEAL) | On failure + recurrence check | On failure + recurrence check | On failure per unit |
| S&H budget | 20% diff | 20% diff | 20% diff | 20% diff | Per non-trivial unit |
| Independent review | - | - | Recommended | Required | Required on combined result |
| Self-improvement | Error-triggered | Error-triggered | Error + S&H feed | Error + S&H feed | Error + S&H feed |

## Handoff Rules

Artifacts flow between skills. The orchestrator ensures each skill receives what it needs.

**Key handoffs:**

1. **Morpheus framing** (in-session `## Morpheus Check` or pass) — produced by `morpheus`, consumed by `intent-framed-agent` (chosen direction and questioned assumptions) and optionally by `/plan-interview` when the user invokes it.

2. **Plan file** (`docs/plans/plan-NNN-<slug>.md`) — produced by `plan-interview` (explicit opt-in only), consumed by `intent-framed-agent` (context), `context-surfing` (wave anchor), and an optional `control-session-orchestrator` work-unit breakdown.

3. **Intent Frame** — produced by `intent-framed-agent`, consumed first by `session-context` (task and scope for retrieval), then by `context-surfing` (wave anchor strengthening). Useful history refines the approach in the same frame; it does not authorize changes. Copied into handoff files on drift exit.

4. **Handoff file** (`.context-surfing/handoff-[slug]-[timestamp].md`) — produced by `context-surfing` on drift exit, consumed by next session for resume.

5. **Verify-gate signal** — produced by `verify-gate` (pass/fail + diagnostics), consumed by `simplify-and-harden` (only activates after green gate) and the heal loop (on failure — verify-gate hands the diagnostics to self-healing, which diagnoses + patches + re-verifies, then signals verify-gate to re-check).

6. **HEAL entries + artifacts** (`.learnings/HEALS.md`, `.learnings/heals/<HEAL-ID>/`) — produced by `self-healing`, consumed by `pre-flight-check` (surfaces prior heals at session start by `Pattern-Key` / `Active-Context`), `learning-aggregator` (cross-session recurrence analysis), and `self-improvement` (when `Handoff` block flags promotion at Recurrence ≥ 3).

7. **Learning candidates** (`learning_loop.candidates`) — produced by `simplify-and-harden`, consumed by `self-improvement` for pattern tracking.

8. **Learning entries** (`.learnings/*.md`) — produced by `self-improvement`, consumed by `learning-aggregator` for cross-session analysis and by `pre-flight-check` at session start.

9. **Gap report** — produced by `learning-aggregator`, consumed by `self-improvement` for human-approved promotion and `eval-creator` for test case generation.

10. **Eval cases** (`.evals/cases/*.md`) — produced by `eval-creator`, consumed by regression runs and surfaced by `pre-flight-check`.

**Precedence:** If `context-surfing` and `intent-framed-agent` both fire simultaneously, context-surfing's exit takes precedence. Degraded context makes scope checks unreliable.

For the full artifact/signal/budget table: read `references/handoff-matrix.md`.

## Decision Points

The orchestrator intervenes at these moments:

### Task Arrival
Classify the task first. For Trivial and Small tasks, skip `morpheus` (unless the user explicitly invoked `/morpheus`) and go straight to execution / minimal verification. For Medium, Large, Long-running, and Batch tasks, run `morpheus` before `intent-framed-agent` to test the task's framing and assumptions before locking scope (pause with a `## Morpheus Check` when a materially stronger first-principles framing exists, and re-classify if the user adopts a bolder framing). Select pipeline variant and depth. Emit routing decision. Do **not** auto-invoke or push `/plan-interview` — run it only when the user explicitly invokes it. If Batch, define bounded work units and recommend orchestration only when the host supports it.

### Plan Approval
When the user explicitly invoked `/plan-interview` and approves its plan, flow directly into the execution stage — no separate "should I proceed?" prompt. Activate `intent-framed-agent` and emit a faithful Intent Frame, but reuse the plan approval rather than asking for a second confirmation. Ask only if the frame introduces a material decision, assumption, or scope change. Populate task tracking with checklist items.

### Planning-to-Execution Transition
After `morpheus` resolves (pass or chosen framing), activate `intent-framed-agent` for a clear
implementation request (with or without `/plan-interview`). Ask only about unresolved material decisions, emit the
initial frame, and let intent framing invoke `session-context` once. Finalize the
approach using applicable evidence, preserving current approval and constraints.
Do not add a blanket frame-confirmation gate or require an interview. Ask if the
findings expose a material conflict; otherwise proceed to implementation.

### Failure mid-implementation
For unexpected failures, remember the interrupted step and call `self-healing`. After recovery, resume that step with its remaining budget. If recovery supplied the entire fix, run `verify-gate` next. A pending or abandoned recovery returns a blocker to the caller; preserve the gap in applicable proof.

### Implementation Complete
Run `verify-gate` through Phase 5 end-to-end proof. Route unexpected failures to `self-healing` (default 3 attempts per phase) and recheck. Report any unproven outcome as a gap. After a pass, run the `simplify-and-harden` self-pass for non-trivial diffs (see `references/classification-rules.md`). Apply required independent gates regardless of self-pass eligibility.

### Independent review findings
Follow the `simplify-and-harden` loop for up to 3 independent rounds including the first review. Stop on a clean verdict. For blocking bugs or edge cases, the worker reproduces the failure and adds a failing regression test before fixing it. Confirm the test turns green, rerun `verify-gate`, then send the updated diff for fresh read-only review. An intentional failing regression test is evidence, not a heal trigger. If round 3 still has blockers or a required gate cannot run, report the blockers and follow-up instead of signaling completion.

### Drift Detected
If `context-surfing` fires a drift exit, stop execution. Write handoff file. If the task was classified below Large, consider re-classifying upward for the next session.

### Session Resume
Check for pending handoff files in `.context-surfing/`. If found, read the
relevant file completely. Reuse an approved plan and intent unless material
decisions remain, re-classify if needed, and resume from the recommended
re-entry point. Reuse any existing session-context brief rather than repeating
retrieval without a concrete new gap. Mark the handoff consumed only after
re-entry succeeds.

## Overrides

Users can override any routing decision:

- **Force depth:** `depth=small` / `depth=large` — override classification
- **Force variant:** `variant=orchestrated` / `variant=standard` — override pipeline selection
- **Skip Morpheus:** user says "just do it as asked" / "skip morpheus" — skip the first-principles challenge and go straight to framing/execution
- **Skip review:** `--no-review` — skip `simplify-and-harden`
- **Opt into planning:** invoke `/plan-interview` explicitly when structured multi-domain planning is wanted
- **Skip all skills:** user says "just do it" on a non-trivial task — respect the override

## Re-classification

Tasks can change class mid-execution. Watch for:

- **Escalation signals:** Morpheus challenge accepted (expanding to root-cause or end-to-end scope), scope expanded beyond original estimate, many more files affected than expected, `context-surfing` drift exit, `intent-framed-agent` detects significant scope change
- **De-escalation signals:** task turns out simpler than planned, plan reveals minimal changes needed

When re-classification is warranted:
1. Note the signal that triggered re-classification
2. Adjust active skills (add or remove pipeline stages)
3. If escalating to Large: add `context-surfing` and full verification; leave `/plan-interview` strictly opt-in unless the user asks for it
4. If de-escalating: drop unnecessary stages, proceed with lighter pipeline

## Anti-Patterns

- **Do NOT re-implement skill logic.** This skill classifies and dispatches. Each individual skill owns its own procedure.
- **Do NOT auto-invoke or push plan-interview.** It runs only when the user explicitly invokes `/plan-interview`.
- **Do NOT run Morpheus on Trivial or Small tasks.** Only activate `morpheus` on Medium, Large, Long-running, or Batch tasks (unless explicitly invoked via `/morpheus`), and do not manufacture challenges when the ask is already right-sized.
- **Do NOT create a third monitoring layer.** During execution, `intent-framed-agent` monitors scope and `context-surfing` monitors quality. The orchestrator dispatches at decision points, then gets out of the way.
- **Do NOT override individual skill guardrails.** If `simplify-and-harden` has a 20% budget cap, the orchestrator respects it.
- **Do NOT force heavy downstream skills on trivial tasks.** The pipeline exists to help, not to slow down simple work.

## Pipeline Variant Details

For complete step-by-step walkthroughs of each variant including hybrid scenarios and session resume: read `references/pipeline-variants.md`.
