// Adapted from pskoett/pmx-canvas e957e7cc (see PMX-LICENSE.txt).
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const args = process.argv.slice(2);
const checking = args.includes('--check');
if (checking && (args[0] !== '--check' || args.length !== 2 || !args[1])) {
  console.error('Usage: node pr-proof.mjs --check RUN_DIR');
  process.exit(2);
}
const receipt = checking && load('verification.json', args[1]);
if (checking && !receipt) {
  console.error('Missing verification.json. Run record-check.mjs with the planned checks first.');
  process.exit(1);
}
const [media, output, repository, number, head, base, ...extra] = checking
  ? [join(args[1], 'media'), join(args[1], 'review'), receipt.repository, receipt.number, receipt.head, receipt.base]
  : args;
const local = checking && repository === 'local';
if (media === '--help' || !media || !output || !/^[a-f0-9]{40}$/.test(head) || extra.length ||
    (!local && (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^[1-9]\d*$/.test(number) || !base))) {
  console.error('Usage: node pr-proof.mjs MEDIA_DIR OUTPUT_DIR OWNER/REPO PR_NUMBER HEAD_SHA BASE_REF\n       node pr-proof.mjs --check RUN_DIR');
  process.exit(media === '--help' ? 0 : 2);
}

const repo = `https://github.com/${repository}`;
const run = process.env.PR_PROOF_RUN_ID;
const css = readFileSync(new URL('pr-review.css', import.meta.url), 'utf8');
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function text(value, limit = 240) {
  if (typeof value !== 'string') return '';
  const line = value.replace(/\s+/g, ' ').trim();
  return escape(line.length > limit ? line.slice(0, limit) + '…' : line);
}

// Only read bounded regular files immediately inside the downloaded artifact.
function size(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  return stat?.isFile() ? stat.size : 0;
}
function load(name, directory = media) {
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return;
  const path = join(directory, name);
  const bytes = size(path);
  if (bytes && bytes <= 1_000_000) {
    try {
      return JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      console.error(`Invalid ${name}`);
    }
  }
}
function list(value, max, valid) {
  return Array.isArray(value) && value.length <= max && value.every(valid) ? value : [];
}
const warnings = [];
function evidence(name) {
  const data = load(name);
  if (data && data.head !== head) {
    if (data.head !== undefined) {
      warnings.push(`${name} targets a different or invalid revision. Results excluded.`);
      return;
    }
    warnings.push(`${name} has no revision. Results shown for reference only.`);
  }
  return data;
}
const manifest = evidence('manifest.json');
const structure = evidence('structure.json');
const tests = list(manifest?.tests, 200, t => t && typeof t.title === 'string' && t.title.trim());
const projections = list(structure?.projections, 100, p => Number.isSafeInteger(p?.changes) && p.changes >= 0 && (text(p.title) || text(p.id)));
const rules = list(structure?.rules, 200, r => typeof r?.passed === 'boolean' && (text(r.rule) || text(r.description) || text(r.detail)));
const changed = projections.filter(p => p.changes);
const statuses = new Set(['passed', 'failed', 'timedOut', 'interrupted', 'skipped']);
const status = t => statuses.has(t.status) ? t.status : 'unknown';
const failed = t => ['failed', 'timedOut', 'interrupted'].includes(status(t));
const count = (n, name) => `${n} ${name}${n === 1 ? '' : 's'}`;

function verdict(checks, passed) {
  if (!checks.length) return 'No verdict';
  const n = checks.filter(passed).length;
  return `<span class="${n === checks.length ? 'pass' : 'fail'}">${n}/${checks.length} passed</span>`;
}

