import { bindQuery, normalizeQuery, SCHEMA, sha256 } from '../src/protocol.mjs';
import { ServiceError } from '../src/service.mjs';
export const registry = [{ id: 'demo', name: 'DEMO Project — fictional fixture', version: 'test-v1',
  chains: [{ id: 1, name: 'Ethereum' }], sources: [{ id: 'docs', url: 'https://docs.example.org/manifest' }] }];
export const input = { projectId: 'demo', targetChainId: 1, tokenAddress: '0x' + '12'.repeat(20),
  targetUrl: 'https://example.org/claim', socialUrl: 'https://x.com/fictional_demo' };
export const binding = bindQuery(normalizeQuery(input, registry), 'ab'.repeat(16));
export const txId = '0x' + '34'.repeat(32);
export const contractAddress = '0x' + '56'.repeat(20);
export const now = Date.parse('2026-12-10T14:30:00Z');
export const quote = `Fictional fixture: Ethereum token ${input.tokenAddress}; ${input.targetUrl}; ${input.socialUrl}.`;
export const result = { schema: SCHEMA, requestId: binding.requestId, query: binding.request,
  status: 'matched', observedAt: new Date(now).toISOString(),
  evidence: [{ sourceId: 'docs', url: registry[0].sources[0].url, quote, kind: 'supports',
    quoteSha256: sha256(quote), contentSha256: sha256(quote) }] };
export const job = { ...binding, id: 'cd'.repeat(16), userId: 'alice', txId, state: 'pending' };

/** Deliberately test-only. Use postgresJobs with a real pool in a hosted application. */
export function memoryJobs() {
  const keys = new Map(), rows = new Map();
  return {
    async reserve(key, fingerprint, value) {
      if (keys.has(key)) {
        const previous = keys.get(key);
        if (previous.fingerprint !== fingerprint) throw new ServiceError('idempotency_conflict', 409);
        return { created: false, job: structuredClone(rows.get(previous.id)) };
      }
      keys.set(key, { fingerprint, id: value.id }); rows.set(value.id, structuredClone(value));
      return { created: true, job: structuredClone(value) };
    },
    async get(id) { return structuredClone(rows.get(id)); },
    async update(id, patch) { rows.set(id, { ...rows.get(id), ...patch }); },
  };
}
