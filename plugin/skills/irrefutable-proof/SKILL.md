---
name: irrefutable-proof
description: Links agreed outcomes to PR evidence and builds a searchable timeline from public Git trailers. Use after final verification of behavior, architecture or high-impact configuration changes in a PR, for standalone review reports, or to set up repository proof collection. Use verify-gate to run checks.
user-invocable: true
argument-hint: '[setup | PR number or URL]'
---

# Irrefutable proof

Package the final `verify-gate` evidence locally, even for blocked or partial runs. For standalone requests reuse existing evidence. A successful render says only that the reports were written. Never invoke the gate recursively or publish by default.

In Copilot chat or another host, ask: "Use irrefutable-proof to package the evidence for this PR locally. Show me which decisions lack a reason."

## Set up a repository

For `/irrefutable-proof setup` or "How would PR proof fit this repo?", inspect and propose before editing:

1. Read project verification instructions, tracked CI jobs, package scripts and runner configs. Use `git ls-files` to locate them, excluding fixtures and vendor copies. Trace the actual command, checkout revision, report paths, screenshots, recordings, rule results, Projections and retention. Distinguish configured sources from files a run produced.
2. Return the existing job and paths, missing evidence, and the smallest change to collect it. Prefer a local render or extending the current read-only job after checks, including on failure. With no UI, use the API or CLI runner directly. With no CI, propose local reports first. Avoid a second test run.
3. If asked to implement setup, adapt [Evidence inputs](references/evidence.md) and, for GitHub, [GitHub Actions](references/github.md). Demonstrate one real criterion and one missing check locally. Keep publication a separate approval.

## Build the reports

1. Match the repository, PR number, base and full head SHA to the run. Verify which build the tests exercised. Never relabel another revision's evidence, a merge build or a cached result as proof of this head. When the run is missing, use an empty media directory and report the gap.
2. Read [Evidence inputs](references/evidence.md). Carry the public outcome mapping and unresolved gaps into `media/acceptance.json` alongside the run's manifests and original media. Without agreed criteria leave the mapping absent. Never export a whole frame, session, workspace, trace or chat log.
3. Run the bundled script from the target Git repository with Node.js 22+ and Git. Set `SKILL` to the absolute directory containing this file. Replace the example repository, PR, paths and base with the actual values. Use `HEAD` only after matching it to the PR head.

```sh
node "$SKILL/scripts/pr-proof.mjs" ./media ./review owner/repo 42 "$(git rev-parse HEAD)" origin/main
```

4. Open `review/proof.html`. Compare every outcome to the agreed criteria, follow evidence links and check attempts, media and gaps against the run. Open `review/decisions.html` and search for a known commit, reason or changed file. Use **Missing rationale** to find gaps. If scripts are blocked, expand rows and use Find in page. Check for private data before sharing. Return both files with the run link, originals and any coverage limits. For opt-in publishing, read [GitHub Actions](references/github.md).

## Record only public decisions

The renderer makes no model calls. It reads the public criteria, evidence manifests, their media, and Git metadata for non-merge commits unique to `base..head`. It never searches sessions, private chat, Git notes refs or PR discussions. Use only these optional trailers in the final block after a blank line, as in [PMX Canvas](https://github.com/pskoett/pmx-canvas/blob/e957e7cc/docs/pr-decisions.md):

```text
Keep the full recording alongside the preview

Decision-By: agent
Decision-Why: Reviewers need to pause and seek through individual steps.
```

Use `author` for an author request, `agent` for an agent choice, `approved` for explicit author approval and `correction` for an author correction. These labels are self-reported. Leave unknown or private information out. Never infer motives from a diff, identity or subject, fill gaps from chat, or rewrite history to add notes. Missing or unrecognized attribution shows **Unattributed**. An absent reason shows **No rationale recorded**.

The timeline shows the first 200 non-merge commits in topological order, ten paths per commit and up to 700 characters per reason. Follow a commit link for the full change. Shallow, inaccessible or oversized history (over 8 MB of formatted log) produces a visible gap without losing the proof report.
