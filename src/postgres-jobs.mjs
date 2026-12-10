import { ServiceError } from './service.mjs';

/** Pass the existing pg-compatible AIFOLD pool; this module does not open its own DB. */
export function postgresJobs(pool) {
  const decode = r => r ? { id: r.id, userId: r.user_id, state: r.state, txId: r.tx_id,
    requestJson: r.request_json, request: JSON.parse(r.request_json), requestId: r.request_id,
    createdAt: new Date(r.created_at).valueOf() } : null;
  return {
    async reserve(key, fingerprint, job) {
      const inserted = await pool.query(`INSERT INTO aifold_origincheck_jobs
        (id,scope_key,fingerprint,user_id,state,request_json,request_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (scope_key) DO NOTHING RETURNING *`,
      [job.id, key, fingerprint, job.userId, job.state, job.requestJson, job.requestId]);
      if (inserted.rows.length) return { created: true, job: decode(inserted.rows[0]) };
      const existing = await pool.query('SELECT * FROM aifold_origincheck_jobs WHERE scope_key=$1', [key]);
      const row = existing.rows[0];
      if (!row || row.fingerprint !== fingerprint) throw new ServiceError('idempotency_conflict', 409);
      return { created: false, job: decode(row) };
    },
    async get(id) {
      return decode((await pool.query('SELECT * FROM aifold_origincheck_jobs WHERE id=$1', [id])).rows[0]);
    },
    async update(id, patch) {
      if (patch.txId !== undefined) {
        await pool.query('UPDATE aifold_origincheck_jobs SET state=$2, tx_id=$3 WHERE id=$1', [id, patch.state, patch.txId]);
      } else await pool.query('UPDATE aifold_origincheck_jobs SET state=$2 WHERE id=$1', [id, patch.state]);
    },
  };
}
