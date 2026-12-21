---
name: verify-gate
description: Runs machine verification AND irrefutable end-to-end proof between implementation and quality review. Runs compile, tests, lint, custom checks, and real end-to-end verification through the actual app, CLI, API, or browser with screenshots/recordings when visual, gating simplify-and-harden behind proven outcomes rather than unit tests alone. If checks fail, routes to self-healing for a bounded fix loop. Use after any implementation work completes and before simplify-and-harden.
user-invocable: true
argument-hint: '[--skip-lint] [--skip-types] [--fix-limit N]'
---

# Verify Gate

Verification and end-to-end proof gate between implementation and quality review. Runs compile, automated tests, lint, custom checks, and **irrefutable end-to-end proof** that the solution actually works through the real user path (with inspected screenshots or recordings whenever the change has a visible surface). If any check fails, enters a bounded fix loop via `self-healing`. Only when both machine checks and real end-to-end proof pass does it unblock `simplify-and-harden`.

This is the inner loop's **verify** step. Unit tests, type checks, and lint are necessary baselines, **not** proof that the solution works: a mocked test can stay green while the real app, CLI, API, or UI is broken. Verify-gate requires exercising the actual solution end to end and reporting concrete evidence (or explicitly naming any unproven gap).

## When to Use

- After any implementation work completes, before signaling "done"
- Before running simplify-and-harden
- After fixing findings from an independent simplify, harden, spec, or code review
- Any time you want a machine-verified green signal

## Pipeline Position

```
[implementation] → verify-gate → simplify-and-harden → PR proof when applicable → self-improvement
                   ↻ fix loop — on failure, hands diagnostics to self-healing
                   ↳ self-healing (diagnose → patch → verify → file HEAL); verify-gate re-checks
```

## Step 1: Discover Project Commands

Read the project's configuration to find verification commands. Check these sources in order:

1. **Project instruction files** (CLAUDE.md, AGENTS.md, .github/copilot-instructions.md) — look for a `## Verification` or `## Test Commands` section
2. **package.json** — `scripts.test`, `scripts.lint`, `scripts.typecheck`, `scripts.build`. Also check for a `bun.lock` / `bun.lockb` alongside it → prefer `bun run <script>` over `npm run <script>` when present. Check for `pnpm-lock.yaml` → prefer `pnpm run`. Check for `yarn.lock` → prefer `yarn`.
3. **Makefile** / **Justfile** — `test`, `lint`, `check`, `build` targets
4. **Cargo.toml** — `cargo build`, `cargo test`, `cargo clippy`
5. **pyproject.toml** / **setup.cfg** — `pytest`, `mypy`, `ruff`
6. **go.mod** — `go build ./...`, `go test ./...`, `go vet ./...`
7. **deno.json** / **deno.jsonc** — `deno task <name>` for any defined tasks

If no commands are discoverable, ask the user once and suggest they add a `## Verification` section to their project instruction files (CLAUDE.md, AGENTS.md, or equivalent) for future sessions:

```markdown
## Verification

- Build: `npm run build`
- Test: `npm test`
- Lint: `npm run lint`
- Type check: `npx tsc --noEmit`
```

### Define acceptance evidence (irrefutable proof plan)

Before running commands, translate each user acceptance criterion into **irrefutable end-to-end evidence** — an observation that would come out differently if the solution were broken. Unit tests and mocks support proof but do **not** satisfy it.

Keep the names and wording from the intent frame. Without a frame, name outcomes from the request before running checks. For a PR that changes behavior, architecture or high-impact configuration, or when proof is requested, prepare the public `acceptance.json` mapping in `irrefutable-proof`'s `references/evidence.md` if installed. List all required scenarios, including controls. Do not derive the criteria from the tests that happened to pass.

For every non-trivial or user-facing change, record the full identity chain:

- **Host/surface** — the requested app, browser, desktop host, embedded surface, CLI, API, or target conversation
- **Workspace** — the repository, branch, environment, or document actually exercised
- **Loaded artifact** — the bundle, revision, or build the host loaded, not merely the source that built
- **Outcome** — the requested behavior observed through the real interaction and ordinary user path, plus at least one **control case** (a nearby path that must keep working) and relevant failure/recovery states
- **Visual capture (when UI/visual)** — targeted screenshots (or a short recording for hover, focus, menu, transition, or pointer/keyboard flows) of every affected state, actually inspected rather than merely saved

Do not substitute intermediate proof for the requested outcome: an iframe `src` is not a rendered app, a successful build is not proof that the host loaded it, a mocked unit test is not end-to-end proof, an expanded-only view does not prove the ordinary view, an instant synthetic click does not prove a human-duration press, and a queued or delivered acknowledgement is not a visible turn in the target conversation.

If the environment cannot observe a required outcome or capture visual evidence, record the exact acceptance gap (what was tried and why it could not run). The gate cannot report `PASSED` for an unproven criterion — keep the claim no larger than the evidence.

## Step 2: Run Verification

Run discovered commands in this order. Stop at the first failure category.

