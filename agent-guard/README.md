# AIFOLD Agent Guard · GenLayer development candidate

Independent module for reviewing **reported**, not independently authenticated, agent actions against a versioned policy. This complements OriginCheck; it does not replace it or modify AIFOLD's live application.

**Status:** local rule engine and HTTP API working; GenLayer contract deployed, upgraded and tested in Studio; four observations returned the expected finalized stored result, including two AI semantic evaluations. The opt-in SDK adapter still has mock-only testing. Hosted browser preview executes local rules only. See validation/studio-results.json for transactions and the compatibility failure that was fixed.

## Run without Abacus

Requires Node 22+ and Python 3.10+ for tests. No third-party packages for local preview.

\`\`\`sh
node agent-guard/server.mjs
# Open http://127.0.0.1:8787
node --test agent-guard/tests/*.test.mjs
python agent-guard/tests/test_contract.py
\`\`\`

Health: GET /api/health. Preview: POST /api/agent-guard/preview with JSON {policy, observation}. See docs/API.md. This API is intentionally bound to localhost; it does not require a wallet, issue transactions, or store secrets.

## Architecture

1. A registered agent policy has immutable version, asset identifier, maximum amount in integer units, authorized recipients, and a public natural-language commitment. Registration is owner-only.
2. Observations carry the policy version, reported recipient/amount/asset and supplied public evidence; the designated contract writer is the only permitted assessor. Each observation ID may be used once for a given version.
3. Deterministic hard-rule violations cannot be overridden by a model. Missing evidence is explicitly insufficient.
4. For records without hard-rule violations and with evidence, the contract's leader and validators independently assess the label and quote. Exact label and quote agreement is conservative; it can reject legitimate semantic agreement when quotes differ. Malformed results fail closed.
5. Finalized records bind the policy and observation hashes and identify the evidence as user-supplied, unverified. The SDK bridge checks configured Studio network, exact policy, transaction recipient, finalized successful execution, non-leader-only calldata, and result binding.

No verification of actual blockchain transfers, source identity, or evidence truth in v0.1. No investment safety claim. No funds are handled, no approval or staking operations. Never send private text or credentials to the public contract.

## Before launch

Read docs/RELEASE.md. Studio development deployment and four observation tests are done. Live adapter integration, production signing, real network fee budgets, broader adversarial tests, authentication and persistent jobs are not yet done. Do not use existing validator owner/operator keys. Keep writes disabled until all gates pass.
