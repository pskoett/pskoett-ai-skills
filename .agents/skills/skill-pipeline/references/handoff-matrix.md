# Handoff Matrix

Artifact flow, signal routing, precedence rules, and budget constraints across the skill pipeline.

## Artifact Flow

| Producing Skill | Artifact | Consuming Skill(s) |
|----------------|----------|-------------------|
| `morpheus` | `## Morpheus Check` or pass decision (in-session) | `intent-framed-agent` (chosen direction & questioned assumptions), explicit `/plan-interview` (when invoked) |
| `plan-interview` (opt-in only) | `docs/plans/plan-NNN-<slug>.md` | `intent-framed-agent` (context), `context-surfing` (wave anchor), optional `control-session-orchestrator` work-unit breakdown |
| `intent-framed-agent` | Intent Frame, named outcomes and pending public decisions | `session-context` (scope), `context-surfing` (anchor), `verify-gate` (criteria), relevant commits (public trailers only) |
| `verify-gate` | Tested revision, named checks, attempts, captures and gaps | `simplify-and-harden` (re-verify edits), `irrefutable-proof` (final head only) |
| `irrefutable-proof` | Local `proof.html` and `decisions.html` | PR reviewer. Never a gate signal or permission to publish. |
| `session-context` | Cited prior-session brief or explicit no-match/unavailable status (in-session) | `intent-framed-agent` (refine approach; resolve material conflicts without treating history as authority) |
| `context-surfing` | `.context-surfing/handoff-[slug]-[timestamp].md` | Next session (resume), `plan-interview` (replanning input) |
| `simplify-and-harden` | `learning_loop.candidates` (YAML) | `self-improvement` (pattern logging) |
| `simplify-and-harden-ci` | PR comment + check run + YAML findings | `self-improvement-ci` (recurrence tracking) |
| `self-healing` | `.learnings/HEALS.md` (HEAL entries with verification proof) + `.learnings/heals/<HEAL-ID>/` (lazy artifacts: scripts, patches, notes) | `pre-flight-check` (surfaces prior heals by Pattern-Key / Active-Context); `learning-aggregator` (cross-session recurrence); `self-improvement` (Handoff blocks at Recurrence ≥ 3) |
| `self-improvement` | `.learnings/LEARNINGS.md`, `.learnings/ERRORS.md`, `.learnings/FEATURE_REQUESTS.md` | Promotion targets: `CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md` |

## Signal Routing

| Signal | Source | Action |
|--------|--------|--------|
| Task classified as Medium+ | `skill-pipeline` | Activate `morpheus` first (pause with `## Morpheus Check` when a stronger first-principles framing exists; skip on Trivial/Small unless explicitly invoked via `/morpheus`) |
| Morpheus direction chosen / passed | `morpheus` | Re-classify if scope changed and hand off to `intent-framed-agent` |
| Task classified as Trivial/Small | `skill-pipeline` | Skip `morpheus`; proceed straight to execution (Trivial) or `verify-gate` + `simplify-and-harden` (Small) |
| Plan approved by user | `plan-interview` (explicit opt-in) | Auto-start execution; a faithful intent frame reuses this approval |
| Planning-to-execution transition | User cues ("go ahead", "implement this") | Activate `intent-framed-agent` |
| Initial intent frame emitted | `intent-framed-agent` | Invoke `session-context` once when available, before finalizing the approach |
| Prior-session retrieval complete or unavailable | `session-context` | Refine the same frame and continue; ask only about material unresolved conflicts |
| Large/Long-running task or explicit context-pressure signal | `skill-pipeline` or user | Activate `context-surfing` |
| Implementation complete | Worker | Run `verify-gate` before any applicable `simplify-and-harden` self-pass or independent review |
| Blocking review finding before round 3 | Independent reviewer | Worker reproduces bugs and edge cases with a failing regression test before the fix, then proves it green and reruns `verify-gate` |
| Review fix verified | `verify-gate` | Send the updated diff and evidence for the next independent round |
| Blockers at round 3 or required review unavailable | `simplify-and-harden` | Stop blocked and report unresolved findings and follow-up |
| Stack CI green after local verification and clean independent review | `control-session-orchestrator` | Run final automated PR review on current drafts before requesting human review |
| Recovery returned | `self-healing` | Resume the interrupted step or run `verify-gate` if the repair finished implementation. Preserve blockers and retry budgets. |
| Final evidence available, including blocked runs | `verify-gate` or `simplify-and-harden` | Package applicable PR proof once, run the completion check on committed work and resolve intent with any gaps |
| Drift exit (strong signal) | `context-surfing` | Stop execution, write handoff file, notify user |
| Weak drift signal | `context-surfing` | One local re-anchor, one cold-context check, then escalate or exit |
| Intent Check fired | `intent-framed-agent` | Pause, evaluate scope, user decides |
| Unexpected command / test / build / lint failure | Any execution step (esp. `verify-gate`) | Activate `self-healing` (diagnose → patch → verify → file HEAL) |
| Missing capability / helper needed | Implementation | Activate `self-healing` (write the helper, save under `.learnings/heals/<HEAL-ID>/`, file HEAL) |
| Heal Handoff block emitted | `self-healing` (at Recurrence ≥ 3) | Activate `self-improvement` for promotion to memory file or new skill |
| Error, correction, knowledge gap | Any skill | Activate `self-improvement` |
| Learning promotion threshold met | `self-improvement` | Update CLAUDE.md / AGENTS.md / copilot-instructions.md |

## Precedence Rules

1. **context-surfing exit > intent-framed-agent Intent Check** — If both fire simultaneously, resolve context degradation first. Degraded context makes scope checks unreliable.
2. **Self-pass and independent review**: Run the four self-pass phases once. Resume independent review after verified fixes without restarting the self-pass or its budget.
3. **Plan-interview is strictly explicit opt-in** — Never auto-invoke or recommend by default. Run it only when the user explicitly invokes `/plan-interview`.
4. **Morpheus shows the door; the user walks through it** — Never silently expand scope from a Morpheus challenge without the user's choice.
5. **Quality gates stay enforced:** clean compile, tests pass, observable acceptance criteria hold, and audit-driven edits are re-verified.

## Budget Constraints

| Skill | Constraint | Value |
|-------|-----------|-------|
| `session-context` | Default task-wide retrieval and brief | Two search rounds, three sessions read, roughly 600 tokens; reuse on resume |
| `simplify-and-harden` | Max additional diff | 20% of original diff size |
| `simplify-and-harden` | Document pass | Max 5 comments |
| `simplify-and-harden` | Independent review | 3 rounds total including the initial review, separate from per-phase verification retries |

## Context File Loading

From `context-surfing`, load only bounded anchors at activation:
- The applicable agent instruction file(s)
- The approved plan or intent artifact, when present
- The user task description
- `README.md` only when project structure or purpose is relevant

Load on demand when relevant:
- Specific `.md` files in `skills/`, `docs/`, or `.learnings/`
- `SKILL.md` files for skills being invoked

## Learning Loop Integration

Pattern keys emitted by code review skills:
- **Simplify:** `simplify.dead_code`, `simplify.naming`, `simplify.control_flow`, `simplify.over_abstraction`
- **Harden:** `harden.input_validation`, `harden.authorization`, `harden.error_handling`, `harden.injection_vectors`, `harden.secrets_exposure`

Promotion threshold: recurrence count >= 3, seen across >= 2 distinct tasks, within 30-day window.