### Phase 1: Compile / Type Check
Run the build or type-check command. These catch structural errors before wasting time on tests.

```
Exit 0 → proceed to Phase 2
Exit non-zero → enter fix loop with compiler output
```

### Phase 2: Tests
Run the test command. Scope to changed files if the test runner supports it.

If the selected project tests use agent-qa, read [agent-qa verification evidence](references/agent-qa.md). Validation and dry-run selection do not satisfy the test phase. Bind completed run evidence to the acceptance identity from Step 1, and retain any outcome gap for Phase 5.

If the selected tests or outcome checks use Playwright, read [Playwright verification evidence](references/playwright.md). Keep Playwright Test results separate from browser-only observations, and retain any outcome gap for Phase 5.

```
Exit 0 → proceed to Phase 3
Exit non-zero → enter fix loop with test output
```

### Phase 3: Lint (optional, skippable with --skip-lint)
Run the lint command. Lint failures are lower severity but still worth catching.

```
Exit 0 → proceed to Phase 4
Exit non-zero → enter fix loop with lint output
```

### Phase 4: Project-specific checks

Run configured custom verification tools after the standard phases. Each custom command must prove
its stated invariant rather than merely exit successfully for unrelated input.

### Phase 5: End-to-End Proof & Visual Evidence

Passing compile, unit tests, and lint is **not** enough to claim the solution works. Phase 5 proves the solution end to end at the strongest level the environment allows:

1. **Run the real end-to-end path** — execute the project's E2E suite (Playwright, Cypress, `agent-qa`, CLI integration binary, real local stack, or staging copy) through the actual user interface, API, or CLI rather than internal helpers or mocks. Confirm the running process or loaded bundle is the newly built code (restart stale servers/workers and check a build hash, version, or log line).
2. **Prove before vs. after and a control case** — for bug fixes, confirm the scenario failed before the change and passes after with the exact same input/setup; for features, show the starting state vs. working state and a nearby control case that did not regress. When the change exercises a new runtime path or error state, run that path directly.
3. **Capture and inspect screenshots / recordings whenever the solution has a visual surface** — use the repo's browser/preview workflow (Playwright, `agent-browser`, simulator/device screenshot, or desktop capture) to capture every affected state (default + changed/error/empty states, or a short clip for interactive pointer/keyboard transitions). **Inspect every capture** to verify layout, text, and state rather than assuming a saved file looks right, and back visual captures with state facts (DOM/accessibility attributes, API/DB state, or logs). Include the final inspected screenshots/recordings in the report when the host supports embedding them.
4. **Be honest about gaps** — if an E2E target, device, browser engine, or visual capture tool is genuinely unavailable after trying, record the exact gap and what was tried, report the highest level actually proven, and do not mark Phase 5 `PASSED` for the unproven criterion.

A proxy or mocked test fails Phase 5 even when Phases 1–4 are green.

## Step 3: Fix Loop

When a phase fails:

1. **Read the output.** Parse the error output for actionable diagnostics — file paths, line numbers, error messages.
2. **Scope the fix.** Only fix what the verification caught. Do not refactor, improve, or touch unrelated code.
3. **Apply the fix.** Make the minimal change to resolve the failure.
4. **Re-run the failed phase.** Not all phases — just the one that failed.
5. **If it passes**, continue to the next phase.
6. **If it fails again**, increment the attempt counter.

### Fix Loop Limits

- **Default max attempts:** 3 per phase (configurable via `--fix-limit N`)
- **Counter increments on every attempt**, even if the error changes. Fixing Error A and uncovering Error B counts as attempt 2, not attempt 1. The counter tracks fix attempts, not unique errors.
- **If limit reached:** Stop. Report what failed, what was tried, and the remaining error output. Do not guess further — signal to the user that manual intervention is needed.
- **Total budget:** The fix loop should not exceed 20% of the original implementation effort. If fixes are snowballing, stop and report.

## Step 4: Gate Signal

For every gate result, including blocked runs, hand off the named outcomes, required checks, exact tested revision, attempts, inspected captures and outstanding gaps. Include sanitized observations for APIs and CLIs. Keep a bug's baseline revision and failure separate from the head result. If a check never ran, retain the criterion and name the gap.

The pipeline renders local PR proof once after final verification. When running standalone, use `irrefutable-proof` directly for the PRs identified in Step 1, unless opted out. If unavailable, return the evidence and gaps inline. Packaging cannot change a gate result, bypass review or authorize publishing.

When all phases pass:

```markdown
## Verify Gate: PASSED

- Build: passed
- Tests: passed (N tests, M suites)
- Lint: passed (or skipped)
- Custom checks: passed (or not applicable)
- E2E Proof & Outcome acceptance: passed — [level proven: real stack / E2E suite / real CLI; decisive output and control case]
- Visual evidence: [inspected screenshots and/or recordings embedded or linked for each affected state, or N/A if non-visual]

Ready for simplify-and-harden (resume the next independent round after a review fix).
```

When machine checks pass but E2E/visual proof has an environment gap:

