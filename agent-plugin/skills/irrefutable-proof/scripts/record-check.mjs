// Local only. Never execute a command from an evidence file or a downloaded artifact.
import { execFileSync, spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, surface, ...args] = process.argv.slice(2);
const split = args.indexOf('--');
const [repository, number, base] = args.slice(0, split);
const [command, ...params] = args.slice(split + 1);
const local = repository === 'local';
if (!['code', 'visual', 'interaction'].includes(surface) || !command ||
    (local ? split !== 1 : split !== 3 || !/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^[1-9]\d*$/.test(number) || !base)) {
  console.error('Usage: node record-check.mjs RUN_DIR code|visual|interaction (local | OWNER/REPO PR_NUMBER BASE_REF) -- COMMAND [ARGS...]');
  process.exit(dir === '--help' ? 0 : 2);
}

const plan = join(dir, 'acceptance.json');
const stat = lstatSync(plan, { throwIfNoEntry: false });
if (!stat?.isFile() || stat.size > 1_000_000) throw new Error('Provide a bounded acceptance.json before verification');
const { criteria } = JSON.parse(readFileSync(plan, 'utf8'));
if (!Array.isArray(criteria) || !criteria.length) throw new Error('Missing acceptance.json criteria');
const head = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { encoding: 'utf8' }).trim();
execFileSync('git', ['diff', '--quiet', 'HEAD', '--']);
const identity = { recorder: 'record-check', head, surface, repository, number, base };
const receipt = join(dir, 'verification.json');
const previous = lstatSync(receipt, { throwIfNoEntry: false });
if (previous) {
  const prior = previous.isFile() && previous.size <= 1_000_000 && JSON.parse(readFileSync(receipt, 'utf8'));
  if (Object.keys(identity).some(key => prior?.[key] !== identity[key])) {
    throw new Error('Existing verification.json belongs to a different run. Use a fresh run directory.');
  }
}
function save(exit) {
  const temp = `${receipt}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify({ ...identity, criteria, exit }), { flag: 'wx' });
  renameSync(temp, receipt);
}
// An interrupted retry must keep the run identity but invalidate any earlier pass.
save(null);
const result = spawnSync(command, params, { stdio: 'inherit', env: { ...process.env, PR_PROOF_HEAD: head } });
if (result.error) throw result.error;
const exit = result.status ?? 1;
save(exit);
process.exitCode = exit;
