# Separate Studio deployment runbook

This runbook is for the person/agent operating AIFOLD's staging host. Nothing here is
automatically executed by importing the module.

1. Keep `ORIGINCHECK_ENABLED=false`. Review the contract and source registry first.
2. Use a dedicated development account in the host's secret manager. Do not copy any
   validator owner/operator or ETHPQ research key. Do not put a private key in a command,
   browser bundle, repository, screenshot, `.env.example` or Abacus conversation.
3. Install `genlayer-js@2.2.0` using the lockfile. Run `npm test`, `npm run typecheck` and
   `npm run schema:studio`. The script validates chain 61999, imports the pinned runner
   on the actual Studio service and simulates the constructor without a transaction.
4. Deploy `contracts/origincheck.py` on Studio with constructor argument `writer`, the
   separate application writer's address as a string. The deployer becomes the curator.
   Use the current official CLI/SDK deployment procedure and a deliberately bounded fee
   configuration. Review/sign the deployment in that development account; save its tx ID
   and created contract address. Never infer deployment success from a submitted hash.
5. Wait for finalized successful deployment and confirm source/schema. There is no
   auto-deploy command in this package and no hardcoded deployed address.
6. Curate a real stable public document for an explicitly identified project. Build a record:

```json
{
  "id": "reviewed-project-id",
  "name": "Human-reviewed project name",
  "version": "2026-12-10-v1",
  "chains": [{"id": 1, "name": "Ethereum"}],
  "sources": [{"id": "official-docs", "url": "https://REPLACE-WITH-REVIEWED-SOURCE.org/document"}]
}
```

This is a shape example, not a registry entry. No token or site has been verified by this example.
Register the canonical project JSON through `register_project` as curator. Up to two source URLs
are supported. Wait for finalization. Do not silently change a published source version.

7. Put the same reviewed records in the server's registry configuration. Set explicit
   `ORIGINCHECK_CONTRACT_ADDRESS`, chain and endpoint. `makeStudioAdapter` supports Studio
   61999 only; another network requires its own tested SDK receipt/fee configuration.
8. Connect existing verified web/Telegram identity, durable jobs and tier quota hooks.
   The writer account is injected server-side as an SDK account; it is never returned by an API.
9. In staging enable the flag, run real observations and retain each job ID immediately.
   Observe a full finalized consensus with independent validator execution, not `leaderOnly`.
   Read from `latest-final`; a success-looking status without successful execution is insufficient.
10. Complete every release gate, then enable production exposure using the application's
    ordinary release procedure. Rollback is `ORIGINCHECK_ENABLED=false`, preserving historical jobs.

Official references: https://docs.genlayer.com/developers/intelligent-contracts/deploying
and https://docs.genlayer.com/developers/decentralized-applications/querying-a-transaction
