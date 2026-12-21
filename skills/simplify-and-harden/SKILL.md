---
name: simplify-and-harden
description: "Reviews non-trivial code or high-impact configuration after implementation. Runs one simplify, harden, document and re-verify pass, then coordinates up to 3 rounds of independent review when needed. Use before signaling done or when handling blocking review findings. For CI pipeline execution, use simplify-and-harden-ci."
---

# Agent Skill: Simplify & Harden

## Install

```bash
gh skill install pskoett/pskoett-skills simplify-and-harden
```

For CI-only execution, use:

```bash
gh skill install pskoett/pskoett-skills simplify-and-harden-ci
```

Fallback using the Agent Skills CLI:

```bash
npx skills add pskoett/pskoett-skills/skills/simplify-and-harden
npx skills add pskoett/pskoett-skills/skills/simplify-and-harden-ci
```

## Rationale and Philosophy

When a coding agent completes a task, it holds peak contextual understanding of the problem, the solution, and the tradeoffs it made along the way. Simplify & Harden uses that context for a bounded quality and security sweep of the diff before moving on: catch obvious bugs, confusing logic, brittle assumptions, and missed hardening gaps without expanding scope or rewriting the solution.

## Independent review

Run the four self-review passes once when the trigger conditions below apply. After verification passes, use independent review for larger or risky changes, when requested, and wherever the pipeline requires it. A self-pass cannot clear an independent review gate.

### Reviewer brief

Start each round with a general-purpose read-only subagent in fresh context.
No named agent preset is required. Give it the changed-file list, diff, approved
plan or acceptance criteria, and relevant verification evidence. Ask it to read
the scoped code directly and report findings without editing files. Restrict
tools to read-only where the host supports it; otherwise state that constraint
in the brief. In Copilot, request the same scoped independent review in chat.

Use the Simplify and Harden checklists below for complexity and security. Also
compare every supplied requirement against the implementation: missing features,
incorrect behavior, incomplete edge/error paths, API and response contracts,
test coverage, and unverified acceptance criteria. Classify spec gaps as missing,
incorrect, incomplete, or untested.

Require severity-ordered findings with file and line (or "not implemented"),
category, concrete evidence, relevant spec reference or attack vector, and a
specific fix. Keep out-of-scope observations separate and explicitly report
when there are no in-scope findings. The reviewer reports; the implementing
agent handles fixes under the existing approval and re-verification rules.

Ask the reviewer to separate blockers from advisories. One reviewer can cover all dimensions. If risk warrants multiple reviewers, collect their verdicts on the same diff as one round.

### Review, fix, re-review (3 rounds maximum)

Count the initial independent review as round 1. Track the round and reviewed revision across fixes and handoffs. Do not restart the self-pass or reset the count for new findings, verification retries or a changed diff.

1. **Review.** Stop at the first verdict with no blockers. Report advisories separately. If round 3 still has blockers, stop blocked. Do not start a fourth round or claim completion.
2. **Reproduce before fixing.** For each blocking bug or edge case, the implementing worker reproduces it on the reviewed revision, adds a regression test and runs it before changing the implementation. Confirm the test fails for the reported reason. This expected failure is evidence, not a `self-healing` trigger. If the worker cannot demonstrate the failure, stop and report the unresolved finding.
3. **Fix and verify.** The worker makes the smallest permitted fix for each blocker under the approval and budget rules below. Run the same regression test unchanged and show it passes. Rerun `verify-gate` on the updated result, including applicable end-to-end checks.
4. **Re-review.** Only after verification passes, send the full updated diff, prior findings and fresh evidence (including failing and passing test results) for the next independent round. Ask the reviewer to check both prior blockers and new regressions.

If review is unavailable, approval is missing, the budget runs out or verification is incomplete, stop and report the open gate. Record explicit human waivers separately. A waiver is not a clean verdict.

## Trigger Conditions

Run the self-pass when all of the following are true:

- The primary coding task is complete
- The diff contains a non-trivial code or high-impact configuration change (below)
- The self-pass has not already run on this task
- The user did not skip it (`--no-review` or equivalent)

**Non-trivial change definition**

Treat a diff as non-trivial when either condition is true:

1. It touches at least one executable source file (`*.ts`, `*.tsx`, `*.js`,
   `*.jsx`, `*.py`, `*.go`, `*.rs`, `*.java`, `*.cs`, `*.rb`, `*.php`, `*.swift`,
   `*.kt`, `*.scala`, `*.sh`) and includes either:
   - At least 10 changed non-comment, non-whitespace lines in executable source files, or
   - At least one high-impact logic change (auth/authz checks, input validation, data access/query logic, external command execution, file path handling, network request handling, or concurrency control).
