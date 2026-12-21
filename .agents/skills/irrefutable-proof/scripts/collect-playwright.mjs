// Run only in the recording job. A Playwright report contains local paths.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

const [report, resultsDir, media, ...extra] = process.argv.slice(2);
if (report === '--help' || !media || extra.length) {
  console.error('Usage: node collect-playwright.mjs REPORT_JSON RESULTS_DIR NEW_MEDIA_DIR');
  process.exit(report === '--help' ? 0 : 2);
}
const root = realpathSync(resultsDir) + sep;
const tests = [];
mkdirSync(media); // Never mix runs or delete a previous capture.

function capture(attachment, file) {
  const target = join(media, file);
  if (attachment.body) writeFileSync(target, Buffer.from(attachment.body, 'base64'));
  else {
    if (!attachment.path || !existsSync(attachment.path)) return;
    const source = realpathSync(attachment.path);
    if (!source.startsWith(root)) throw new Error(`Attachment outside results directory: ${file}`);
    copyFileSync(source, target);
  }
}

function walk(suite) {
  for (const child of suite.suites ?? []) walk(child);
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests) {
      const labels = test.annotations?.filter(a => a.type === 'proof');
      const e2e = test.expectedStatus === 'passed' && labels?.length === 1 ? labels[0].description : undefined;
      for (const [index, result] of test.results.entries()) {
        const attempt = test.results.length > 1 ? ` (attempt ${index + 1})` : '';
        const row = { title: spec.title + attempt, file: spec.file, project: test.projectName, e2e, status: result.status, screenshots: [] };
        const id = tests.push(row);
        for (const a of result.attachments ?? []) {
          if (['image/png', 'image/jpeg'].includes(a.contentType)) {
            const file = `${id}-${row.screenshots.length + 1}.${a.contentType.split('/')[1]}`;
            capture(a, file);
            row.screenshots.push({ file, caption: a.name });
          } else if (a.contentType === 'video/webm') {
            if (row.video) throw new Error('Multiple videos per attempt. Keep the original Playwright results.');
            row.video = `${id}-recording.webm`;
            capture(a, row.video);
            const preview = join(media, `${id}-recording.webp`);
            const encoded = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', join(media, row.video),
              '-t', '60', '-vf', 'fps=5,scale=640:-2', '-c:v', 'libwebp_anim', '-loop', '0', preview]);
            if (encoded.status !== 0) rmSync(preview, { force: true });
          }
        }
      }
    }
  }
}
walk(JSON.parse(readFileSync(report, 'utf8')));
writeFileSync(join(media, 'manifest.json'), JSON.stringify({ head: process.env.PR_PROOF_HEAD, tests }, null, 2));
