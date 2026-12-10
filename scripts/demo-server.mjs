import http from 'node:http';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { createOriginCheckService } from '../src/service.mjs';
import { createHttpHandler } from '../src/http-handler.mjs';
import { registry, result, txId, memoryJobs } from '../tests/fixtures.mjs';

// Explicitly fictional local demonstration. NO RPC, LLM, signer or real transaction.
const service = createOriginCheckService({ enabled: true, registry, jobs: memoryJobs(),
  consumeQuota: async () => true,
  adapter: {
    async verifyRegistry() {}, async submit() { return txId; },
    async read(job) { return { phase: 'finalized', result: { ...result, query: job.request,
      requestId: job.requestId, observedAt: new Date().toISOString() } }; },
  },
});
const handle = createHttpHandler({ service, authenticate: async () => 'local-demo' });
const server = http.createServer(async (req, res) => {
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    if (req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(await readFile(new URL('../demo/index.html', import.meta.url))); return;
    }
    if (req.url === '/origincheck.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(await readFile(new URL('../web/origincheck.css', import.meta.url))); return;
    }
    if (!req.url?.startsWith('/api/demo-origincheck')) { res.writeHead(404); res.end(); return; }
    const request = new Request(base + req.url, { method: req.method, headers: req.headers,
      ...(req.method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {}) });
    const response = await handle(request);
    const data = await response.json();
    if (data.card) {
      data.card.label = 'DEMO — ' + data.card.label;
      data.card.demo = true;
      delete data.card.txId; delete data.card.requestId;
    }
    res.writeHead(response.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ...data, demo: true }));
  } catch { res.writeHead(500); res.end('Local demo error'); }
});
server.listen(Number(process.env.DEMO_PORT ?? 8788), '127.0.0.1', () => {
  console.log(`DEMO http://127.0.0.1:${server.address().port}`);
});
