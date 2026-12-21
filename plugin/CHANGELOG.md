# Changelog

## 2.11.0 - 2026-12-21

### Added
- `record-check.mjs` records the planned outcomes, commit and verification result. `pr-proof.mjs --check` checks the evidence against that record and flags missing or stale PR reports. Committed work without a PR can use the same check without generating HTML.

### Changed
- Coding tasks enter `skill-pipeline` even when a specialist starts first. After a repair, `self-healing` returns to the interrupted step or hands the completed fix to `verify-gate`.
- Interaction changes require screenshots and a recording. A missing capture or unavailable host keeps the affected outcome unproven.

---

## 2.10.0 - 2026-12-21

### Added
- `irrefutable-proof` builds offline PR reports and a searchable decision timeline from explicit public Git trailers. Reviewers can follow each outcome to its checks, screenshots, recordings and animated Projections. Rendering makes no model calls.
- `/irrefutable-proof setup` inspects existing verification jobs and proposes how to collect evidence. GitHub publication requires separate approval.

### Changed
- The pipeline carries named outcomes from intent through verification and review. It generates local reports by default for PRs that change behavior, architecture or high-impact configuration. Missing or stale evidence leaves outcomes unproven.
- Independent review stops after three rounds. Stacked PRs require current green checks and a final automated review before human review.

---

## 2.9.2 - 2026-12-04

### Removed
- **Entire CLI integration**: removed `.entire/` config, `plugin/hooks/` (`hooks.json` and `scripts/entire-wrapper.sh`), `plugin/.copilot-plugin/hooks`, and Entire-specific plugin hook validation.

### Changed
- **General session & git history guidance**: updated `learning-aggregator` (`--deep` mode and evals), `context-surfing`, `intent-framed-agent`, and `skill-pipeline` to rely on native coding-agent session history and git/provider records instead of a third-party capture CLI.
- **Copilot plugin validation**: made `hooks` optional in `scripts/validate-plugin.py` while continuing to validate declared plugin hook assets when present.
- **Version alignment**: bumped native, portable, and marketplace manifests to `2.9.2` and synchronized generated skill bundles and managed `.agents/skills/` installations.

---

## 2.9.1 - 2026-12-03

### Changed
- **Scope `morpheus` to Medium+ tasks**: `skill-pipeline` and `morpheus` now skip Trivial and Small tasks completely unless `/morpheus` is explicitly invoked, avoiding upfront latency on small fixes.

### Fixed
- **Copilot CLI install command**: updated `README.md` to use the qualified `copilot plugin install pskoett-ai-skills@pskoett-ai-skills` spec required by GitHub Copilot CLI.

---

## 2.9.0 - 2026-12-03

### Added
- **Morpheus skill (`morpheus`)**: first-principles ambition and assumption check that runs at the front of `skill-pipeline` before `intent-framed-agent` on every task. Challenges timid framing, symptom-only patches, and inherited pre-AI limits using the host's structured question tool when available (or chat), while fast-passing trivial mechanical edits and already-sharp asks.

### Changed
- **Pipeline entry & planning downgrade**: moved `morpheus` to the front of the inner loop and downgraded `plan-interview` to explicit opt-in only (`/plan-interview`); `skill-pipeline` no longer auto-invokes or recommends it by default.
- **Verify Gate E2E proof (`verify-gate`)**: upgraded Phase 5 to require irrefutable end-to-end proof through the real user path (with control cases, before/after evidence, and inspected screenshots or recordings when visual), explicitly distinguishing unit tests from real end-to-end proof and adding a `PASSED WITH GAPS` signal when an environment cannot observe an outcome.
- **Version alignment**: bumped native, portable, and marketplace manifests to `2.9.0` and synchronized generated skill bundles and managed `.agents/skills/` installations.

---

## 2.8.1 - 2026-10-27

### Added
- **Verification references**: add optional Playwright and agent-qa guidance for test selection, result interpretation, and outcome evidence.

