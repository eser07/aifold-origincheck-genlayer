import { createHash } from 'node:crypto';

export const SCHEMA = 'aifold-origincheck/2';
export const VERDICTS = ['matched', 'conflicting', 'retired', 'insufficient_evidence'];
export const STATUS_LABELS = {
  disabled: 'Official-source check is not enabled', pending: 'GenLayer decision pending',
  submission_unknown: 'Submission needs operator review', unconfirmed: 'Result could not be confirmed',
  matched: 'Matches the reviewed official statements', conflicting: 'Conflicts with reviewed statements',
  retired: 'Source marks this address or link as retired',
  insufficient_evidence: 'Not enough explicit evidence', expired: 'Evidence needs a fresh check',
};
export const DISCLAIMER = 'This checks published claims. It does not establish wallet control, contract safety, returns, or permission to transact.';
export const sha256 = value => createHash('sha256').update(value).digest('hex');
export const canonical = obj => JSON.stringify(Object.fromEntries(Object.keys(obj).sort().map(k => [k, obj[k]])));
export const validAddress = v => typeof v === 'string' && /^0x[0-9a-fA-F]{40}$/.test(v);
export const validTx = v => typeof v === 'string' && /^0x[0-9a-fA-F]{64}$/.test(v);

export function normalizeUrl(value, { optional = false } = {}) {
  if (optional && value === '') return '';
  if (typeof value !== 'string' || value.length > 1024 || !/^[\x21-\x7e]+$/.test(value) ||
      !value.startsWith('https://') || /[\\%]/.test(value)) throw new TypeError('Use a plain HTTPS URL');
  const u = new URL(value);
  const labels = u.hostname.split('.');
  if (u.username || u.password || u.port || u.search || u.hash || labels.length < 2 ||
      labels.some(x => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(x) || x.startsWith('xn--')) ||
      !/^[a-z]{2,63}$/.test(labels.at(-1)) ||
      ['local', 'internal', 'localhost', 'test', 'invalid', 'onion'].includes(labels.at(-1))) {
    throw new TypeError('Use a public DNS HTTPS URL without credentials, queries or fragments');
  }
  if (u.pathname.includes('//') || /(?:^|\/)\.{1,2}(?:\/|$)/.test(value.slice(8))) throw new TypeError('Ambiguous URL');
  return u.href;
}

export function normalizeQuery(input, registry) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Query object required');
  if (Object.keys(input).some(k => !['projectId', 'targetChainId', 'tokenAddress', 'targetUrl', 'socialUrl'].includes(k))) {
    throw new TypeError('Unexpected query field');
  }
  const project = registry.find(p => p.id === input.projectId);
  if (!project || !/^[a-z0-9_-]{1,64}$/.test(project.id)) throw new TypeError('Project is not in the curated registry');
  if (!Number.isSafeInteger(input.targetChainId) || !project.chains.some(c => c.id === input.targetChainId)) {
    throw new TypeError('Project/network pair is not registered');
  }
  if (!validAddress(input.tokenAddress)) throw new TypeError('Invalid EVM address');
  return {
    schema: SCHEMA, projectId: project.id, registryVersion: project.version,
    targetChainId: input.targetChainId, tokenAddress: input.tokenAddress.toLowerCase(),
    targetUrl: normalizeUrl(input.targetUrl), socialUrl: normalizeUrl(input.socialUrl ?? '', { optional: true }),
  };
}

export function bindQuery(query, observationId) {
  if (!/^[a-f0-9]{32}$/.test(observationId)) throw new TypeError('Invalid observation ID');
  const request = { ...query, observationId };
  return { request, requestJson: canonical(request), requestId: sha256(canonical(request)) };
}

export function makeCard(status, extra = {}) {
  return { status, label: STATUS_LABELS[status], disclaimer: DISCLAIMER, evidence: [], ...extra };
}

/** Called ONLY with data read by the trusted server SDK adapter, never a client receipt. */
export function validateResult(job, result, project, now, maxAgeMs) {
  const q = job.request;
  if (!result || result.requestId !== job.requestId || !VERDICTS.includes(result.status) ||
      result.schema !== SCHEMA || typeof result.observedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(result.observedAt) ||
      canonical(result.query ?? {}) !== canonical(q) || !Array.isArray(result.evidence) || result.evidence.length > 2) {
    return makeCard('unconfirmed');
  }
  const timestamp = Date.parse(result.observedAt);
  if (!Number.isFinite(timestamp) || timestamp > now + 60_000 || now - timestamp > maxAgeMs) return makeCard('expired');
  if (result.status !== 'insufficient_evidence' && !result.evidence.length) return makeCard('unconfirmed');
  const sources = new Set();
  for (const ev of result.evidence) {
    const src = project.sources.find(s => s.id === ev.sourceId && s.url === ev.url);
    if (!src || sources.has(src.id) || !['supports', 'contradicts', 'retired'].includes(ev.kind) ||
        typeof ev.quote !== 'string' || !ev.quote.trim() || ev.quote.length > 700 ||
        !/^[a-f0-9]{64}$/.test(ev.contentSha256 ?? '') || !/^[a-f0-9]{64}$/.test(ev.quoteSha256 ?? '') ||
        sha256(ev.quote) !== ev.quoteSha256) return makeCard('unconfirmed');
    sources.add(src.id);
  }
  const kinds = result.evidence.map(x => x.kind);
  if ((result.status === 'matched' && kinds.some(k => k !== 'supports')) ||
      (result.status === 'conflicting' && !kinds.includes('contradicts')) ||
      (result.status === 'retired' && !kinds.includes('retired'))) return makeCard('unconfirmed');
  return makeCard(result.status, { requestId: job.requestId, txId: job.txId,
    query: q, observedAt: result.observedAt, evidence: result.evidence });
}
