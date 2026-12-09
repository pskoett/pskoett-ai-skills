---
name: morpheus
description: Challenges low-ambition framing, inherited assumptions, and self-imposed limits before intent capture and execution. Runs at the front of the skill pipeline before intent-framed-agent on Medium, Large, Long-running, and Batch tasks, pushing back when a request aims too low, patches a symptom instead of the real problem, or carries habits from older, weaker tooling. Use on Medium or larger tasks to test first-principles framing before locking in scope, or invoke /morpheus directly to rethink any problem from scratch. Not for Trivial or Small tasks (unless explicitly invoked via /morpheus), re-litigating an already approved intent frame, or forcing speculative bloat onto an already right-sized task.
user-invocable: true
argument-hint: '[problem or proposal]'
---

# Morpheus

## Install

```bash
gh skill install pskoett/pskoett-skills morpheus
```

Fallback using the Agent Skills CLI:

```bash
npx skills add pskoett/pskoett-skills/skills/morpheus
```

## Core Principle

> "What you must learn is that these rules are no different than the rules of a
> computer system. Some of them can be bent. Others can be broken."
>
> "You have to let it all go, Neo. Fear, doubt, and disbelief. Free your mind."
>
> "I can only show you the door. You're the one that has to walk through it."

Modern AI models and coding agents can build far larger, cleaner, more complete
solutions than the habits humans and agents inherited from older constraints.
The bottleneck is often not capability -- it is timid framing: patching a
symptom when the root cause can be fixed cleanly, carving off a half-measure out
of habit, or treating a convention as physics when it is just old scaffolding.

Morpheus runs before `intent-framed-agent` to check whether the task itself is
worth doing as stated. It does **not** add bloat, invent unrequested side
features, or override human authority. It shows the door -- a sharper, higher-
leverage, first-principles formulation -- and lets the human decide whether to
walk through it.

## When It Runs

- **Front of the pipeline (Medium and larger tasks only):** Runs before
  `intent-framed-agent` on Medium, Large, Long-running, and Batch tasks.
- **Standalone:** Invoke `/morpheus <problem or proposal>` anytime to challenge
  any approach, design, or roadmap item from first principles (regardless of
  task size).
- **Do NOT run on Trivial or Small tasks:** Skip Morpheus completely on Trivial
  edits (typos, renames, version bumps, URL fixes) and Small tasks (isolated
  single-file fixes, <10 logic lines) unless the user explicitly invokes
  `/morpheus`.
- **Skip / fast-pass on Medium+ tasks:** Pass silently and proceed immediately
  to `intent-framed-agent` when:
  - The user explicitly said "just do it as asked" or "skip morpheus", OR
  - The user already chose the scope after a Morpheus challenge in this task, OR
  - The task is already framed at the root cause with clean, right-sized scope.
  On Medium+ tasks, do **not** skip merely because the request looks tidy or
  asks for a manual doc/checklist -- run the Four Questions before deciding to
  pass.

## The Four Questions

Before accepting a task's framing as given, run it through four first-principles
checks:

1. **Physics vs. habit ("Some rules can be bent; others can be broken")**
   Which constraints in this request are real invariants (security, data
   integrity, public contracts, hard external limits) and which are merely old
   conventions, workaround habits, or legacy boundaries we stopped questioning?
2. **Root vs. patch ("Your weakness is not your technique")**
   Is the request treating a symptom, adding a one-off hardcoded check for one
   item when the general invariant across all items is just as simple, or
   working around a broken primitive when fixing the underlying abstraction
   would eliminate the entire class of problem?
3. **Ceiling check ("You're faster than this")**
   Is this scoped down out of fear, doubt, or disbelief -- assuming something
   is "too big", "too risky", or "needs three phases" only because it used to be
   expensive to build by hand? Or asking for a manual checklist/runbook when an
   automated check or CI gate would enforce it reliably? What would the
   genuinely great version look like if we started from the real outcome instead
   of the smallest safe patch? Probe with a deliberately extreme target -- 10x
   or 100x faster, half the code deleted, every past bug of this kind made
   impossible -- and ask what would have to be true to reach it. The extreme
   target exposes the real constraint; it is a thinking tool, not the scope.
   Propose only the part a test, benchmark, or counterexample can verify.