### Fixed
- **agent-qa exit codes**: clarify that exit `2` can follow partial execution; preserve any run ID and available evidence.

---

## 2.8.0 - 2026-10-25

### Removed
- **Named agent presets**: remove all six definitions and their Copilot links. Explicit calls to those presets must migrate to the skill-guided workflows; no aliases remain.

### Changed
- **Independent review**: preserve complexity, security, and spec review guidance in `simplify-and-harden`; batch work uses on-demand general-purpose read-only reviewers rather than three fixed presets.
- **Context recovery**: `context-surfing` supplies the cold-context review brief directly, including evidence, reporting, and unavailable-review handling.
- **Learning promotion**: `self-improvement` owns revalidation, human-approved instruction changes, provenance, and eval handoff. Logging remains in the main agent's existing skill workflow.
- **Version alignment**: bump native, portable, and marketplace manifests to 2.8.0 and synchronize generated skill bundles.

---

## 2.7.1 - 2026-10-17

### Fixed
- **Self-improvement hooks**: use Claude and Copilot failure events with host-specific output contracts, ignore misleading success output, and keep Codex on prompt reminders where shell exit status is unavailable.
- **Installation guidance**: document canonical sources, agent-specific paths and trust requirements, and Amp skill discovery versus native per-turn plugins.

### Changed
- **Self-improvement scope**: remove OpenClaw integration and move installation details into references; synchronize generated bundles and the installed `.agents` copy.
- **Claude registration**: generate self-improvement hooks from a canonical asset, with regression coverage for failure guidance and bundle synchronization.

---

## 2.7.0 - 2026-10-17

### Added
- **Session Context (beta)**: bounded, cited task-relevant session retrieval after the initial intent frame and before finalizing the approach. Included in native and portable bundles, with no branch requirement, history service, or automatic startup hook.
- **Routing evals**: scenarios for ordered retrieval, unavailable versus irrelevant history, stale instructions and sharing boundaries, and targeted clarification.

### Changed
- **Intent framing**: clarify only material gaps, reuse clear implementation requests and approved plans, and refine the same frame after session-context. `plan-interview` remains optional and explicitly invoked.
- **Pipeline integration**: route session-context through intent framing once, preserve approved decisions, and reuse findings on resume and across related work units.
- **Version alignment**: update native, portable, and marketplace manifests to 2.7.0. Retrieval benefit over a no-history baseline remains unmeasured.

---

## 2.6.2 — 2026-10-03

### Added
- **Skill context review**: assess whole-skill applicability and individual instructions, references, scripts, and dependencies, including skills without source learnings.
- **Approval-bound proposals**: self-improvement and self-healing surface concrete skill changes on the first relevant occurrence, while preserving skill assets until explicit scoped approval.
- **Behavioral coverage**: approval-boundary, standalone handoff, authorized-edit, and approval-blocked recovery fixtures.

### Fixed
- **Recovery state**: pending verification can honestly record an unapplied skill repair awaiting approval; task recovery proof never implies that a skill proposal was applied.

---

## 2.6.1 — 2026-10-03

### Fixed
- **Learning capture**: record decay type, rate, authority, revalidation, and honest validation state when saving each learning, including one-off entries that never recur or reach promotion.
- **Unpromoted review**: maintain pending and resolved learnings as well as promoted context; preserve history and recurrence while retiring superseded guidance.
- **Standalone self-improvement**: include capture and review guidance without requiring context-decay to be installed; refine the existing contract at promotion.

### Added
- **Capture and review evals**: fixtures for initial one-off logging and maintenance of unpromoted entries.

---

## 2.6.0 — 2026-10-03

### Added
- **Context Decay**: standalone persistent-knowledge maintenance using decay type and rate, source checks, and retain / revise / externalize / retire outcomes. Included in both native and portable plugin bundles.
- **Behavioral evals**: three fixture-backed scenarios with nineteen checks covering standalone audits, promotion, and maintenance; development fixtures remain outside shipped bundles.

