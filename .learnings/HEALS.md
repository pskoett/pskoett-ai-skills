# Verified runtime recoveries

## [HEAL-20261005-001] isolated-plugin-validation-dependencies

**Logged**: 2026-10-05
**Status**: verified
**Trigger**: env-issue
**Area**: validation
**Priority**: low

### Failure
`./scripts/sync-plugin.sh context-decay` failed with
`ModuleNotFoundError: No module named 'yaml'`. The portable validator also
reported missing `jsonschema` in the orb's default Python environment.

### Diagnosis
The validation scripts need Python packages absent from the default interpreter.

### Fix
Run the existing commands with isolated dependencies:
`uv run --with pyyaml --with jsonschema -- bash -c './scripts/sync-plugin.sh context-decay && python3 scripts/validate-agent-plugin.py'`.

### Verification
The command exited 0: `SYNCED context-decay` and
`Agent Plugins package validation passed: 16 portable skills, 48 portable artifacts, 16 native mirrors, MCP not declared, version 2.6.2.`

On 2026-10-17, the same missing `yaml` dependency blocked self-improvement sync
and its regression checks. Re-ran with
`uv run --with PyYAML==6.0.3 --with jsonschema==4.25.1 -- bash -c './scripts/sync-plugin.sh self-improvement && python3 scripts/test-sync-plugin.py && python3 scripts/validate-agent-plugin.py'`.
Exit 0: `SYNCED self-improvement`, `Portable sync regression checks passed.`,
and package validation passed for 17 portable skills and 17 native mirrors.

On 2026-10-25, agent-preset removal hit the same missing `yaml` dependency.
`uv run --with PyYAML==6.0.3 ./scripts/sync-plugin.sh` exited 0 and synced all
17 skills. Validation with the pinned PyYAML/jsonschema environment passed for
version 2.8.0, including 17 native mirrors and 5 managed installed copies.

On 2026-10-27, PR #12 review reproduced the missing `yaml` import. The same
pinned uv environment passed the import probe, both packaging regression
scripts, both distribution validators, and verify-gate regeneration. The
isolated PR worktree remained clean after regeneration.

On 2026-12-09, morpheus and eval-creator edits hit the same missing `yaml`
import. The pinned uv environment synced both skills, and the sync regression
checks, the package validator, and skill-tester all passed.

### Metadata
- Related Files: scripts/sync_plugin.py, scripts/validate-agent-plugin.py
- Pattern-Key: env.plugin_validation_python_dependencies
- Recurrence-Count: 5
- First-Seen: 2026-10-05
- Last-Seen: 2026-12-09
- See Also: https://ampcode.com/threads/T-01a1745a-d748-76f8-840f-3df0e1fe6be8

### Context Maintenance
- Decay-Type: dependency
- Decay-Rate: medium, recheck when the Python environment or validation dependencies change
- Authority: scripts/sync_plugin.py imports and executed validation; Owner: repository maintainer
- Revalidation: run sync and package checks with the README's pinned dependencies; report unavailable tooling rather than skipping checks
- Validation: verified; Last-Validated: 2026-12-09; Evidence: sync and package validation exited 0
- Disposition: enforce; Application: `scripts/sync-plugin.sh` now falls back to the pinned uv environment when `yaml` is missing

### Handoff
- Promotion Target: project validation guidance, pending human approval
- Distilled Rule: Run plugin sync and validation in an isolated `uv run --with PyYAML==6.0.3 --with jsonschema==4.25.1` environment when the default interpreter lacks those dependencies.
- Approval: superseded on 2026-12-09; the owner asked to fix it in the sync wrapper instead of promoting a rule

---

## [HEAL-20261017-001] gh-local-skill-selection

**Logged**: 2026-10-17
**Status**: verified
**Trigger**: tool-failure
**Area**: validation
**Priority**: low

### Failure
The disposable installer probe using gh 2.99.0 with the repository root,
`skills/self-improvement`, and `--from-local` exited 1:
`skill "skills/self-improvement" not found in local directory`.

### Diagnosis
The attempted exact-path selection did not work in this local-install invocation.
Do not assume all remote path-selection behavior applies to `--from-local`.

### Fix
Use the canonical `skills/` directory as the local source and the discovered name:
`gh skill install /home/user/workspace/repo/skills self-improvement --from-local --agent <agent> --scope project`.

### Verification
Re-ran the install in four disposable Git repositories. All exited 0 and created
`SKILL.md`: `.claude/skills/self-improvement/` for `claude-code`, and
`.agents/skills/self-improvement/` for `codex`, `github-copilot`, and `amp`.
Temporary repositories were removed; no active skill installation changed.

### Metadata
- Pattern-Key: cli.gh_local_skill_selection
- Recurrence-Count: 1
- First-Seen: 2026-10-17
- Last-Seen: 2026-10-17

---

## [HEAL-20261017-002] amp-plugin-exec-lifecycle-probe

**Logged**: 2026-10-17
**Status**: abandoned
**Trigger**: tool-failure
**Area**: validation
**Priority**: low

