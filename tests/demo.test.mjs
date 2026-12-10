import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { input } from './fixtures.mjs';

test('local demo runs on loopback, labels fictional results and exposes no fake transaction', async () => {
  const processHandle = spawn(process.execPath, ['scripts/demo-server.mjs'], {
    cwd: new URL('../', import.meta.url), env: { ...process.env, DEMO_PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    const ready = await Promise.race([once(processHandle.stdout, 'data'),
      once(processHandle, 'exit').then(() => { throw new Error('Demo exited before startup'); })]);
    const base = ready[0].toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    assert.ok(base);
    const html = await (await fetch(base)).text();
    assert.match(html, /FICTIONAL EVIDENCE/);
    const response = await fetch(base + '/api/demo-origincheck', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'demo_test_key_012345' }, body: JSON.stringify(input) });
    assert.equal(response.status, 202);
    const posted = await response.json();
    const final = await (await fetch(base + '/api/demo-origincheck?jobId=' + posted.jobId)).json();
    assert.equal(final.demo, true); assert.match(final.card.label, /^DEMO/); assert.equal(final.card.txId, undefined);
  } finally { processHandle.kill(); }
});