2. It changes configuration, workflow, permissions, deployment, or security
   policy in a way that can alter who may act, what executes, what is deployed,
   or which protections apply.

Skip docs-only, low-impact config-only, comments-only, formatting-only,
generated-only, or tests-only diffs.

## Scope Constraints

**Scope lock:** Only touch files modified in this task, except for the regression test needed to prove a blocking finding. Test skip patterns apply to self-review cleanup only. Do not refactor adjacent code, introduce new dependencies or make speculative fixes elsewhere. Flag out-of-scope concerns in the summary instead.

**Diff budget:**

- Keep additional edits across the self-pass and all review rounds, including regression tests, within 20% of the original diff size (measured in lines changed).
- If additional edits would exceed that limit, stop editing and report remaining findings with `budget_exceeded: true`.
- Do not enforce a wall-clock timeout unless the harness actually exposes elapsed time to the agent.

## Pass 1: Simplify

**Objective:** Reduce unnecessary complexity introduced during implementation.

**Default posture: simplify, don't restructure.** Focus on lightweight cleanup that is demonstrably behavior-preserving. Refactoring is the exception, not the rule. Review your diff for:

1. **Dead code and scaffolding** -- Debug logs, commented-out attempts, unused imports, or temporary variables left over from iteration.
2. **Naming clarity** -- Function, variable, or parameter names that are misleading or unclear.
3. **Control flow** -- Unneeded nesting or convoluted conditionals that flatten cleanly.
4. **API surface** -- Helpers or symbols exposed publicly that can stay private.
5. **Over-abstraction** -- Single-use wrappers, interfaces, or indirection not justified by the task. Flag unless deletion is clearly behavior-preserving.
6. **Consolidation** -- Egregious duplication introduced across the diff. Propose as a refactor only when the consolidation is clearly cleaner.

### Simplify Actions

Categorize each finding by risk:

- **Behavior-preserving fix** (for example, removing a provably unused import or task-created dead code) -- apply directly if within budget.
- **Observable or uncertain change** (including naming, control-flow, visibility, API, policy, permission, deployment, or security behavior) -- ask for human approval even when the diff is small.
- **Refactor** (consolidation, restructuring, abstraction changes) -- propose only when the current code is clearly wrong or the win is substantial, not merely slightly cleaner.

**Refactor approval boundary:**

Before applying any structural refactor (or any observable/uncertain change), pause and present it individually (not batched) with:

1. What changes and why
2. Before/after or affected files and estimated diff
3. Explicit human approval (`approve`, `reject`, `show diff`, or `skip all refactors`)

If the user skips remaining refactors, note them in the summary as flagged (`skipped_by_user`) and move on to hardening. The category label never overrides observable behavior: a rename, branch rewrite, or visibility reduction can affect callers and needs approval when uncertain.

## Pass 2: Harden

**Objective:** Close security and resilience gaps in the diff.

Check the diff for:

1. **Input validation** -- Unvalidated external inputs (user input, API params, file paths, env vars), type coercion issues, missing bounds checks.
2. **Error handling** -- Swallowed exceptions, overly broad catches, or error logs that leak sensitive data.
3. **Injection vectors** -- SQL, XSS, command, path traversal, or template injection in externally built strings.
4. **Authentication and authorization** -- Missing or incorrect auth/permission checks or privilege escalation paths.
5. **Secrets and credentials** -- Hardcoded secrets/tokens, unparameterized connection strings, or credentials in logs.
6. **Data exposure** -- Internal state, stack traces, schemas, or PII leaked in responses or logs.
7. **Dependency risk** -- Newly added dependencies that are unmaintained, unpinned, or vulnerable.
8. **Race conditions and state** -- Unsynchronized shared state or TOCTOU bugs in concurrent code.

### Harden Actions

- **Patch** (adding a validation check, escaping output, removing a hardcoded secret) -- apply directly only when the approved acceptance contract already requires it and targeted verification can prove the result; otherwise ask for human approval.
- **Security refactor** (restructuring auth flow, replacing a vulnerable pattern, changing data handling architecture) -- requires human approval before applying, using the same individual approval boundary with severity and attack vector included.
- **Flagged critical / advisory** -- report vulnerabilities you cannot safely patch without human input (critical) and non-active hardening opportunities (advisory).

Prioritize security patches over simplification when diff budget is tight.

## Pass 3: Document (Micro-pass)

**Objective:** Capture irreducible "why" invariants that code, types, and checks cannot express.

- Prefer clear names, types, or tests/lints over comments; zero comments is ideal when the code speaks for itself.
- Only comment an invariant or performance tradeoff that would take >5 seconds to infer from code and cannot be encoded mechanically.
- **Do not add comments justifying workarounds or hacks.** Workaround comments look intentional and teach future agents to copy the anti-pattern. Fix the root cause if in scope, or flag the workaround in the summary for follow-up.
- Keep comments sparse (at most 5 single-line comments per task).