function page(title, summary, body, styles = '') {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} · ${repository} #${number}</title><style>${css}${styles}</style>
  <main class="${title === 'PR proof' ? 'proof' : 'timeline'}">
  <header>${repository} <span>/</span> <a href="${repo}/pull/${number}">PR #${number}</a>
  ${/^\d+$/.test(run) ? `<a href="${repo}/actions/runs/${run}">Run and originals</a>` : ''}
  <code title="${head}">${head.slice(0, 8)}</code></header>
  <section><div><h1>${title}</h1>${summary}</div><aside aria-label="Reported results">
    <div><b>Tests</b> ${verdict(tests, t => t.status === 'passed')}</div>
    <div><b>Structural rules</b> ${verdict(rules, r => r.passed)}</div>
  </aside></section>${warnings.map(w => `<p class="missing-note">${w}</p>`).join('')}${body}</main></html>\n`;
}

let remaining = 5_500_000;
const missing = '<p class="missing-note">Media missing, unsupported or too large. Check the original evidence.</p>';
const filename = /^[a-zA-Z0-9_-][\w.-]{0,179}\.[a-z0-9]+$/;
const screenshots = row => list(row.screenshots, 40, s => typeof s?.file === 'string');
function mediaSize(file, video) {
  if (typeof file !== 'string' || !filename.test(file)) return 0;
  const types = video ? ['webm', 'mp4'] : ['png', 'jpg', 'jpeg', 'gif', 'webp'];
  return types.includes(file.split('.').at(-1)) ? size(join(media, file)) : 0;
}
function embed(file, label, video = false) {
  const bytes = mediaSize(file, video);
  if (!bytes || 4 * Math.ceil(bytes / 3) > remaining) return '';
  const type = file.split('.').at(-1);
  const data = readFileSync(join(media, file), 'base64');
  remaining -= data.length;
  if (video) return `<video controls playsinline aria-label="${label}" src="data:video/${type};base64,${data}"></video>`;
  return `<img alt="${label}" src="data:image/${type === 'jpg' ? 'jpeg' : type};base64,${data}">`;
}

function playback(video, image, label) {
  const player = embed(video, label, true);
  const preview = typeof video === 'string' && /\.(webm|mp4)$/.test(video)
    ? embed(video.replace(/\.[^.]+$/, '.webp'), label) : '';
  const fallback = preview || embed(image, label);
  return `<div class="playback">${player}${fallback ? `${fallback}<p>Preview</p>` : ''}</div>
    ${!player && (video || !fallback) ? missing : ''}`;
}

const criteria = list(load('acceptance.json')?.criteria, 50, c => text(c?.outcome));
function acceptance() {
  function resolve(key) {
    const [kind, id] = key.split(':');
    const rule = kind === 'rule';
    const rows = rule ? rules : tests;
    const matches = rows.filter(r => (rule ? r.rule : r.e2e) === id);
    const failure = matches.find(r => rule ? !r.passed : failed(r));
    const row = failure || matches[0];
    if (!row) return { link: `${key} (missing)` };
    const target = `${rule ? 'rule' : 'test'}-${rows.indexOf(row)}`;
    const link = `<a href="#${target}">${key}</a>`;
    if ((rule ? structure : manifest).head !== head) return { link: `${link} (no revision)` };
    if (failure) return { link: `${link} (failed)`, failed: true };
    if (matches.length !== 1) return { link: `${link} (multiple results)` };
    if (!rule && status(row) !== 'passed') return { link: `${link} (${status(row)})` };
    if (kind === 'screen') {
      const shots = screenshots(row);
      if (!shots.length || shots.some(s => !mediaSize(s.file, false))) return { link: `${link} (missing screenshot)` };
    }
    if (kind === 'video' && !mediaSize(row.video, true)) return { link: `${link} (no recording)` };
    return { link, passed: true };
  }

  return criteria.map(c => {
    const checks = list(c.checks, 20, key => typeof key === 'string' && /^(e2e|screen|video|rule):[\w.-]{1,80}$/.test(key)).map(resolve);
    const gap = c.gap === undefined ? '' : text(c.gap) || 'Invalid gap description.';
    const passed = checks.length > 0 && checks.every(r => r.passed) && !gap;
    const result = passed ? '<b class="pass">Verified</b>' :
      checks.some(r => r.failed) ? '<b class="fail">Failed</b>' : '<b class="unknown">Unproven</b>';
    return { passed, outcome: text(c.outcome), html: `<div class="criterion">${result}<div>${text(c.outcome)}
      <p>${checks.map(r => r.link).join(' · ') || 'No valid checks supplied.'}</p>${gap ? `<p>${gap}</p>` : ''}</div></div>` };
  });
}
const outcomes = acceptance();

function proof() {
  const diagrams = changed.map(p => {
    const title = text(p.title) || text(p.id);
    let video = p.video;
    if (!video && typeof p.image === 'string' && filename.test(p.image) && p.image.endsWith('.gif')) {
      const companion = p.image.replace(/\.gif$/, '.webm');
      if (size(join(media, companion))) video = companion;
    }
    return `<details open><summary>${title}<span class="more">${count(p.changes, 'change')}</span></summary>
      ${video || p.image ? playback(video, p.image, title) : '<p>No diagram captured.</p>'}</details>`;
  }).join('');
  const initial = Math.max(0, tests.findIndex(failed));
  const cases = tests.map((t, i) => {
    const title = text(t.title);
    const shots = screenshots(t);
    const recording = t.video || t.gif ? playback(t.video, t.gif, title) : '';
    return `<details id="test-${i}" name="case" ${i === initial ? 'open' : ''}>
      <summary><b class="${failed(t) ? 'fail' : t.status === 'passed' ? 'pass' : 'unknown'}">${status(t)}</b>
      ${title}<span class="more">${count(shots.length, 'screenshot')}</span></summary>
      <code>${[text(t.project), text(t.file)].filter(Boolean).join(' · ')}</code>
      ${text(t.observed) ? `<p>${text(t.observed, 600)}</p>` : ''}
      ${recording || (shots.length ? '' : '<p>No media recorded.</p>')}
      <div class="shots">${shots.map(s => {
        const caption = text(s.caption) || text(s.file);
        return `<figure>${embed(s.file, caption) || missing}<figcaption>${caption}</figcaption></figure>`;
      }).join('')}</div></details>`;
  }).join('');
  return page('PR proof', [projections.length ? count(changed.length, 'changed projection') : '', count(tests.length, 'test')].filter(Boolean).join(' · '), `
    <nav aria-label="Jump to evidence"><a href="#outcomes">Outcomes</a><a href="#structure">Structure</a><a href="#tests">Tests</a></nav>
    <h2 id="outcomes">Agreed outcomes</h2>${outcomes.map(o => o.html).join('') || '<p class="missing-note">Unproven. No valid acceptance criteria supplied.</p>'}
    <h2 id="structure">Structure</h2>
    ${diagrams || `<p>${projections.length ? 'No structural changes reported.' : 'No projection data available.'}</p>`}
    ${rules.length ? `<details ${rules.some(r => !r.passed) ? 'open' : ''}><summary>Structural rules<span class="more">${count(rules.length, 'rule')}</span></summary>
      ${rules.map((r, i) => `<p id="rule-${i}">${r.passed ? '<b class="pass">Passed</b>' : '<b class="fail">Failed</b>'} ${text(r.description) || text(r.rule)} ${text(r.detail)}</p>`).join('')}
      </details>` : '<p>No structural verdict available.</p>'}
    ${projections.length ? `<p>Compared: ${projections.map(p => text(p.title) || text(p.id)).join(', ')}</p>` : ''}
    <h2 id="tests">Tests</h2>${cases || '<p>No test results available.</p>'}
    <script>
    document.querySelectorAll('.criterion a').forEach(a => a.onclick = () => {
      document.querySelector(a.hash).closest('details').open = true;
    });
    document.querySelectorAll('video').forEach(v => {
      const update = () => v.classList.toggle('ready', !v.error && v.readyState >= 2);
      v.onloadeddata = v.onerror = update;
      update();
    });
    document.querySelectorAll('img').forEach(img => {
      img.tabIndex = 0;
      img.setAttribute('role','button');
      img.setAttribute('aria-pressed','false');
      img.onclick = () => img.setAttribute('aria-pressed',String(img.classList.toggle('large')));
      img.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); img.click() } };
    });
    document.querySelectorAll('details').forEach(d => d.ontoggle = () => { if (!d.open) d.querySelector('video')?.pause() });
    </script>`);
}

function history() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8_000_000, stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
  if (git('rev-parse', '--is-shallow-repository') !== 'false') throw new Error('Shallow history');
  const from = git('rev-parse', '--verify', '--end-of-options', `${base}^{commit}`);
  // Git parses the final trailer block. Never read commit bodies, notes refs or author identities.
  const format = '%x00%H%x00%cI%x00%s%x00%(trailers:key=Decision-By,valueonly,unfold)%x00%(trailers:key=Decision-Why,valueonly,unfold)%x00';
  const fields = git('log', '--no-notes', '--no-show-signature', '--no-merges', '--topo-order', '--reverse',
    '--no-renames', '--name-only', `--format=${format}`, `${from}..${head}`, '--').split('\0');
  if (fields.shift() || fields.length % 6) throw new Error('Incomplete history');
  return fields;
}

function timeline(fields) {
  const roles = new Map([['author', 'Author request'], ['agent', 'Agent choice'], ['approved', 'Author approved'],
    ['correction', 'Author correction'], ['unknown', 'Unattributed']]);
  const counts = { all: 0, missing: 0 };
  const rows = [];
  for (let i = 0; i < fields.length && rows.length < 200; i += 6) {
    const [oid, time, subject, by, why, paths] = fields.slice(i, i + 6).map(s => s.trim());
    if (!/^[a-f0-9]{40}$/.test(oid)) throw new Error('Invalid commit ID');
    const role = roles.has(by) ? by : 'unknown';
    counts[role] = (counts[role] || 0) + 1;
    counts.all++;
    if (!why) counts.missing++;
    const files = paths ? paths.split('\n') : [];
    const date = new Date(time).toISOString();
    rows.push(`<li class="${role}${why ? '' : ' missing'}"><details>
      <summary><span class="mark" aria-hidden="true">${rows.length + 1}</span>
      <span class="meta"><b>${roles.get(role)}</b><time datetime="${date}">${date.slice(0, 10)} · ${date.slice(11, 16)} UTC</time></span>
      <strong>${text(subject) || 'Untitled commit'}</strong>
      ${why ? `<span class="reason">${text(why, 700)}</span>` : '<span class="missing-note">No rationale recorded.</span>'}
      <span class="more">${count(files.length, 'file')} <code>${oid.slice(0, 8)}</code></span></summary>
      <div class="files">${files.slice(0, 10).map(file => `<code>${text(file, 160)}</code>`).join('')}
      <a href="${repo}/commit/${oid}">${files.length > 10 ? `View all ${files.length} files in commit` : 'View commit'} ↗</a></div>
    </details></li>`);
  }
  const filters = [['all', 'All'], ...roles, ['missing', 'Missing rationale']].filter(([id]) => counts[id]);
  const styles = filters.slice(1).map(([id]) => `main:has(#${id}:checked) li:not(.${id}){display:none}`).join('');
  const summary = `${count(rows.length, 'commit')} · ${rows.length - counts.missing} with rationale`;
  return page('Decision timeline', summary, `
    ${tests.filter(failed).map(t => `<p class="fail">${status(t)}: ${text(t.title)}</p>`).join('')}
    <form id="filters"><nav aria-label="Filter commits">${filters.map(([id, label]) =>
      `<label><input type="radio" name="filter" id="${id}" ${id === 'all' ? 'checked' : ''}>${label}<small>${counts[id]}</small></label>`).join('')}</nav>
    <input hidden type="search" placeholder="Search timeline" aria-label="Search decisions, reasons, files or commits"><span id="hint">Use Find in page to search.</span></form>
    <div class="tools"><output aria-live="polite"></output><button form="filters" type="reset">Clear filters</button></div>
    ${fields.length > rows.length * 6 ? `<p>Showing the first ${rows.length} of ${fields.length / 6} commits.</p>` : ''}
    <ol>${rows.join('')}</ol><p id="empty" ${rows.length ? 'hidden' : ''}>${rows.length ? 'No matching commits. Clear filters to see all entries.' : 'No non-merge commits in this range.'}</p>
    <footer>Labels and reasons come from self-reported Git trailers. Test results describe the supplied run.</footer>
    <script>
    const form = document.querySelector('form'), query = form.querySelector('[type=search]'), rows = [...document.querySelectorAll('li')];
    const index = rows.map(row => (row.textContent + ' ' + row.querySelector('a').pathname).toLowerCase());
    function filter() {
      const words = query.value.toLowerCase().trim().split(/\\s+/).filter(Boolean);
      let count = 0;
      rows.forEach((row, i) => {
        row.hidden = !words.every(word => index[i].includes(word));
        if (row.getClientRects().length) count++;
        row.firstElementChild.open = words.length > 0 && !row.hidden;
      });
      document.querySelector('.tools').classList.toggle('searching', words.length > 0);
      document.querySelector('output').textContent = count + ' of ' + rows.length + (rows.length === 1 ? ' commit' : ' commits');
      document.querySelector('#empty').hidden = count > 0;
    }
    form.oninput = filter;
    form.onreset = () => requestAnimationFrame(filter);
    form.onsubmit = e => e.preventDefault();
    document.querySelector('#hint').hidden = true;
    query.hidden = false;
    filter();
    </script>`, styles);
}