### Failure and Diagnosis
Amp CLI 0.0.1792254886-g14d018 returned exit 0 with no result from
`amp plugins exec <plugin> agent.start --data <fixture>`.
A temporary wrapper wrote a load sentinel but no callback-result sentinel.
The plugin loaded; callback dispatch was not demonstrated. Root cause unknown.
The debug log showed plugin-process shutdown code 130, not a handler exception.

### Fix and Verification
No host fix applied. A separate Bun harness invoked the production handler and
verified one hidden reminder for three prompts, no prompt-text interpolation,
and no other registered event or return action. This verifies the handler
contract only, not Amp lifecycle delivery. Corrected the new Amp setup reference
to state this limitation. Full lifecycle verification remains pending deployment
and a real prompt; do not count CLI exit 0 as proof. Removed temporary probes.

### Metadata
- Pattern-Key: cli.amp_plugin_exec_agent_start
- Recurrence-Count: 1
- First-Seen: 2026-10-17
- Last-Seen: 2026-10-17

---

## [HEAL-20261018-001] absent-local-skill-validator

**Logged**: 2026-10-18
**Status**: verified
**Trigger**: missing-capability
**Area**: validation
**Priority**: low

### Failure and Diagnosis
Looking for `.agents/skills/skill-creator/scripts/quick_validate.py` failed with
exit 2. That local skill contains only instructions and a license. The alternate
`.claude/skills/skill-creator/scripts/quick_validate.py` path is also absent;
`run-tests.sh` skips its optional spec check when that helper is unavailable.

### Fix and Verification
Used the README's independent Agent Skills reference CLI instead of treating the
shell convention checks as full spec validation:
`uvx --from 'git+https://github.com/agentskills/agentskills.git#subdirectory=skills-ref' skills-ref validate .agents/skills/context-surfing`
returned exit 0, `Valid skill: .agents/skills/context-surfing`.
This is a verified validation workaround, not restoration of the missing helper.
No skill installation or skill-tester change was made.

On 2026-12-21, `skills-ref validate` passed for all 22 canonical skills,
18 portable skills and the managed `simplify-and-harden` copy.

### Metadata
- Pattern-Key: validation.absent_local_skill_validator
- Recurrence-Count: 2
- First-Seen: 2026-10-18
- Last-Seen: 2026-12-21
- Related Files: skills/skill-tester/scripts/run-tests.sh, README.md
- See Also: https://ampcode.com/threads/T-01a298f4-871d-7659-abc8-a2524f86d10b

---

## [HEAL-20261018-002] staged-generated-reference-whitespace

**Logged**: 2026-10-18
**Status**: verified
**Trigger**: tool-failure
**Area**: validation
**Priority**: low

### Failure and Diagnosis
`git diff --cached --check` exited 2 after staging a newly generated `.agents`
reference. Earlier unstaged checks did not include this previously untracked file.
Its trailing spaces came unchanged from the canonical simplify-and-harden reference.

### Fix and Verification
Formatted the canonical reference with `git stripspace`, inspected the result to
confirm only trailing spaces changed, and regenerated with
`./scripts/sync-plugin.sh simplify-and-harden`. Restaged source and mirrors.
`git diff --cached --check`, the distribution validator, and sync regression
checks all returned exit 0. Run the staged check before committing new files;
repair generated whitespace at its source rather than breaking mirror parity.

### Metadata
- Pattern-Key: validation.staged_generated_whitespace
- Recurrence-Count: 1
- First-Seen: 2026-10-18
- Last-Seen: 2026-10-18
- Related Files: skills/simplify-and-harden/references/agent-context-snippets.md, scripts/sync_plugin.py

---

## [HEAL-20261025-001] preexisting-ci-skill-validation-failure

**Logged**: 2026-10-25
**Status**: abandoned
**Trigger**: tool-failure
**Area**: validation
**Priority**: low

### Failure and Diagnosis
`bash skills/skill-tester-ci/scripts/run-tests.sh` exits 1 because
`self-healing-ci/references/workflow-example.md` contains write permissions.
The checker also emits `integer expression expected`: a zero-match `grep -c`
prints `0` and exits 1, then `|| echo "0"` adds a second line to the value.
Both files are unchanged by the agent-preset removal.

### Fix
No repair applied. The shipping request permits ignoring a failing check only
after reproducing it on `origin/main`; changes to these CI skills are outside
the requested agent-preset removal.

### Verification
The same command on a clean detached worktree at origin/main commit
47dc16a produced the same permission failure, shell diagnostics, and exit 1.
This proves the failure predates the thread, not that the check was fixed.
Both runs skipped workflow compilation because `gh-aw` is absent. Independent
`skills-ref validate` checks passed for all 21 canonical and 17 portable skills.

On 2026-12-21, the CI skill suite exited 1 with identical output before
and after the interactive review changes (baseline `f7d61da`). The strict
permission check still rejects `self-healing-ci`. No CI skills changed.

The 2.10.0 release check and a clean archive of `origin/main` at `e541a20`
both exited 1. Comparing the complete CI suite output showed no difference.

The 2.11.0 check and a clean archive of `origin/main` at `72513fe` also
exited 1 with identical output. No CI skill or permission changes shipped.

