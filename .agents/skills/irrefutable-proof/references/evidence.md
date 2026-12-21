# Evidence inputs

Keep one flat, fresh media directory per run. Use the original test statuses and files. The renderer accepts the [PMX Canvas format](https://github.com/pskoett/pmx-canvas/blob/e957e7cc/scripts/pr-proof.ts) without repository-specific paths or projection IDs. Combine `pr-proof` and `pr-proof-structure` only from the same run. Set `PR_PROOF_RUN_ID` to its numeric GitHub Actions ID to link to the originals.

## From intent to evidence

Before verification, map each public success criterion to the checks it needs. Use stable IDs for individual scenarios, including browser or device variants. Keep this mapping outside the media directory until collectors finish, then copy it in as `acceptance.json`. Add a `gap` for any unresolved limitation, including partial captures or missing controls. Never drop an outcome because it could not run.

```json
{"criteria":[
  {"outcome":"Reload restores the draft without publishing it","checks":["screen:restore-draft","e2e:keep-published"]},
  {"outcome":"Dragging changes the order","checks":["video:drag-card"]},
  {"outcome":"No dependency cycles","checks":["rule:no-cycle"]},
  {"outcome":"Works on a physical phone","checks":["e2e:phone"],"gap":"Only an emulator was available."}
]}
```

Set `PR_PROOF_HEAD` to the full SHA of the clean revision actually exercised **when collecting**. Both collectors store it as `head`. Other runners must supply the same field. Never stamp an unverified build or fill in a missing SHA at render time. Mismatches exclude the results. Legacy inputs without a SHA remain visible for reference only.

- `e2e:ID` requires a passing attempt explicitly identified by `e2e` in `manifest.json`. Reserve this field for real end-to-end checks. Never label mocks, unit tests or dry runs.
- `screen:ID` and `video:ID` require that assertion plus all declared screenshots (at least one) or a recording, respectively. Use both keys if both are required. Inspect the originals. The renderer checks file presence and type by extension, not contents or playback.
- `rule:ID` matches `rule` in `structure.json`. Use the actual rule verdict. A diagram alone cannot prove a rule passed.

For a bug fix, retain the failing baseline and its SHA separately. Put the sanitized before/after observation with the head regression check and require a nearby control. For an API or CLI, include the observed response, exit or persisted state. For mixed PRs, combine applicable checks in one mapping.

**Verified** means all required checks have one matching pass each and no open gap. A recorded failure, timeout or interruption takes precedence, even after a successful retry. Missing, ambiguous, skipped or unknown results stay **Unproven**. The labels report supplied evidence, never independent attestation or the gate verdict. Use up to 50 criteria, 20 checks each, with IDs of 1 to 80 ASCII letters, digits, dots, underscores or hyphens.

## Playwright or another test runner

For Playwright Test, enable `screenshot: 'on'` and `video: 'on'` in the selected project's `use` settings when appropriate. Capture named intermediate screenshots with `testInfo.attach`. Keep the project's assertions, runner, setup and exit status. Add a JSON reporter alongside existing reporters. From the same working directory, run:

```sh
node "$SKILL/scripts/collect-playwright.mjs" report.json test-results ./media
```

Use a single Playwright test annotation such as `{ type: 'proof', description: 'restore-draft' }` to set `e2e` on every attempt of a test expected to pass. Use a distinct ID per project or scenario. Untagged tests and expected failures still appear in the report but cannot satisfy criteria.

The collector creates a new directory, records each attempt separately and copies PNG/JPEG attachments and one WebM per attempt from the results directory or inline bodies. It ignores traces, text and logs. With ffmpeg it also makes a looping WebP preview of up to 60 seconds. For multiple recordings, use separate rows and keep the full results. Only run collectors on reviewed inputs or in the isolated read-only job.

Other runners can write `media/manifest.json` directly. Example shape, not evidence:

```json
{"head":"<tested SHA>","tests":[{"title":"Restore draft","e2e":"restore-draft","status":"failed","observed":"GET /draft returned 404 after reload","project":"desktop","file":"draft.spec.ts","screenshots":[{"file":"draft.png","caption":"After reload"}],"video":"draft.webm","gif":"draft.gif"}]}
```

Only literal `passed` counts as passed. `failed`, `timedOut`, `interrupted`, `skipped` and unknown statuses stay distinct. Counts describe recorded attempts, not suite completeness. Never substitute a preview or a successful retry for a failed check.

## Optional Projections

Keep existing diagrams and rules in `media/structure.json` alongside the originals. Example:

```json
{"head":"<tested SHA>","projections":[{"id":"flow","title":"Request flow","changes":2,"image":"flow.gif","video":"flow.webm"}],"rules":[{"rule":"no-cycle","description":"No dependency cycles","passed":false,"detail":"a imports b"}]}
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
