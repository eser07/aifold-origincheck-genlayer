import { ServiceError } from './service.mjs';

/** Web Request/Response adapter for Next.js, fetch runtimes and Node 22+. */
export function createHttpHandler({ service, authenticate }) {
  if (typeof authenticate !== 'function') throw new TypeError('Use AIFOLD server session authentication');
  return async function handle(request) {
    const reply = (status, value) => Response.json(value, { status,
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    try {
      const url = new URL(request.url);
      if (!['GET', 'POST'].includes(request.method)) return reply(405, { error: 'method_not_allowed' });
      const userId = await authenticate(request);
      if (typeof userId !== 'string' || !userId) return reply(401, { error: 'unauthorized' });
      if (request.method === 'POST') {
        // Same-origin alone is NOT auth. Verify session/Telegram initData in authenticate.
        const origin = request.headers.get('origin');
        if (origin && origin !== url.origin) return reply(403, { error: 'invalid_origin' });
        if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415, { error: 'json_required' });
        if (Number(request.headers.get('content-length') ?? 0) > 4096) return reply(413, { error: 'body_too_large' });
        // Stream limit remains effective when Content-Length is absent or false.
        const reader = request.body?.getReader();
        if (!reader) return reply(400, { error: 'missing_body' });
        const chunks = []; let size = 0;
        while (true) {
          const { value, done } = await reader.read(); if (done) break;
          size += value.byteLength;
          if (size > 4096) { await reader.cancel(); return reply(413, { error: 'body_too_large' }); }
          chunks.push(value);
        }
        let input;
        try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
        catch { return reply(400, { error: 'invalid_json' }); }
        const result = await service.create(userId, input, request.headers.get('idempotency-key'));
        return reply(result.httpStatus, result);
      }
      if (url.searchParams.get('projects') === '1') return reply(200, { projects: service.projects() });
      const result = await service.status(userId, url.searchParams.get('jobId'));
      return reply(result.httpStatus, result);
    } catch (error) {
      if (error instanceof ServiceError) return reply(error.httpStatus, { error: error.code });
      // Avoid returning SDK errors, RPC URLs, session internals or credentials.
      return reply(503, { error: 'origincheck_temporarily_unavailable' });
    }
  };
}
