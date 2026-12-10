import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const python = process.argv[2];
const checks = [];
await mkdir('validation', { recursive: true });
async function run(name, command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 60_000, shell: false });
  const text = (result.stdout ?? '') + (result.stderr ?? '');
  await writeFile(`validation/${name}.txt`, text);
  const check = { name, passed: result.status === 0, exitCode: result.status,
    ...(name === 'node-tests' ? { tests: Number(text.match(/# tests (\d+)/)?.[1] ?? 0) } : {}) };
  checks.push(check);
  if (!check.passed) process.exitCode = 1;
}
const tests = (await readdir('tests')).filter(x => x.endsWith('.test.mjs')).map(x => 'tests/' + x);
await run('node-tests', process.execPath, ['--test', '--test-reporter=tap', ...tests]);
await run('typescript', process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit']);
if (python) await run('python-policy', python, ['tests/test_contract_policy.py']);
const source = await readFile('contracts/origincheck.py');
const summary = { checkedAt: new Date().toISOString(), sourceSha256: createHash('sha256').update(source).digest('hex'),
  checks, networkTransactionSent: false, fullConsensusTested: false, liveAifoldIntegrated: false,
  builderSubmitted: false, argueRewardChecked: false };
await writeFile('validation/local-checks.json', JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
