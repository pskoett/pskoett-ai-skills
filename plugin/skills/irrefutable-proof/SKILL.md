---
name: irrefutable-proof
description: Packages verification evidence and explicit Git decision trailers into PR proof and a searchable decision timeline. Use for pull request review artifacts, offline reports or GitHub Actions publication. Use verify-gate to run checks and decide what passed.
user-invocable: true
argument-hint: '[PR number or URL]'
---

# Irrefutable proof

Start with `verify-gate` for verification. Use this skill to hand reviewers the results of an existing run, including failures and gaps. A successful render says only that the reports were written.

In Copilot chat or another host, ask: "Use irrefutable-proof to package the evidence for this PR locally. Show me which decisions lack a reason."

## Build the reports

1. Match the repository, PR number, base and full head SHA to the run. Verify which build the tests exercised. Never relabel another revision's evidence, a merge build or a cached result as proof of this head. When the run is missing, use an empty media directory and report the gap.
2. Read [Evidence inputs](references/evidence.md) to collect Playwright results or use the same manifest from another runner. Keep original screenshots, recordings and animated Projections together. Check for private data before sharing. Never export a whole session, workspace, trace or chat log.
3. Run the bundled script from the target Git repository with Node.js 22+ and Git. Set `SKILL` to the absolute directory containing this file. Replace the example repository, PR, paths and base with the actual values. Use `HEAD` only after matching it to the PR head.

```sh
node "$SKILL/scripts/pr-proof.mjs" ./media ./review owner/repo 42 "$(git rev-parse HEAD)" origin/main
```

4. Open `review/proof.html`. Check the reported counts, first failure, screenshot zoom, playback and any missing media against the original run. Open `review/decisions.html` and search for a known commit, reason or changed file. Use **Missing rationale** to find gaps. If scripts are blocked, expand rows and use Find in page. Return both files with the run link, originals and any coverage limits. For opt-in publishing, read [GitHub Actions](references/github.md).

## Record only public decisions

The renderer makes no model calls. It reads the two evidence manifests, their media, and Git metadata for non-merge commits unique to `base..head`. It never searches sessions, private chat, Git notes refs or PR discussions. Use only these optional trailers in the final block after a blank line, as in [PMX Canvas](https://github.com/pskoett/pmx-canvas/blob/e957e7cc/docs/pr-decisions.md):

```text
Keep the full recording alongside the preview

Decision-By: agent
Decision-Why: Reviewers need to pause and seek through individual steps.
```

Use `author` for an author request, `agent` for an agent choice, `approved` for explicit author approval and `correction` for an author correction. These labels are self-reported. Leave unknown or private information out. Never infer motives from a diff, identity or subject, fill gaps from chat, or rewrite history to add notes. Missing or unrecognized attribution shows **Unattributed**. An absent reason shows **No rationale recorded**.

The timeline shows the first 200 non-merge commits in topological order, ten paths per commit and up to 700 characters per reason. Follow a commit link for the full change. Shallow, inaccessible or oversized history (over 8 MB of formatted log) produces a visible gap without losing the proof report.