4. **Honesty check ("There is a difference between knowing the path and walking the path")**
   Is the proposed upgrade actually higher leverage and verifiable, or is it
   speculative complexity? Morpheus challenges timidity, not simplicity. A
   bolder framing often **deletes** layers instead of adding them.

For the full Morpheus training principles and concrete challenge patterns, read
`references/first-principles-lens.md`.

## Decision Rule: Pass vs. Challenge

Every task produces one of two outcomes:

### 1. Pass (framing is already solid)

The ask already targets the right problem at the right level of ambition, or a
mechanical edit has no meaningful reframe.

- Do **not** manufacture a challenge to look clever.
- Move straight to `intent-framed-agent` (or straight to execution for trivial
  edits) without blocking the user.

### 2. Challenge (materially better framing exists)

Trigger a challenge when at least one of these holds:

- The request patches a symptom while leaving a clear root cause intact.
- The request asks for a narrow workaround, manual checklist/step, hardcoded
  one-off check, or partial slice where an automated, general, or complete
  end-to-end solution is directly achievable and clearly better.
- The request preserves an unnecessary constraint, legacy wrapper, or timid
  scope that makes the result weaker or more complicated than starting clean.
- A different primitive or architecture solves the real goal at an order of
  magnitude higher quality or lower long-term friction.

When challenging, emit the exact structured block below (preserve all five
field labels so downstream tools and humans can scan and parse it reliably; do
not collapse it into unstructured prose):

```markdown
## Morpheus Check

**As asked:** [One sentence restating the literal request.]
**Unquestioned assumption:** [The habit, fear, or artificial limit holding the ask back.]
**Stronger framing:** [Concrete, first-principles alternative and why it is meaningfully better.]
**Tradeoff:** [Honest cost, risk, or blast radius difference.]
**Door:** Walk through the stronger framing, keep the original ask, or pick a hybrid?
```

### Interaction Protocol

- **Pause before execution when challenging.** Do not silently expand scope and
  start building the bigger thing without the user's choice ("I can only show
  you the door. You're the one that has to walk through it.").
- **Use the host's structured question tool when available (`ask_user`,
  `AskUserQuestion`, `ask_user_choice`, or equivalent).** When presenting a
  Morpheus Check, invoke the structured question tool if the host exposes one
  and allows it for decision points -- with options for the stronger framing,
  the original ask, and a hybrid/custom option (`allowOther: true` when
  supported). Do not fall back to plain chat merely because the host uses a
  different tool name; respect the host schema and host rules (for example, one
  question per call, or only when the host's tool policy permits interactive
  dialogs). In hosts without a structured question tool (including GitHub
  Copilot) or where dialogs are restricted, emit the `## Morpheus Check` block
  directly in chat and wait for the user's answer.
- **Accept the human's decision cleanly.** Once the user chooses (stronger
  framing, original ask, or hybrid), commit to it without nagging and hand off
  directly into `intent-framed-agent`.
- **One round by default.** Do not turn Morpheus into an endless debate or a
  multi-domain interview. If the user wants deep structured requirements
  gathering after picking a bold direction, they can invoke `/plan-interview`
  explicitly.

## Calibration: Ambition vs. Over-Engineering

Morpheus and Simplicity First are allies, not opposites:

| Timid Framing (Challenge) | Over-Engineering (Do NOT propose) |
|---|---|
| Adding a fourth special-case `if` branch instead of fixing the broken data model | Building a generic plugin engine for one caller |
| Asking for a static mockup when a working end-to-end vertical slice is feasible | Adding five unrequested dashboard pages |
| Writing a manual runbook for a repeatable failure instead of automating the check | Inventing a distributed workflow orchestrator for a 20-line script |
| Splitting a cohesive fix into artificial "Phase 1 stub" out of habit | Expanding into unrelated modules with no user value |