```markdown
## Verify Gate: PASSED WITH GAPS (or UNPROVEN)

- Build: passed
- Tests: passed (N tests, M suites)
- Lint: passed (or skipped)
- Custom checks: passed (or not applicable)
- E2E Proof & Outcome acceptance: PARTIAL / UNPROVEN — [what was proven, what could not be exercised, and why]
- Visual evidence: MISSING / PARTIAL — [which screenshots or recordings could not be captured/inspected and why, or N/A if non-visual]
```

When the fix loop is exhausted:

```markdown
## Verify Gate: BLOCKED

- Build: passed
- Tests: FAILED (attempt 3/3)
  - [file:line] error description
  - [file:line] error description
- Lint: not reached
- E2E Proof & Outcome acceptance: not reached
- Visual evidence: not reached

Fix loop exhausted. Manual intervention needed before quality review.
```

## Integration with Other Skills

### skill-pipeline
verify-gate should run at every pipeline depth except Trivial:

| Task size | Pipeline |
|-----------|----------|
| Trivial | None |
| Small | `verify-gate` → `simplify-and-harden` |
| Medium | `morpheus` + `intent-framed-agent` + `session-context` + `verify-gate` → `simplify-and-harden` |
| Large | Full pipeline starting with `morpheus`, with `verify-gate` (including E2E proof) before quality pass |

### Independent audit agents
For a blocking bug or edge case, the worker must reproduce it and watch a new regression test fail for the reported reason before fixing it. That expected failure is evidence collected before the gate, not a `self-healing` attempt.

After review fixes, confirm the same test passes and rerun `verify-gate` on the updated diff. Return fresh evidence to `simplify-and-harden` for independent re-review only on `PASSED`. Report failures or gaps as blocked. Verification cannot clear a review finding by itself.

The 3 independent review rounds include the first verdict. The per-phase fix limit and `--fix-limit` neither consume nor extend those rounds. If round 3 still has blockers, report them and stop.

### self-healing
On any failure during the verify run, hand the diagnostics to `self-healing` (don't just retry the same command). Self-healing runs the diagnose → patch → verify loop, files a `HEAL-` entry to `.learnings/HEALS.md`, and returns control. Verify-gate then re-runs the checks. Up to 3 heal attempts per phase before abandoning.

### self-improvement
If the heal loop surfaces a recurring pattern (Recurrence-Count >= 3 in `HEALS.md`), the heal's Handoff block flags it for promotion via self-improvement to `CLAUDE.md` / `AGENTS.md` / a new skill. For non-heal learnings (corrections, knowledge gaps, feature requests), log to `.learnings/LEARNINGS.md`, `ERRORS.md`, or `FEATURE_REQUESTS.md` per the self-improvement skill.

## What This Skill Does NOT Do

- Does not review code quality (that's simplify-and-harden)
- Does not check security (that's simplify-and-harden and independent review)
- Does not verify spec compliance (that's independent review against the plan/spec)
- Does not treat unit tests or mocks as sufficient proof when a real E2E path exists
- Does not modify existing production test assertions to make a failing check pass (if an E2E proof script or fixture is needed to exercise the real path, run it without loosening tests)

## Configuration

If the project has a `.verify-gate.yml` or a `verify-gate` section in its project instruction files (CLAUDE.md, AGENTS.md, or equivalent):

```yaml
verify-gate:
  build: npm run build
  test: npm test
  lint: npm run lint
  type_check: npx tsc --noEmit
  fix_limit: 3
  skip_lint: false
  test_scope: changed  # changed | all
```

If no configuration exists, discover commands automatically (Step 1) and suggest persisting them.

### Custom Verification Tools (mcp-scripts)

Projects with custom invariants can define inline verification tools using gh-aw's `mcp-scripts`. These run as additional phases after the standard compile/test/lint checks.

Example — a project that needs API schema validation and legacy import checks:

```yaml
# In .github/workflows/verify-gate-ci.md or plugin config
mcp-scripts:
  verify-api-schema:
    lang: shell
    description: "Validate API schema matches implementation"
    run: |
      python scripts/validate_schema.py --strict

  check-no-legacy-imports:
    lang: shell
    description: "Ensure no imports from deprecated legacy/ directory"
    run: |
      ! grep -r "from legacy" src/ --include="*.py"

  verify-rate-limits:
    lang: javascript
    description: "All API routes must have rate limiting middleware"
    run: |
      const routes = require('./src/routes');
      const missing = routes.filter(r => !r.middleware.includes('rateLimit'));
      if (missing.length) { console.error('Missing rate limit:', missing); process.exit(1); }
```

When mcp-scripts are defined, verify-gate runs them as **Phase 4** after lint. Each script's exit code determines pass/fail. Failed scripts enter the same fix loop as standard phases. Host and user-observable acceptance remains **Phase 5** and cannot be replaced by a custom command that proves only an intermediate state.

This moves project-specific invariants from "knowledge in your head" to "knowledge in the harness" — exactly where the agent can reach it.
