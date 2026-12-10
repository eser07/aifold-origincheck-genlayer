-- Integrate with the application's existing migrations; do not recreate AIFOLD tables.
CREATE TABLE IF NOT EXISTS aifold_origincheck_jobs (
  id text PRIMARY KEY,
  scope_key text NOT NULL UNIQUE,
  fingerprint text NOT NULL,
  user_id text NOT NULL,
  state text NOT NULL,
  request_json text NOT NULL,
  request_id text NOT NULL UNIQUE,
  tx_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aifold_origincheck_user_created
  ON aifold_origincheck_jobs(user_id, created_at DESC);
