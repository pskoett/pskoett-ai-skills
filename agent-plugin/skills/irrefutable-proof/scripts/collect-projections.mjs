// Convert existing Projections outputs only in the read-only recording job.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [source, media, ...extra] = process.argv.slice(2);
if (source === '--help' || !media || extra.length) {
  console.error('Usage: node collect-projections.mjs COMPARISONS_DIR MEDIA_DIR');
  process.exit(source === '--help' ? 0 : 2);
}
const read = file => JSON.parse(readFileSync(join(source, file), 'utf8'));
mkdirSync(media, { recursive: true });
const projections = [];
for (const file of readdirSync(source).sort()) {
  if (!file.endsWith('.json') || file === 'rules.json') continue;
  const { before, after, comparison } = read(file);
  if (!Array.isArray(comparison?.changes) || [before, after].some(side => side?.provenance?.execution?.fidelity !== 'exact')) {
    throw new Error(`Expected an exact Projections comparison in ${file}`);
  }
  const { id, title } = after.projection;
  const item = { id, title, changes: comparison.changes.length };
  const stem = `structure-${projections.push(item)}`;
  const dir = file.slice(0, -5);
  if (!item.changes || !existsSync(join(source, dir, 'frames.json'))) continue;
  const { frames } = read(join(dir, 'frames.json'));
  // Keep forward/reverse playback and the holds at both ends, including the last duration.
  const lines = frames.map(({ file, durationMs }) => {
    if (!/^\d+\.png$/.test(file) || !Number.isFinite(durationMs) || durationMs <= 0) throw new Error('Invalid frame');
    return `file ${file}\nduration ${durationMs / 1000}`;
  });
  lines.push(`file ${frames.at(-1).file}`);
  const cwd = join(source, dir);
  writeFileSync(join(cwd, 'playback.txt'), lines.join('\n') + '\n');
  item.video = `${stem}.webm`;
  item.image = `${stem}.webp`;
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-n', '-f', 'concat', '-safe', '1', '-i', 'playback.txt',
    '-fps_mode', 'vfr', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', resolve(media, item.video),
    '-fps_mode', 'vfr', '-c:v', 'libwebp_anim', '-loop', '0', resolve(media, item.image)], { cwd });
}
const verdict = existsSync(join(source, 'rules.json')) ? read('rules.json') : undefined;
const rules = verdict ? verdict.projections.flatMap(p => p.results.map(r => ({
  projection: p.projection, rule: r.rule, description: r.description, passed: r.enforcement === 'pass',
  detail: r.violations?.[0]?.message,
}))) : [];
if (verdict && verdict.enforcement !== 'pass' && rules.every(r => r.passed)) throw new Error('Incomplete rule verdict');
writeFileSync(join(media, 'structure.json'), JSON.stringify({ head: process.env.PR_PROOF_HEAD, projections, rules }, null, 2));
if (rules.some(r => !r.passed)) process.exitCode = 1;