### Skill Review Proposal
- Approval: pending
- Application: proposed
- In `skills/skill-tester-ci/scripts/run-tests.sh`, count zero matches once and check permissions in each workflow block rather than matching documentation. Review the `self-healing-ci` write requirements separately before changing policy. No permission change tested or applied.

### Metadata
- Pattern-Key: validation.ci_skill_preexisting_permission_failure
- Recurrence-Count: 4
- First-Seen: 2026-10-25
- Last-Seen: 2026-12-21
- Related Files: skills/skill-tester-ci/scripts/run-tests.sh, skills/self-healing-ci/references/workflow-example.md
- See Also: https://ampcode.com/threads/T-01a1745a-d748-76f8-840f-3df0e1fe6be8
- See Also: https://ampcode.com/threads/T-01a298f4-871d-7659-abc8-a2524f86d10b
- See Also: https://ampcode.com/threads/T-01a297c1-a296-76fe-90e0-2ec789d3f6e3

### Handoff
- Promotion target: CI permission check, pending approval.
- Distilled rule: Compare failures with the unchanged base and keep the policy failure visible until resolved.

---

## [HEAL-20261027-001] gh-pr-diff-stat

**Logged**: 2026-10-27
**Status**: verified
**Trigger**: tool-failure
**Area**: review
**Priority**: low

### Failure and Diagnosis
`gh pr diff 12 --stat` exited 1 with `unknown flag: --stat`.
The installed gh command supports diff output, not Git's stat flag.

### Fix and Verification
`gh pr diff 12 | git apply --stat` exited 0 and displayed the expected seven
files and 224 insertions. Use gh for retrieval and Git for diff statistics.

### Metadata
- Pattern-Key: tooling.gh_pr_diff_stat
- Recurrence-Count: 1
- First-Seen: 2026-10-27
- Last-Seen: 2026-10-27

---

## [HEAL-20261221-001] isolate-git-fixture-signing

**Logged**: 2026-12-21T08:45:33Z
**Status**: verified
**Trigger**: env-issue
**Area**: tests
**Priority**: low

### Failure and Diagnosis
Creating synthetic history for PR proof failed with `No signing key is available for this commit`. The disposable repository inherited signing for the orb identity, which cannot sign as a fixture author.

### Fix and Verification
Set `commit.gpgsign=false` only in the disposable fixture. Both commits succeeded, `git log` listed two revisions, and `projections compare` reported three changes. Leave the project and global Git settings alone.

### Metadata
- Pattern-Key: tests.fixture_git_signing
- Recurrence-Count: 1
- First-Seen: 2026-12-21
- Last-Seen: 2026-12-21

---

## [HEAL-20261221-002] playwright-video-runtime

**Logged**: 2026-12-21T08:51:03Z
**Status**: verified
**Trigger**: env-issue
**Area**: tests
**Priority**: low

### Failure and Diagnosis
Playwright 1.58.2 on Node 26 stalled after downloading ffmpeg and timed out closing video contexts. The scratch test also matched both a button and the empty-state text with `getByText('Clear filters')`.

### Fix and Verification
Used Node 22 for the same Playwright version with a fresh `PLAYWRIGHT_BROWSERS_PATH` and selected the button by role. `playwright install ffmpeg` completed. All three Chromium cases passed, and the collector retained three screenshots and two recordings.

### Metadata
- Pattern-Key: tests.playwright_video_runtime
- Recurrence-Count: 1
- First-Seen: 2026-12-21
- Last-Seen: 2026-12-21

---

## [HEAL-20261221-003] count-distinct-trial-media

**Logged**: 2026-12-21T18:48:33Z
**Status**: verified
**Trigger**: tool-failure
**Area**: tests
**Priority**: low

### Failure and Diagnosis
The behavioral audit exited 1 on the invoice recording count. Two scenarios referenced the same MP4 because the recording covered both the toggle and Save.

### Fix and Verification
Count distinct filenames per run for the media inventory. Keep per-scenario checks intact. The nine-case audit then exited 0 and counted eight screenshots and one recording. The checker still rejected the missing Windows run.

### Metadata
- Pattern-Key: tests.shared_media_inventory
- Recurrence-Count: 1
- First-Seen: 2026-12-21
- Last-Seen: 2026-12-21

---

## [HEAL-20261222-001] replay-proof-from-partial-history

**Logged**: 2026-12-22T08:21:27Z
**Status**: verified
**Trigger**: tool-failure
**Area**: tests
**Priority**: low

### Failure and Diagnosis
The offline PR publisher replay exited 1. Its local Git server ignored the blob filter and could not serve missing objects from a partial clone. The replay also expected a missing-rationale filter even though both commits supplied reasons.

### Fix and Verification
Set `uploadpack.allowFilter=true` on the disposable bare server copy and compare the timeline with the actual public trailers. Replaying the template with PMX PR 37 evidence exited 0. Initial publication and rerun each made two artifact PUTs and zero comment calls. A stale head made no writes.

### Metadata
- Pattern-Key: tests.partial_clone_proof_replay
- Recurrence-Count: 1
- First-Seen: 2026-12-22
- Last-Seen: 2026-12-22