## Pass 4: Re-verify

Before signaling completion:

1. If Simplify & Harden edited any file, re-run the smallest existing tests, checks, linters, or behavioral acceptance that cover those edits.
2. If it made no edits, reuse the immediately preceding `verify-gate` evidence when it still covers the reviewed diff.
3. If verification fails, return to implementation with the diagnostics rather than signaling completion.
4. If no applicable verification exists, record `not-run`, set `review_followup_required: true`, and do not claim the task is fully verified.
5. For PR proof, return the final revision, named checks and gaps to the pipeline. Invalidate earlier captures after edits. Re-run affected scenarios and leave any criterion without evidence for the final head unproven.

## Output Summary

Keep the interactive summary concise (what changed, what was approved/skipped, what was flagged, verification evidence, and `review_followup_required: true|false`). When handing findings to `self-improvement` or an automated consumer, include the compact structured fields below (omit empty sections):

```yaml
simplify_and_harden:
  scope:
    files_reviewed: ["src/api/handler.ts"]
    original_diff_lines: 142
    additional_changes_lines: 18
    budget_exceeded: false
  applied:
    - { file: "src/api/handler.ts", line: 12, pass: "simplify", type: "dead_code", approval: "auto", description: "Removed unused import" }
    - { file: "src/api/handler.ts", line: 62, pass: "harden", type: "input_validation", severity: "high", approval: "auto", description: "Added bounds check on pageSize" }
  flagged:
    - { file: "src/api/handler.ts", line: 12, pass: "harden", severity: "critical", type: "authorization", description: "/admin/export lacks role check" }
  independent_review:
    rounds: 3
    verdict: "blocked"  # clean | blocked | unavailable
    blockers: ["/admin/export lacks role check"]
  verification:
    command: "npm test -- src/api/handler.test.ts"
    result: "pass"  # pass | fail | not-run
    evidence: "Targeted handler tests passed after review edits"
  learning_loop:
    candidates:
      - { pattern_key: "harden.input_validation", severity: "high", source_file: "src/api/handler.ts", source_line: 62, suggested_rule: "Validate and bound-check external inputs before use." }
  review_followup_required: true
```

Report the round count, verdict, remaining blockers with evidence and next action. Set `review_followup_required` to `true` for a blocked or missing required review, unresolved findings (including advisories and skipped proposals), an exceeded budget or verification other than `pass`. Set it to `false` only when no follow-up is required.

## Self-Improvement Integration (Learning Loop)

Feed recurring quality/security findings into `self-improvement` using stable `pattern_key` values (such as `simplify.dead_code`, `simplify.naming`, `harden.input_validation`, `harden.authorization`) in `learning_loop.candidates`. `self-improvement` owns deduplication in `.learnings/LEARNINGS.md` and promotion (`>= 3` occurrences across `>= 2` distinct tasks within 30 days, preferring code/checks over prose).

## Execution Model & Context Snippets

This skill is for interactive coding sessions where a human can approve refactors in-line. For CI pipelines and headless automation, use `simplify-and-harden-ci`.

For copy-paste instructions, load the active agent's self-pass snippet and the shared independent review block in `references/agent-context-snippets.md`.

Core invariants for any integration:
1. **Scope lock** -- task files plus required blocker regression tests.
2. **Diff budget** -- at most 20% additional diff.
3. **Simplify-first posture** -- behavior-preserving cleanup is the default; structural refactoring needs human approval.
4. **Post-edit verification** -- rerun applicable checks after any review edit.
5. **Clear summary** -- applied changes, flagged findings, verification result, and `review_followup_required`.

Precaution: some agents may not reliably pause for approval in high-autonomy modes; validate that behavior before relying on interactive stop hooks.

### Optional Configuration

```yaml
simplify-and-harden:
  enabled: true
  budget:
    max_diff_ratio: 0.2
  simplify:
    auto_apply_behavior_preserving: true
    refactor_requires_approval: true  # cannot be disabled
  harden:
    auto_apply_acceptance_backed_patches: true
    refactor_requires_approval: true  # cannot be disabled
  document:
    max_comments: 5
  skip_patterns:
    - "**/*.test.*"
    - "**/*.spec.*"
    - "**/migrations/**"
```

## Design Rationale

- **Post-completion, not continuous:** Continuous review mid-implementation causes oscillation and wastes tokens.
- **Simplify-first, not refactor-first:** Small cleanup captures most of the value with low risk; structural rewrites need human judgment.
- **Diff budget:** Keeps the sweep focused on polishing the diff rather than rebuilding the solution.
- **No workaround comments:** Justifying a hack inline makes it look approved and causes future agents to replicate it; flag it in the summary instead.
