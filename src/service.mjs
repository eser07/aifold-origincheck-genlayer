import { randomBytes } from 'node:crypto';
import { bindQuery, canonical, makeCard, normalizeQuery, sha256, validateResult } from './protocol.mjs';

export class ServiceError extends Error {
  constructor(code, httpStatus) { super(code); this.code = code; this.httpStatus = httpStatus; }
}

/**
 * jobs must implement atomic reserve(key, fingerprint, newJob), get(id), update(id, patch).
 * reserve returns {created, job}, rejecting same key with a different fingerprint.
 * Production requires durable storage and an authenticated per-person quota.
 */
export function createOriginCheckService({ enabled = false, registry = [], jobs, adapter,
  consumeQuota, fees, clock = Date.now, maxEvidenceAgeMs = 3600000, random = randomBytes }) {
  if (enabled && (!jobs || !adapter || typeof consumeQuota !== 'function')) {
    throw new TypeError('Durable jobs, SDK adapter and authenticated quota callback are required');
  }
  if (!Number.isSafeInteger(maxEvidenceAgeMs) || maxEvidenceAgeMs <= 0 || maxEvidenceAgeMs > 86400000) {
    throw new TypeError('Evidence age must be an explicit bounded duration');
  }
  return {
    projects() { return registry.map(p => ({ id: p.id, name: p.name, chains: p.chains })); },
    async create(userId, input, idempotencyKey) {
      if (!enabled) return { httpStatus: 503, card: makeCard('disabled') };
      if (typeof userId !== 'string' || !userId || userId.length > 200) throw new ServiceError('unauthorized', 401);
      if (typeof idempotencyKey !== 'string' || !/^[a-zA-Z0-9_-]{16,128}$/.test(idempotencyKey)) {
        throw new ServiceError('invalid_idempotency_key', 400);
      }
      let query;
      try { query = normalizeQuery(input, registry); }
      catch { throw new ServiceError('invalid_query', 400); }
      const binding = bindQuery(query, random(16).toString('hex'));
      const fingerprint = sha256(canonical(query));
      const scope = sha256(userId + '\n' + idempotencyKey);
      const jobId = random(16).toString('hex');
      const reservation = await jobs.reserve(scope, fingerprint, {
        id: jobId, userId, ...binding, state: 'reserved', createdAt: clock(), txId: null,
      });
      if (!reservation.created) {
        const previous = reservation.job;
        if (previous.state === 'quota_rejected') throw new ServiceError('quota_exceeded', 429);
        const status = ['submitting', 'submission_unknown'].includes(previous.state) ? 'submission_unknown'
          : ['reserved', 'pending'].includes(previous.state) ? 'pending' : 'unconfirmed';
        return { httpStatus: 202, jobId: previous.id, card: makeCard(status) };
      }
      const job = reservation.job;
      const project = registry.find(p => p.id === query.projectId);
      try {
        if (!await consumeQuota(userId, job.id)) {
          await jobs.update(job.id, { state: 'quota_rejected' });
          throw new ServiceError('quota_exceeded', 429);
        }
        await adapter.verifyRegistry(project);
      } catch (error) {
        await jobs.update(job.id, { state: 'blocked' });
        if (error instanceof ServiceError) throw error;
        throw new ServiceError('deployment_not_ready', 503);
      }
      await jobs.update(job.id, { state: 'submitting' });
      try {
        const txId = await adapter.submit(job, fees);
        await jobs.update(job.id, { state: 'pending', txId });
        return { httpStatus: 202, jobId: job.id, card: makeCard('pending', { txId }) };
      } catch {
        // This includes a failure to persist a returned tx. An operator must reconcile it.
        await jobs.update(job.id, { state: 'submission_unknown' });
        return { httpStatus: 202, jobId: job.id, card: makeCard('submission_unknown') };
      }
    },
    async status(userId, jobId) {
      if (!enabled) return { httpStatus: 503, card: makeCard('disabled') };
      if (!/^[a-f0-9]{32}$/.test(jobId ?? '')) throw new ServiceError('not_found', 404);
      const job = await jobs.get(jobId);
      if (!job || job.userId !== userId) throw new ServiceError('not_found', 404);
      if (job.state === 'submission_unknown' || job.state === 'submitting') {
        return { httpStatus: 200, jobId, card: makeCard('submission_unknown') };
      }
      if (job.state === 'reserved') return { httpStatus: 200, jobId, card: makeCard('pending') };
      if (job.state === 'blocked' || job.state === 'quota_rejected') {
        return { httpStatus: 200, jobId, card: makeCard('unconfirmed') };
      }
      // Re-read even an old finalized job: do not keep a green cache after registry changes.
      let response;
      try { response = await adapter.read(job); }
      catch { return { httpStatus: 200, jobId, card: makeCard('unconfirmed') }; }
      if (response.phase !== 'finalized') {
        return { httpStatus: 200, jobId, card: makeCard(response.phase === 'pending' ? 'pending' : 'unconfirmed') };
      }
      const project = registry.find(p => p.id === job.request.projectId && p.version === job.request.registryVersion);
      if (!project) return { httpStatus: 200, jobId, card: makeCard('expired') };
      return { httpStatus: 200, jobId,
        card: validateResult(job, response.result, project, clock(), maxEvidenceAgeMs) };
    },
  };
}
