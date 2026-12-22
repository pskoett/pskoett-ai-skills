# GitHub Actions

The [PMX Canvas demo](https://github.com/pskoett/pmx-canvas/pull/37) separates capture from publication. These templates publish **PR proof** and **Decision timeline** as PR artifacts. Recordings play inside proof and stay in the run download. No media branch, PAT or PR description edit is needed.

For example, when adapting an existing workflow that posts a test summary or attaches videos in a bot comment, skip those steps once the artifacts contain that evidence. End a successful publication after the two artifact updates. If publication is unavailable, keep the run downloads and tell the requester in chat. Do not fall back to a PR comment.

To prepare a change in the target repository, review existing workflows first. For a new setup, set `SKILL` as in the skill instructions and copy the runtime and templates without overwriting existing files:

```sh
mkdir -p .github/pr-proof .github/workflows
cp -n "$SKILL"/scripts/* .github/pr-proof/
cp -n "$SKILL"/assets/pr-proof.yml .github/workflows/
```

The recording template passes `PR_PROOF_HEAD` to collectors. It includes `.github/pr-proof/acceptance/NUMBER.json` for that PR only when present. For an existing CI job, copy the same reviewed public mapping to `pr-proof/acceptance.json` from the project's own acceptance source instead. Never mine chat or a PR description for it. Without a mapping the reports still show tests and decisions, with acceptance unproven. Copy `assets/pr-proof-publish.yml` separately only after approval.

1. Adapt `pr-proof.yml` to the project's actual setup and verification command. The npm example assumes a lockfile, Playwright Test, Chromium and screenshot/video capture enabled. Replace the two recording steps for other runners. Produce fresh inputs under `$RUNNER_TEMP/pr-proof` for `HEAD_SHA` only. Run any reviewed, model-free Projections extraction in this read-only job, never in the publisher. Keep test and rule failures red. Upload evidence even when checks fail.
2. Review the downloadable `pr-proof` originals and `pr-proof-html` reports first. The templates retain them for 14 days. Treat PR-generated files as untrusted. Use isolated hosted runners and disposable test accounts. Never pass secrets to PR code. Repositories without the PR Artifacts API can omit `pr-proof-publish.yml` and use the downloads alone.
3. Get approval before enabling publication. The `workflow_run` publisher must be on the default branch. It checks GitHub's PR association and open head, loads only the triggering run's `pr-proof` data outside the checkout, and fetches history into a bare repository. It regenerates both pages using default-branch code. Never run downloaded scripts or publish downloaded HTML. The only write permission is `pull-requests: write` for the two named artifacts, updated in place with `commit_oid`.
4. Verify in a test PR: open both artifacts, compare the SHA to the run, play a clip, filter missing reasons and push a new head to check replacement. On both runs, confirm that the publisher neither created nor edited a PR comment. A run without a linked PR (including some forks), a closed PR or an outdated SHA must not publish. A passing report from PR-controlled data is not a trusted check.