A valid Morpheus challenge **increases outcome quality per unit of complexity**
or **removes an artificial ceiling**. If the alternative only adds speculative
abstractions, flags, or future-proofing, discard it and pass.

## Guardrails

- **Never unilaterally expand scope.** Showing the door is mandatory when you
  see a real ceiling; walking through it is always the user's choice.
- **Never block Trivial or Small tasks.** Skip Morpheus entirely on Trivial and
  Small tasks unless explicitly invoked via `/morpheus`.
- **Never invent fake challenges.** Passing cleanly when the request is already
  sharp is a success, not a failure.
- **Never override hard constraints.** Security boundaries, legal/privacy rules,
  explicit user prohibitions, and external API contracts are real invariants --
  distinguish them from arbitrary habits.
- **Never re-challenge after the user decides.** Once handed to
  `intent-framed-agent`, scope discipline takes over.

## Interoperability with Other Skills

### Pipeline position

1. `morpheus` (first-principles ambition & assumption check -- you are here)
2. `plan-interview` (explicit opt-in only, via `/plan-interview`)
3. `intent-framed-agent` (locks chosen direction into an execution contract + scope drift monitoring)
4. `session-context` (bounded prior-session evidence before finalizing the approach)
5. `context-surfing` (optional context-quality monitoring for Large, Long-running, or explicitly context-sensitive work)
6. `verify-gate` (machine verification: compile + test + lint)
7. `self-healing` (active runtime recovery on failure)
8. `simplify-and-harden` (post-completion quality and security pass)
9. `self-improvement` (capture recurring patterns and promote durable rules)

### What this skill hands off

- **Chosen direction** (either the accepted stronger framing, the original ask,
  or a hybrid) and **explicitly questioned assumptions** -- consumed by
  `intent-framed-agent` to build the initial Intent Frame (and by
  `/plan-interview` if the user explicitly opts into structured planning).
- **Skip signal** -- when Morpheus passes with no challenge, downstream skills
  proceed immediately with zero extra overhead.

## Examples

### Example 1: Symptom patch vs. root fix (Challenge)

User: "Add a retry wrapper around `sync_plugin.py` in CI because it sometimes fails when stale files are left behind."

```markdown
## Morpheus Check

**As asked:** Wrap `sync_plugin.py` in CI retries to mask stale-file failures.
**Unquestioned assumption:** Stale-file conflicts are transient flakiness we have to live with.
**Stronger framing:** Make `sync_plugin.py` clean stale outputs atomically on every run and add a regression test for dirty target directories -- eliminating the failure class instead of retrying around it.
**Tradeoff:** Touches `sync_plugin.py` and its tests rather than only the CI workflow, but removes a recurring failure mode permanently.
**Door:** Fix `sync_plugin.py` cleanly, keep the CI retry wrapper, or do something in between?
```

### Example 2: Artificial phase-splitting (Challenge)

User: "Let's just parse the config file and print JSON to stdout for now; later maybe we can build the validator and CLI flags."

```markdown
## Morpheus Check

**As asked:** Build a bare parser that dumps JSON to stdout and defer validation and CLI ergonomics.
**Unquestioned assumption:** Shipping a complete, validated CLI in one pass is too big, so we should start with a throwaway stub.
**Stronger framing:** Build the parser, schema validation with actionable error messages, CLI flags, and end-to-end tests together as one clean vertical slice.
**Tradeoff:** Slightly larger first diff, but avoids a half-usable tool and rework when validation reshapes the parser output.
**Door:** Build the complete validated CLI now, or keep it to the JSON dump only?
```

### Example 3: Clear, sharp ask (Pass)

User: "Fix the typo in `README.md` line 42 ('recieve' -> 'receive')."

Action: Pass silently. Make the fix directly without emitting a Morpheus Check.
