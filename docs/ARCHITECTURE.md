# Decision boundary and trust model

1. AIFOLD authenticates its existing web session or verifies Telegram initData server-side.
2. The server selects a known project and exact registry version. A user cannot register a source.
3. A durable, user-scoped idempotency reservation is made; the existing tier quota is consumed once.
4. The server checks the RPC's real chain ID and compares the local source list with finalized registry state.
5. A designated development writer calls `verify` with a canonical query and new observation nonce.
6. Each GenLayer validator independently fetches the curated documents and evaluates the exact relationships.
   It compares the verdict, checks the leader's actual excerpts against its own snapshots and independently
   checks the semantic evidence kind for each cited source. Failed LLM output is a disagreement, not evidence.
7. The contract stores a query-bound result. It cannot be replaced under the same observation ID.
8. The adapter reads the persisted finalized transaction, successful execution, recipient and encoded query,
   then reads the same observation from `latest-final` state. The service checks hashes, source IDs and age.
9. Web and Telegram render escaped evidence. A pending, failed, stale or mismatched result never gets a match badge.

## Request identity

The request ID is SHA-256 of a JSON object with sorted keys and compact separators. All request
strings are bounded ASCII. It includes the schema, project ID, immutable registry version,
network ID, token address, exact normalized target/social URLs and random observation ID.
The user ID is NOT placed onchain. Result queries are public; the UI must inform users before submission.

## Time and changing sources

`observedAt` is the deterministic transaction datetime supplied by GenVM, not an asserted document
publication date or a validator's wall clock. The server conservatively expires an observation
one hour after that timestamp. Delayed consensus can therefore expire before display.
Changing source snapshots cause disagreement and require a fresh observation rather than silent agreement.
No provenance means false? No: the outcome is insufficient evidence.

## Registry

The deployer curates sources; the writer cannot add them. Versions cannot be overwritten.
A revoked publisher or changed registry needs a new version and removal of the old version from
the application's active allowlist. Old jobs then expire at the service boundary. The contract
retains historical observations. This is an admin-curated source system, not decentralized source discovery.

Register only reviewed public HTTPS documents with stable, modest response sizes. DNS/redirect
egress restrictions also belong to the GenVM web provider; syntactic URL checks are not a DNS
rebinding or redirect defense. Review that provider policy before production. Never make the
user's queried URL an allowed fetch destination. X may block automated fetches: an official
website's explicit social-link statement may be assessed, but the social account's control is
not thereby proven.

## Jobs and fees

`reserve` is atomic in Postgres. One user/key/fingerprint permits at most one application send.
An exception after a send becomes `submission_unknown`; no worker auto-resends. A crash between
broadcast and saving the ID also needs operator reconciliation using the sender's transaction
history and exact query. Never erase a submitting record to retry it. Persist all IDs before polling.
An application-level accepted callback cannot fabricate finality; only the configured SDK/RPC adapter can.

The quota callback must be atomic and persistent in AIFOLD's existing billing/tier system.
Public deployment additionally needs an operator-approved fee ceiling and per-user/daily limits.
The module neither creates unlimited paid observations nor promises free network use.
