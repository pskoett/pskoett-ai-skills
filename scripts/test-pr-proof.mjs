// Run with node --test scripts/test-pr-proof.mjs. No network or browser required.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'pr-proof-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'user.name=Fixture',
    '-c', 'user.email=fixture@example.org', ...args], { cwd, encoding: 'utf8' }).trim();
  const run = (name, ...args) => execFileSync(process.execPath,
    [fileURLToPath(new URL(`../skills/irrefutable-proof/scripts/${name}.mjs`, import.meta.url)), ...args],
    { cwd, stdio: 'pipe', env: { ...process.env, PR_PROOF_HEAD: git('rev-parse', 'HEAD') } });
  const write = (file, data) => writeFileSync(join(cwd, file), typeof data === 'string' ? data : JSON.stringify(data));
  git('init', '-q');
  git('commit', '--allow-empty', '-qm', 'Outside range');
  const base = git('rev-parse', 'HEAD');
  function render(from = base) {
    run('pr-proof', 'media', 'review', 'example/tool', '23', git('rev-parse', 'HEAD'), from);
    return ['proof', 'decisions'].map(name => readFileSync(join(cwd, 'review', `${name}.html`), 'utf8'));
  }
  return { cwd, git, run, write, render };
}

test('only public trailers in the selected non-merge history supply attribution and reasons', t => {
  const { git, write, render } = fixture(t);
  write('case.ts', '');
  git('add', 'case.ts');
  git('commit', '-qm', 'Show <results>\n\nBody only\n\nDecision-By: agent\nDecision-Why: A & B\nOther: omitted');
  git('commit', '--allow-empty', '-qm', 'Plain commit\n\nDecision-Why: not a trailer\n\nUnrelated paragraph');
  git('commit', '--allow-empty', '-qm', 'Unrecognized\n\nDecision-By: automatic');
  git('notes', 'add', '-m', 'Decision-Why: private note');
  write('history.txt', 'Decision-By: approved');
  const [, html] = render();
  assert.match(html, /3 commits · 1 with rationale/);
  assert.match(html, /Agent choice.*Show &lt;results&gt;.*A &amp; B.*case.ts.*Unattributed.*Plain commit.*No rationale recorded/s);
  assert.match(html, /Missing rationale<small>2/);
  assert.match(html, /example\/tool\/commit\/[a-f0-9]{40}/);
  assert.doesNotMatch(html, /Outside range|Body only|omitted|not a trailer|private note|fixture@|automatic|Author approved/);
  assert.equal(render()[1], html);
});

test('missing evidence, malformed data, empty range and missing history never imply success', t => {
  const { cwd, write, render } = fixture(t);
  const [proof, decisions] = render();
  assert.match(proof, /No test results available/);
  assert.match(proof, /Unproven. No valid acceptance criteria/);
  assert.match(decisions, /No non-merge commits/);
  assert.doesNotMatch(proof + decisions, /0\/0 passed/);
  mkdirSync(join(cwd, 'media'));
  write('media/manifest.json', '{');
  write('media/structure.json', { rules: [{ passed: 'true' }] });
  const [empty, unavailable] = render('nonexistent');
  assert.match(empty, /No structural verdict/);
  assert.match(unavailable, /History unavailable/);
  assert.doesNotMatch(unavailable, /No non-merge commits/);
});

test('real CLI keeps failed attempts, embedded images and original recordings but ignores text attachments', t => {
  const { write, run, render, cwd } = fixture(t);
  mkdirSync(join(cwd, 'results'));
  write('results/shot.png', 'image');
  write('results/recording.webm', 'recording');
  write('report.json', { suites: [{ specs: [{ title: 'Change theme', tests: [{ expectedStatus: 'passed', annotations: [{ type: 'proof', description: 'theme' }], results: [
    { status: 'failed', attachments: [{ contentType: 'image/png', path: 'results/shot.png' },
      { contentType: 'video/webm', path: 'results/recording.webm' }, { contentType: 'text/plain', name: 'private log' }] },
    { status: 'passed', attachments: [{ contentType: 'image/png', body: 'YWZ0ZXI=' }] },
  ] }, { expectedStatus: 'failed', annotations: [{ type: 'proof', description: 'unexpected' }], results: [{ status: 'passed' }] }] }] }] });
  run('collect-playwright', 'report.json', 'results', 'media');
  write('media/acceptance.json', { criteria: [
    { outcome: 'Dark mode', checks: ['video:theme'] },
    { outcome: 'Expected failure', checks: ['e2e:unexpected'] },
  ] });
  const [proof, decisions] = render();
  assert.match(proof, /Failed<\/b><div>Dark mode\s*<p><a href="#test-0">video:theme/);
  assert.match(proof, /Unproven<\/b><div>Expected failure/);
  assert.match(proof, /2\/3 passed/);
  assert.match(proof, /data:video\/webm;base64,cmVjb3JkaW5n/);
  assert.match(proof, /data:image\/png;base64,aW1hZ2U=.*data:image\/png;base64,YWZ0ZXI=/s);
  assert.match(decisions, /failed: Change theme \(attempt 1\)/);
  assert.doesNotMatch(proof, /private log/);
});

