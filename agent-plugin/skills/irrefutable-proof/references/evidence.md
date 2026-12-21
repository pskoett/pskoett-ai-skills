# Evidence inputs

Keep one flat, fresh media directory per run. Use the original test statuses and files. The renderer accepts the [PMX Canvas format](https://github.com/pskoett/pmx-canvas/blob/e957e7cc/scripts/pr-proof.ts) without repository-specific paths or projection IDs. Combine `pr-proof` and `pr-proof-structure` only from the same run. Set `PR_PROOF_RUN_ID` to its numeric GitHub Actions ID to link to the originals.

## Playwright or another test runner

For Playwright Test, enable `screenshot: 'on'` and `video: 'on'` in the selected project's `use` settings when appropriate. Capture named intermediate screenshots with `testInfo.attach`. Keep the project's assertions, runner, setup and exit status. Add a JSON reporter alongside existing reporters. From the same working directory, run:

```sh
node "$SKILL/scripts/collect-playwright.mjs" report.json test-results ./media
```

The collector creates a new directory, records each attempt separately and copies PNG/JPEG attachments and one WebM per attempt from the results directory or inline bodies. It ignores traces, text and logs. With ffmpeg it also makes a looping WebP preview of up to 60 seconds. For multiple recordings, use separate rows and keep the full results. Only run collectors on reviewed inputs or in the isolated read-only job.

Other runners can write `media/manifest.json` directly. Example shape, not evidence:

```json
{"tests":[{"title":"Restore draft","status":"failed","project":"desktop","file":"draft.spec.ts","screenshots":[{"file":"draft.png","caption":"After reload"}],"video":"draft.webm","gif":"draft.gif"}]}
```

Only literal `passed` counts as passed. `failed`, `timedOut`, `interrupted`, `skipped` and unknown statuses stay distinct. Counts describe recorded attempts, not suite completeness. Never substitute a preview or a successful retry for a failed check.

## Optional Projections

Keep existing diagrams and rules in `media/structure.json` alongside the originals. Example:

```json
{"projections":[{"id":"flow","title":"Request flow","changes":2,"image":"flow.gif","video":"flow.webm"}],"rules":[{"rule":"no-cycle","description":"No dependency cycles","passed":false,"detail":"a imports b"}]}
```

For [Projections](https://github.com/githubnext/projections) v0.4.0 CLI output, use a fresh comparisons folder. Put one `NAME.json` per exact comparison there, its optional `--frames` directory in `NAME/`, and optional `enforce --strict --json` output in `rules.json`. Example for one built-in projection with Chrome, ffmpeg and the CLI available:

```sh
mkdir comparisons
projections compare "$BASE_SHA..$HEAD_SHA" -p workspace-dependencies --json \
  --width 720 --fps 8 --frames comparisons/deps > comparisons/deps.json
node "$SKILL/scripts/collect-projections.mjs" comparisons ./media
```

Choose the repository's projection IDs and comparison range. Only use reviewed, model-free extractors. Never automatically grant `--trust`. Run enforcement separately when configured and keep its exit status even if collection fails. The collector preserves frame durations in WebM and animated WebP. Without frames it reports counts only. If extraction is unavailable, omit the affected input and report the gap. Neither the renderer nor the publisher runs extractors or codecs.

## Limits

Use regular files with simple ASCII basenames (letters, numbers, dot, underscore, hyphen), lowercase PNG, JPEG, GIF, WebP, WebM or MP4 extensions and no symlinks. A same-stem WebP serves as the video fallback. A projection GIF can have a same-stem WebM. The inline media budget is 5.5 MB after base64 encoding. Retain originals separately for oversized media and unsupported players.

Each JSON input is limited to 1 MB. The renderer accepts up to 200 attempts with 40 screenshots each, 100 projections and 200 rules. Missing or invalid lists give no results for that section. If a run exceeds those limits, keep the full run available and identify any narrower selection explicitly.
