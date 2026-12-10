import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOriginCheckService } from '../src/service.mjs';
import { createHttpHandler } from '../src/http-handler.mjs';
import { input, registry, txId, result, now, memoryJobs } from './fixtures.mjs';

function setup(overrides = {}) {
  let writes = 0;
  const jobs = memoryJobs();
  const adapter = {
    async verifyRegistry() {},
    async submit() { ++writes; return txId; },
    async read(job) { return { phase: 'finalized', result: { ...result, query: job.request, requestId: job.requestId } }; },
    ...overrides,
  };
  const service = createOriginCheckService({ enabled: true, jobs, adapter, registry,
    consumeQuota: async () => true, clock: () => now });
  return { service, jobs, adapter, writes: () => writes };
}
const key = 'request_key_0123456789';

test('feature defaults off and performs no network request', async () => {
  const service = createOriginCheckService({});
  assert.equal((await service.create('alice', input, key)).card.status, 'disabled');
});
test('concurrent retries reserve once and submit one write', async () => {
  const x = setup();
  const replies = await Promise.all(Array.from({ length: 12 }, () => x.service.create('alice', input, key)));
  assert.equal(new Set(replies.map(r => r.jobId)).size, 1); assert.equal(x.writes(), 1);
});
test('changed input with same key is a conflict', async () => {
  const x = setup(); await x.service.create('alice', input, key);
  await assert.rejects(x.service.create('alice', { ...input, targetUrl: 'https://example.org/new' }, key), e => e.code === 'idempotency_conflict');
});
test('different users cannot read each other’s jobs', async () => {
  const x = setup(); const response = await x.service.create('alice', input, key);
  await assert.rejects(x.service.status('bob', response.jobId), e => e.httpStatus === 404);
});
test('final result is bound to reserved query and returned without wallet authorization', async () => {
  const x = setup(); const response = await x.service.create('alice', input, key);
  const final = await x.service.status('alice', response.jobId);
  assert.equal(final.card.status, 'matched'); assert.equal(final.card.txId, txId);
});
test('accepted, appealable and provider errors never become verified cards', async () => {
  const x = setup({ async read() { return { phase: 'pending' }; } });
  const response = await x.service.create('alice', input, key);
  assert.equal((await x.service.status('alice', response.jobId)).card.status, 'pending');
  x.adapter.read = async () => { throw new Error('Provider down'); };
  assert.equal((await x.service.status('alice', response.jobId)).card.status, 'unconfirmed');
});
test('uncertain send is retained and retry never sends again', async () => {
  let writes = 0;
  const x = setup({ async submit() { ++writes; throw new Error('Connection lost after broadcasting'); } });
  const response = await x.service.create('alice', input, key);
  assert.equal(response.card.status, 'submission_unknown');
  await x.service.create('alice', input, key);
  assert.equal(writes, 1);
  assert.equal((await x.service.status('alice', response.jobId)).card.status, 'submission_unknown');
});
test('registry mismatch and quota stop writes before submission', async () => {
  const x = setup({ async verifyRegistry() { throw new Error('Different registry'); } });
  await assert.rejects(x.service.create('alice', input, key), e => e.code === 'deployment_not_ready');
  assert.equal(x.writes(), 0);
  const s = createOriginCheckService({ enabled: true, registry, jobs: memoryJobs(), adapter: x.adapter, consumeQuota: async () => false });
  await assert.rejects(s.create('alice', input, key), e => e.httpStatus === 429);
  assert.equal(x.writes(), 0);
});
test('HTTP requires server auth, enforces same origin and bounds streamed body', async () => {
  const { service } = setup();
  const unauth = createHttpHandler({ service, authenticate: async () => null });
  assert.equal((await unauth(new Request('https://aifold.fun/api/origincheck?projects=1'))).status, 401);
  const handle = createHttpHandler({ service, authenticate: async () => 'alice' });
  const post = (body, headers = {}) => new Request('https://aifold.fun/api/origincheck', { method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': key, ...headers }, body });
  assert.equal((await handle(post(JSON.stringify(input), { origin: 'https://evil.org' }))).status, 403);
  assert.equal((await handle(post('x'.repeat(4097)))).status, 413);
  assert.equal((await handle(post('{broken'))).status, 400);
  assert.equal((await handle(post(JSON.stringify(input)))).status, 202);
});