test('Projections preserves failing rules without frames and rejects approximate comparisons', t => {
  const { cwd, write, run, render } = fixture(t);
  mkdirSync(join(cwd, 'comparisons'));
  const side = { projection: { id: 'map', title: 'Module map' }, provenance: { execution: { fidelity: 'exact' } } };
  const comparison = { changes: [{}] };
  write('comparisons/map.json', { before: side, after: side, comparison });
  write('comparisons/rules.json', { enforcement: 'fail', projections: [{ projection: 'map', results: [
    { rule: 'no-cycle', description: 'No cycles', enforcement: 'fail', violations: [{ message: 'A imports B' }] },
  ] }] });
  assert.throws(() => run('collect-projections', 'comparisons', 'media'), { status: 1 });
  write('media/acceptance.json', { criteria: [{ outcome: 'Reject cycles', checks: ['rule:no-cycle'] }] });
  const [proof] = render();
  assert.match(proof, /Failed<\/b><div>Reject cycles\s*<p><a href="#rule-0">rule:no-cycle/);
  assert.match(proof, /Module map.*No diagram captured.*Failed.*No cycles A imports B/s);
  write('comparisons/map.json', { before: side, after: { provenance: { execution: { fidelity: 'approximate' } } }, comparison });
  assert.throws(() => run('collect-projections', 'comparisons', 'other'), /Expected an exact Projections comparison/);
});