### Changed
- **Self-improvement integration**: optionally hand promoted learnings and due reviews to context-decay, preserve learning history and recurrence counts, and prefer source retrieval over stale copied facts.
- **Version alignment**: update Claude Code, Codex, GitHub Copilot, marketplace, and portable package manifests to 2.6.0.

---

## 2.5.0 — 2026-09-05

### Added
- **Agent Plugins 1.0 package**: ship a schema-valid portable package from `agent-plugin/` with the existing curated 15-skill bundle and MIT license.
- **Official schema validation**: vendor the published Agent Plugins 1.0.0 manifest and MCP schemas and validate the portable manifest against JSON Schema Draft 2020-12.

### Changed
- **Generated skill distributions**: `scripts/sync_plugin.py` now updates both native client skill mirrors and the portable Agent Plugins skill tree from canonical sources while preserving executable modes and excluding development-only eval fixtures.
- **Version alignment**: bump Claude Code, Codex, GitHub Copilot, marketplace, and portable package manifests together.

---

## 2.4.1 — 2026-09-05

### Fixed
- **Read-only research completion**: allow source-backed read-only units to report truthful `not-run` verification only when runtime checks were explicitly out of scope, no files changed, and cited evidence meets the declared success criteria. Implementation and configuration changes remain pass-gated.
- **Result-gate coverage**: add positive and negative fixtures that distinguish completed read-only research from unverified implementation.
- **Consumer validation**: express the self-improvement promotion threshold without angle brackets in its skill description so strict skill validators accept the bundled metadata.

---

## 2.4.0 — 2026-09-05

### Fixed
- **Installable plugin hooks**: moved the optional Entire wrapper into the packaged hooks tree, validate every referenced hook asset in the built artifact, and diagnose missing or failed Entire integration without blocking agent work.
- **Bounded Entire execution**: optional Entire hooks now time out after five seconds, terminate their process group, preserve valid adapter output (including policy denials), and keep diagnostics off hook-protocol stdout.
- **Verification contracts**: distinguish intermediate proof from the requested host, workspace, loaded artifact, real interaction, and observable outcome.
- **Worker recovery**: preserve exact downstream schemas, validate before submission, change diagnosis or input after deterministic failures, pilot homogeneous shared-service batches, and pause repeated cross-unit failures.
- **Learning provenance**: deduplicate copied/forked/forwarded evidence, require stable task lineage for cross-task recurrence, respect terminal statuses, and fall back when Entire has no checkpoints.
- **Interaction contracts**: reuse valid approval, preserve enduring user constraints across intent pivots, use host-neutral structured questions, bound context recovery, and consume handoffs only after successful re-entry.
- **Quality and eval contracts**: include high-impact configuration in simplify-and-harden, require fresh post-edit verification, test skills from the catalog rather than root-file inventories, preserve validator diagnostics, and distinguish structural assertions from behavioral evidence.

### Changed
- **Batch routing**: route broad work through bounded standard-pipeline units with per-unit and combined verification plus independent review.
- **Generated plugin mirrors**: synchronized all changed bundled skills and references with their canonical sources.

### Removed
- **agent-teams-simplify-and-harden**: retired the canonical skill, plugin mirror, and live routing while retaining independent read-only auditors.

---

## 2.3.0 — 2026-06-12

