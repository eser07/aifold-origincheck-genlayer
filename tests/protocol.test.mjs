import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, normalizeQuery, bindQuery, validateResult } from '../src/protocol.mjs';
import { telegramCard } from '../src/telegram-card.mjs';
import { registry, input, job, result, now } from './fixtures.mjs';

test('canonical query binds network, address, source version, social and a fresh observation', () => {
  const q = normalizeQuery(input, registry);
  const a = bindQuery(q, '11'.repeat(16));
  for (const change of [{ tokenAddress: '0x' + '13'.repeat(20) }, { targetUrl: 'https://example.org/other' },
    { targetChainId: 2 }, { registryVersion: 'v2' }, { socialUrl: 'https://x.com/other' }]) {
    assert.notEqual(bindQuery({ ...q, ...change }, '11'.repeat(16)).requestId, a.requestId);
  }
  assert.notEqual(bindQuery(q, '22'.repeat(16)).requestId, a.requestId);
});

test('rejects URL tricks, private literals and query/fragment links', () => {
  for (const url of ['http://example.org/', 'https://127.0.0.1/', 'https://localhost/', 'https://10.1.1.1/',
    'https://[::1]/', 'https://a.internal/', 'https://xn--test.org/', 'https://x.com@evil.org/',
    'https://example.org/%2e%2e/x', 'https://example.org/a/../claim', 'https://example.org/?key=abc',
    'https://example.org/#sign', 'https://example.org:444/', 'https://exаmple.org/', 'https://example.org\\evil']) {
    assert.throws(() => normalizeUrl(url), undefined, url);
  }
  assert.equal(normalizeUrl('https://example.org'), 'https://example.org/');
  assert.notEqual(normalizeUrl('https://example.org.evil.org/'), normalizeUrl('https://example.org/'));
});

test('rejects unknown projects, unsupported networks and user-supplied source lists', () => {
  assert.throws(() => normalizeQuery({ ...input, projectId: 'unregistered' }, registry));
  assert.throws(() => normalizeQuery({ ...input, targetChainId: 8453 }, registry));
  assert.throws(() => normalizeQuery({ ...input, targetChainId: '1' }, registry));
  assert.throws(() => normalizeQuery({ ...input, sources: ['https://evil.org'] }, registry));
});

test('grounded finalized result becomes a limited claim assessment', () => {
  const card = validateResult(job, result, registry[0], now, 3600000);
  assert.equal(card.status, 'matched');
  assert.match(card.disclaimer, /does not establish wallet control/);
});

test('mismatched result identity, network, target or registry fails closed', () => {
  for (const change of [{ requestId: '00'.repeat(32) }, { schema: 'other' }, { query: { ...result.query, targetChainId: 2 } },
    { query: { ...result.query, registryVersion: 'new' } }, { query: { ...result.query, targetUrl: 'https://evil.org/' } }]) {
    assert.equal(validateResult(job, { ...result, ...change }, registry[0], now, 3600000).status, 'unconfirmed');
  }
});

test('unknown source, altered quote, repeated source and unsupported verdict fail closed', () => {
  for (const change of [{ evidence: [] }, { status: 'safe' },
    { evidence: [{ ...result.evidence[0], url: 'https://evil.org/' }] },
    { evidence: [{ ...result.evidence[0], quote: 'Fabricated quote' }] },
    { evidence: [...result.evidence, ...result.evidence] }]) {
    assert.equal(validateResult(job, { ...result, ...change }, registry[0], now, 3600000).status, 'unconfirmed');
  }
});

test('old or future evidence expires; insufficient evidence does not become a fraud verdict', () => {
  assert.equal(validateResult(job, result, registry[0], now + 3600001, 3600000).status, 'expired');
  assert.equal(validateResult(job, result, registry[0], now - 60001, 3600000).status, 'expired');
  assert.equal(validateResult(job, { ...result, status: 'insufficient_evidence', evidence: [] }, registry[0], now, 3600000).status, 'insufficient_evidence');
});

test('Telegram escapes untrusted text and adds no wallet or target link button', () => {
  const html = telegramCard({ label: '<b>attack</b>', evidence: [{ url: 'https://example.org/', quote: '<script>&"' }] });
  assert.match(html, /&lt;b&gt;attack&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<script>|<a href/);
});