test('untrusted media stays local, bounded and escaped with a fallback for large recordings', t => {
  const { cwd, write, render } = fixture(t);
  mkdirSync(join(cwd, 'media'));
  write('secret.png', 'secret');
  symlinkSync('../secret.png', join(cwd, 'media/link.png'));
  write('media/clip.webm', '');
  truncateSync(join(cwd, 'media/clip.webm'), 6_000_000);
  write('media/clip.gif', 'preview');
  write('media/map.webm', 'animated');
  write('media/map.webp', 'small');
  write('media/only.gif', 'standalone');
  const screenshots = ['link.png', '../secret.png', 'missing.png', 'https://example.org/shot.png'].map(file => ({ file, caption: '"><script>bad()' }));
  write('media/manifest.json', { tests: [{ title: 'Control', status: 'skipped' },
    { title: '<failure>', status: 'failed', screenshots, video: 'clip.webm', gif: 'clip.gif' }] });
  write('media/structure.json', { projections: [{ title: 'Map', changes: 2, image: 'map.gif' },
    { title: 'GIF only', changes: 1, image: 'only.gif' }],
    rules: [{ passed: false, detail: '<error>' }] });
  const [proof, decisions] = render();
  assert.match(proof, /skipped.*<details id="test-1" name="case" open>.*&lt;failure&gt;/s);
  assert.match(proof, /data:video\/webm;base64,YW5pbWF0ZWQ=/);
  assert.match(proof, /data:image\/webp;base64,c21hbGw=/);
  assert.match(proof, /data:image\/gif;base64,cHJldmlldw==/);
  assert.match(proof, /data:image\/gif;base64,c3RhbmRhbG9uZQ==/);
  assert.match(proof, /&lt;error&gt;/);
  assert.equal(proof.match(/Media missing/g).length, 5);
  assert.doesNotMatch(proof + decisions, /c2VjcmV0|data:image\/png|<script>bad|<failure>|src="https:/);
});

test('outcomes require all named checks and the requested media on the tested revision', t => {
  const { cwd, write, git, render } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  mkdirSync(join(cwd, 'media'));
  write('media/saved.png', 'screenshot');
  write('media/save.webm', 'video');
  write('media/manifest.json', { head, tests: [
    { title: 'Save', e2e: 'save', status: 'passed', screenshots: [{ file: 'saved.png' }], video: 'save.webm' },
    { title: 'Read', e2e: 'read', status: 'passed', observed: 'GET <draft> 200' },
    { title: 'mock', status: 'passed' },
    { title: 'Device', e2e: 'device', status: 'skipped' },
    { title: 'First', e2e: 'duplicate', status: 'passed' },
    { title: 'Second', e2e: 'duplicate', status: 'passed' },
  ] });
  write('media/structure.json', { head, rules: [{ rule: 'boundary', passed: true }, { rule: 'cycle', passed: false }] });
  write('media/acceptance.json', { criteria: [
    { outcome: 'Save & reload', checks: ['screen:save', 'video:save', 'e2e:read', 'rule:boundary'] },
    { outcome: 'Cycles', checks: ['rule:cycle', 'e2e:absent'] },
    { outcome: 'Real API', checks: ['e2e:read', 'e2e:mock'], status: 'Verified' },
    { outcome: 'Device', checks: ['e2e:device'] },
    { outcome: 'Replay', checks: ['video:read'] },
    { outcome: 'State', checks: ['screen:read'] },
    { outcome: 'Control', checks: ['e2e:save'], gap: '<script>missing</script>' },
    { outcome: 'Ambiguous', checks: ['e2e:duplicate'] },
    { outcome: 'Malformed', checks: ['e2e:read', '<script>bad'] },
  ] });
  const [proof] = render();
  assert.equal(proof.match(/Verified/g).length, 1);
  assert.equal(proof.match(/Unproven/g).length, 7);
  assert.match(proof, /Verified<\/b><div>Save &amp; reload.*href="#test-1">e2e:read.*href="#rule-0">rule:boundary/s);
  assert.match(proof, /Failed<\/b><div>Cycles.*href="#rule-1">rule:cycle/s);
  assert.match(proof, /GET &lt;draft&gt; 200/);
  assert.match(proof, /e2e:mock \(missing\).*\(skipped\).*no recording.*missing screenshot.*&lt;script&gt;missing.*multiple results/s);
  assert.doesNotMatch(proof, /<script>bad|<script>missing/);
  git('commit', '--allow-empty', '-qm', 'Review edits');
  const stale = render().join('');
  assert.match(stale, /Results excluded/);
  assert.doesNotMatch(stale, /Verified|GET &lt;draft|data:video|\d+\/\d+ passed/);
  write('media/manifest.json', { tests: [{ title: 'Legacy', status: 'passed', e2e: 'save' }] });
  write('media/acceptance.json', { criteria: [{ outcome: 'Save', checks: ['e2e:save'] }] });
  assert.match(render()[0], /reference only.*Unproven.*no revision.*Legacy/s);
});

test('malformed check arguments cannot turn a read-only check into a render', t => {
  const { cwd, git, run } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  assert.throws(() => run('pr-proof', '--check', 'review', 'example/tool', '23', head, head), { status: 2 });
  assert.throws(() => run('pr-proof', 'media', '--check', 'example/tool', '23', head, head), { status: 2 });
  assert.throws(() => readFileSync(join(cwd, 'review/proof.html')), { code: 'ENOENT' });
});

test('a retry cannot change the revision, PR identity or required surface', t => {
  const { cwd, write, git, run } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  const pr = ['interaction', 'example/tool', '23', head];
  write('acceptance.json', { criteria: [{ outcome: 'Toggle', checks: ['video:toggle'] }] });
  const record = (...args) => run('record-check', '.', ...args, '--', 'git', 'diff', '--check');
  record(...pr);
  const receipt = () => readFileSync(join(cwd, 'verification.json'), 'utf8');
  const original = receipt();
  for (const args of [['interaction', 'local'], ['code', ...pr.slice(1)], [...pr.slice(0, 3), 'main'],
    ['interaction', 'example/tool', '24', head], ['interaction', 'example/other', '23', head]]) {
    assert.throws(() => record(...args), /fresh run directory/);
    assert.equal(receipt(), original);
  }
  assert.throws(() => run('record-check', '.', ...pr, '--', './nonexistent-command'), /ENOENT/);
  assert.throws(() => run('pr-proof', '--check', '.'), /did not finish/);
  assert.throws(() => record('interaction', 'local'), /fresh run directory/);
  record(...pr);
  git('commit', '--allow-empty', '-qm', 'Review change');
  assert.throws(() => record(...pr), /fresh run directory/);
  assert.equal(receipt(), original);
});

test('completion binds a real check, planned outcomes and both reports to the tested head', t => {
  const { cwd, write, git, render, run } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  const plan = { criteria: [{ outcome: 'List orders', checks: ['e2e:list'] }] };
  const check = () => run('pr-proof', '--check', '.');
  const record = () => run('record-check', '.', 'code', 'example/tool', '23', head, '--', 'git', 'diff', '--check');
  const blocked = pattern => assert.throws(check, e => e.status === 1 && pattern.test(e.stderr));
  blocked(/verification.json/);
  write('verification.json', { unrelated: true });
  assert.throws(record, /acceptance.json/);
  write('acceptance.json', plan);
  assert.throws(record, /fresh run directory/);
  assert.equal(readFileSync(join(cwd, 'verification.json'), 'utf8'), '{"unrelated":true}');
  rmSync(join(cwd, 'verification.json'));
  record();
  mkdirSync(join(cwd, 'media'));
  write('media/acceptance.json', plan);
  render();
  blocked(/List orders/);
  const tests = [{ title: 'List', e2e: 'list', status: 'passed', observed: '2 orders' }];
  write('media/manifest.json', { head, tests });
  blocked(/proof.html/);
  render();
  assert.match(check().toString(), /COMPLETE/);
  rmSync(join(cwd, 'acceptance.json'));
  blocked(/plan/);
  write('acceptance.json', { criteria: [...plan.criteria, { outcome: 'Windows', checks: ['e2e:windows'] }] });
  blocked(/plan/);
  write('acceptance.json', plan);
  write('review/decisions.html', 'stale');
  blocked(/decisions.html/);
  write('media/acceptance.json', { criteria: [{ outcome: 'Easier', checks: ['e2e:list'] }] });
  render();
  blocked(/plan/);
  write('media/acceptance.json', { criteria: [{ ...plan.criteria[0], gap: 'Windows unavailable' }] });
  render();
  blocked(/^Not verified: List orders\s*$/);
  write('media/acceptance.json', { criteria: [{ outcome: 'Easier', checks: ['e2e:list'], gap: 'Windows unavailable' }] });
  render();
  blocked(/plan/);
  write('media/acceptance.json', plan);
  write('media/manifest.json', { head, tests: [...tests, { title: 'Other', status: 'failed' }] });
  render();
  blocked(/failed/);
  write('media/manifest.json', { head, tests });
  write('media/structure.json', { head, rules: [{ rule: 'broken', passed: 'false' }] });
  render();
  blocked(/structure.json/);
  git('commit', '--allow-empty', '-qm', 'Review changes');
  blocked(/revision/);
});

test('local work needs no reports, but a failed verification cannot reuse a pass', t => {
  const { cwd, write, git, run } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  mkdirSync(join(cwd, 'media'));
  const plan = { criteria: [{ outcome: 'Read', checks: ['e2e:read'] }] };
  write('acceptance.json', plan);
  write('media/acceptance.json', plan);
  write('media/manifest.json', { head, tests: [{ title: 'Read', e2e: 'read', status: 'passed', observed: '200' }] });
  const record = code => run('record-check', '.', 'code', 'local', '--', process.execPath, '-e', `process.exit(${code})`);
  record(0);
  assert.match(run('pr-proof', '--check', '.').toString(), /COMPLETE/);
  assert.throws(() => record(7), e => e.status === 7);
  assert.throws(() => run('pr-proof', '--check', '.'), /verification failed/);
});

test('interaction requires a planned recording, not just a screenshot or a preview', t => {
  const { cwd, write, git, run } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  mkdirSync(join(cwd, 'media'));
  const checks = ['screen:toggle'];
  const plan = { criteria: [{ outcome: 'Toggle', checks }] };
  const record = () => run('record-check', '.', 'interaction', 'local', '--', 'git', 'diff', '--check');
  const check = () => run('pr-proof', '--check', '.');
  write('acceptance.json', plan);
  write('media/acceptance.json', plan);
  write('media/manifest.json', { head, tests: [{ title: 'Toggle', e2e: 'toggle', status: 'passed',
    screenshots: [{ file: 'open.png' }], video: 'click.webm' }] });
  write('media/open.png', 'image');
  write('media/click.webp', 'preview');
  record();
  assert.throws(check, /video:/);
  checks.push('video:toggle');
  write('acceptance.json', plan);
  write('media/acceptance.json', plan);
  record();
  assert.throws(check, /Toggle/);
  write('media/click.webm', 'recording');
  assert.match(check().toString(), /COMPLETE/);
});