### Fixed
- **self-improvement `error-detector.sh`**: now reads the hook payload as JSON from stdin (the previously referenced `CLAUDE_TOOL_OUTPUT` env variable never existed) and returns its reminder as `hookSpecificOutput.additionalContext` JSON, which PostToolUse requires for output to reach the model. The hook had never fired.
- **self-healing `detect-failure.sh`**: same output-channel fix; now also probes `tool_response.exit_code` (the real Claude Code/Codex payload field).
- **Hook docs rewritten against verified vendor documentation**: removed the fictional `.codex/settings.json` hook system; documented real Codex CLI hooks (`.codex/hooks.json` behind the `codex_hooks` feature flag) and Copilot hooks (`.github/hooks/*.json`, logging/policy only — output cannot inject context). Removed the unsupported UserPromptSubmit matcher tip and the invalid JSON-comments example.
- **Hook command paths**: install-location aware everywhere; plugin skill frontmatter hooks now use `${CLAUDE_PLUGIN_ROOT}` instead of relative paths that resolved against the project cwd.
- **Routing contradiction resolved**: context-surfing's pipeline depth table now matches skill-pipeline (canonical) — verify-gate runs for Small and Medium tasks.
- **CI promotion chain**: learning-aggregator-ci now reads `HEALS.md` and parses `Handoff` blocks; self-improvement-ci's read-only contract clarified with an explicit Heal Handoff Intake procedure.
- **Promotion threshold unified** (Recurrence-Count >= 3, 2+ distinct tasks, 30-day window) across self-improvement, self-healing, self-healing-ci, and both aggregators.
- **plan-interview / intent-framed-agent**: clarified that plan-approval auto-start flows into the Intent Frame, whose own confirmation still applies.
- **Plugin-only agents** (context-monitor, harness-updater): standalone skills now carry fallbacks for environments without the plugin bundle.
- **agent-teams-simplify-and-harden**: added environment requirements and a fallback path for environments without team tools or subagents.
- **skill-tester**: SKILL.md now states which checks run-tests.sh automates vs agent-performed; removed unused PLUGIN_DIR; skill-tester-ci no longer shadows the system TMPDIR variable.
- **self-improvement consistency**: single promotion threshold, openclaw guidance fully factored to references/, status vocabulary completed, asset templates match documented categories.

### Added
- **error-detector.sh multi-agent support**: handles Claude Code/Codex (`tool_response`) and Copilot (`toolResult.textResultForLlm` + `resultType`) payload shapes, with in-script shell-tool filtering for agents without matchers.
- **self-improvement assets**: `ERRORS.md` and `FEATURE_REQUESTS.md` file templates (previously promised, missing).

### Removed
- `skills/self-healing-workspace/` scratch directory (benchmark summaries preserved under `skills/self-healing/evals/`).

---

## 2.0.0 — 2026-04-11

### Added — Two Loops Implementation
- **verify-gate**: Machine verification gate (compile, test, lint) between implementation and quality review with fix loop
- **learning-aggregator**: Cross-session analysis of .learnings/ files — finds patterns, ranks promotion candidates
- **pre-flight-check**: Session-start scan that surfaces relevant learnings, errors, and eval status
- **eval-creator**: Creates permanent eval cases from promoted learnings and runs regression checks

### Agents
- **harness-updater**: Applies promotion candidates to CLAUDE.md, AGENTS.md, copilot-instructions.md

### Hooks
- SessionStart: pre-flight-check surfaces accumulated learning signals

### Changed
- Moved self-improvement and context-surfing hooks from plugin-level hooks.json into SKILL.md frontmatter
- Updated skill-pipeline with full two-loop routing (inner loop + outer loop)
- Updated pipeline depth table to include verify-gate and pre-flight-check at all levels

---

## 1.0.0 — 2025-03-16

### Added
- **plan-interview**: Structured interview before implementation planning
- **intent-framed-agent**: Intent capture and scope drift monitoring during execution
- **context-surfing**: Context window health monitoring with clean handoff on drift
- **simplify-and-harden**: Post-completion simplify, harden, and micro-documentation passes
- **self-improvement**: Learning capture with hook-based activation and error detection
- **agent-teams-simplify-and-harden**: Parallel implementation and audit loop using agent teams

### Agents
- simplify-auditor, harden-auditor, spec-auditor, context-monitor, self-improvement-logger

### Hooks
- UserPromptSubmit: self-improvement activator reminder
- PostToolUse (Bash): automatic error detection
- SessionStart: context-surfing handoff file checker
