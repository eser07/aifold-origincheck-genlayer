# AIFOLD OriginCheck · GenLayer

An isolated integration package for AIFOLD's website and Telegram Mini App.
It evaluates whether an exact **token + network + website/campaign + optional social link**
is supported, contradicted or retired by a project's curated official statements.

**Release status: development candidate, disabled by default.**
The live Abacus application has not been modified. No contract is deployed by this package.
Test fixtures are fictional and never count as an actual verification. See `validation/` for
the checks that were actually run, and `docs/RELEASE-GATES.md` for the remaining live checks.

## Start with Abacus

Give Abacus the entire repository/ZIP and `docs/ABACUS-INSTRUCTIONS-TR.md`.
The host application's source code was unavailable when this package was prepared, so its
auth, database, quotas, UI layout and bot are integrated through explicit adapters.
There is no claim that copying a component alone completes integration.

## Components

| File | Purpose |
|---|---|
| `contracts/origincheck.py` | Pinned GenLayer contract, owner-curated versioned sources, independent validator evaluation |
| `src/genlayer-adapter.mjs` | SDK 2.2.0, actual chain check, stored finality, successful execution and exact query binding |
| `src/service.mjs` | Authenticated per-user jobs, idempotency, quota hook, uncertain-send handling |
| `src/http-handler.mjs` | Request/Response HTTP adapter; host supplies verified user identity |
| `src/postgres-jobs.mjs`, `db/postgres.sql` | Durable parameterized Postgres job storage |
| `web/OriginCheck.tsx` | Optional React UI with bounded status polling and evidence cards |
| `src/telegram-card.mjs` | Escaped Telegram HTML using the existing AIFOLD bot |
| `config/registry.json` | Intentionally empty; do not invent a project's official wallets or links |
| `docs/BUILDER-SUBMISSION-DRAFT.md` | Honest draft awaiting deployment and live evidence |

## Run checks

Node >=22.22. The preparation environment used Node 24.18.0.

```sh
npm ci --ignore-scripts
npm test
npm run typecheck
npm run schema:studio
```

`schema:studio` reads Studio's chain ID, asks its real GenVM to load this source and
simulates its constructor. It signs nothing, sends no state-changing transaction,
and does not prove full validator consensus. Real web/LLM consensus requires the
separate staging checks in `docs/RELEASE-GATES.md`.

For Python validation, use the pinned dependencies in `requirements-dev.txt` in a Linux venv.
Run `genvm-lint check contracts/origincheck.py --json` before direct tests. Direct tests
with mocked web/LLM responses do not replace real consensus tests.

```sh
GENVM_VERSION=v0.6.0-rc14 pytest -p gltest.direct.pytest_plugin tests/direct -v
python tests/test_contract_policy.py
```

The Windows preparation host passed lint but the upstream direct-test fixture hit an open-file
unlink error before executing any contract method. That blocked check is preserved in
`validation/direct-tests.json`; it is not counted as a pass.

## Meaning of results

- **matched:** the reviewed statements support this exact query; not proof of private-key control.
- **conflicting:** an explicit statement contradicts the query; missing evidence alone is not conflict.
- **retired:** an explicit statement identifies the queried address/link as obsolete.
- **insufficient_evidence:** the sources do not establish the relationship. It does not mean fraud.
- **pending / unconfirmed / expired:** no current final claim assessment is available.

The queried URL is displayed as text and is never fetched by the backend or contract.
Only owner-curated source URLs are fetched inside GenLayer. Source registration is a
trust decision; consensus cannot cure a compromised official website or prove real-world
identity. Full content hashes and grounded excerpts make the reviewed evidence auditable.

## Boundaries

This module does not call approval, revoke, transfer, swap or staking methods. End users
do not connect a wallet for this feature. A separate server development signer pays only
the explicitly configured GenLayer observation fees. Public writes must remain disabled
until hosting auth, quotas, persistent jobs and a fee budget have been integrated.

Never use ESER Validator's owner/operator key, node configuration, Docker or local LLM.
Studio chain 61999 is separate from Clarke chain 4221. No node service is modified.

See `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, `docs/SOURCES.md` and `docs/PROMO-DRAFT.md`.