function reports() {
  const html = proof();
  let decisions;
  try {
    decisions = timeline(history());
  } catch {
    console.error('PR history unavailable. Check base and head, fetch full history and check the 8 MB log limit.');
    if (checking) process.exitCode = 1;
    decisions = page('Decision timeline', 'History unavailable', '<p>Could not read the PR range. No decisions shown.</p>');
  }
  return { 'proof.html': html, 'decisions.html': decisions };
}

if (checking) {
  const errors = [...warnings];
  if (receipt.exit !== 0) errors.push('Machine verification failed or did not finish.');
  if (execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== head) errors.push('Verification targets a different revision.');
  try { execFileSync('git', ['diff', '--quiet', 'HEAD', '--']); }
  catch { errors.push('Tracked changes after verification. Check the final revision.'); }
  const plan = load('acceptance.json', args[1]);
  // A newly observed gap blocks its outcome without changing the planned checks.
  const mapped = criteria.map((criterion, i) => {
    if (receipt.criteria?.[i]?.gap !== undefined) return criterion;
    const { gap, ...original } = criterion;
    return original;
  });
  if (!criteria.length || !isDeepStrictEqual(plan?.criteria, receipt.criteria) || !isDeepStrictEqual(mapped, receipt.criteria)) {
    errors.push('Missing or changed acceptance plan.');
  }
  for (const o of outcomes) if (!o.passed) errors.push(`Not verified: ${o.outcome}`);
  if (lstatSync(join(media, 'manifest.json'), { throwIfNoEntry: false }) && manifest?.tests !== tests) errors.push('Invalid manifest.json tests.');
  if (lstatSync(join(media, 'structure.json'), { throwIfNoEntry: false }) && (!structure || (structure.rules !== undefined && structure.rules !== rules))) errors.push('Invalid structure.json rules.');
  if (tests.some(failed) || rules.some(r => !r.passed)) errors.push('A test or rule failed.');
  const required = { code: [], visual: ['screen:'], interaction: ['screen:', 'video:'] };
  if (!Object.hasOwn(required, receipt.surface)) errors.push('Missing verification surface.');
  else for (const prefix of required[receipt.surface]) {
    if (!criteria.some(c => Array.isArray(c.checks) && c.checks.some(k => typeof k === 'string' && k.startsWith(prefix)))) {
      errors.push(`Missing required ${prefix} check for ${receipt.surface}.`);
    }
  }
  if (!local) for (const [name, html] of Object.entries(reports())) {
    const path = join(output, name);
    if (size(path) !== Buffer.byteLength(html) || readFileSync(path, 'utf8') !== html) errors.push(`Missing or stale review/${name}.`);
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else if (!process.exitCode) console.log(`Evidence COMPLETE: ${head} (${outcomes.length} outcomes)`);
} else {
  mkdirSync(output, { recursive: true });
  for (const [name, html] of Object.entries(reports())) writeFileSync(join(output, name), html);
}
