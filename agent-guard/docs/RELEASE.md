# Release gates and implementation sequence

Current v0.1: local preview, mock-based tests, and actual Studio deployment plus four finalized stored observation results. No official endorsement. The browser preview is not connected to the deployed contract. See validation/studio-results.json. User supplied record contents can be false; provenance must be independently checked in future versions.

1. Deploy to GenLayer Studio only after compiling/linting with the current supported GenVM and official SDK; pinned GenVM dependency inherited from the OriginCheck project, must be validated. Review source and deploy with a separate development writer address, not ESER validator keys. Use official testnet faucet/test assets only; no automatic fee estimation guess, no live asset operations.
2. Register a fictional policy and confirm finalized receipt and get_policy. Prepare observation with genlayer-adapter.mjs. Verify successful receipt and exact recorded hashes.
3. Real network scenarios: within hard rules with supportive evidence, over limit, wrong recipient, wrong asset, explicit contradiction, incomplete evidence, prompt injection in supplied evidence, malformed model result, validator disagreement, pending/unconfirmed transaction, replay, unknown policy version.
4. Save deployment address, network, contract source hash, transaction hashes, finalized states, observed validator results and actual fees. Failed or divergent cases must remain unconfirmed, not "verified". Compare output with expected fixtures.
5. Add authenticated API, durable job store, idempotency/uncertain-send recovery, persistent policy registry sourcing, fee caps and quotas. Server-side signer only; auth and quota tests mandatory. Add independent chain data provenance before claiming actual transfer verification. Treat calldata as public.
6. Test on actual mobile/Telegram, check staging and production rollback. AIFOLD link or mini-app routes can call the independent service; no requirement for Abacus to host core logic.
7. Submit builder contribution once contract/deployment and proof are reproducible; include repository/commit, technical description, contract address, network, demo and transaction hashes. Never claim official partnership or award before confirmation.

Official documents:
- https://docs.genlayer.com/api-references/genlayer-js
- https://docs.genlayer.com/developers/intelligent-contracts/features/calling-llms
- https://docs.genlayer.com/developers/intelligent-contracts/testing
- https://docs.genlayer.com/developers/intelligent-contracts/features/non-determinism
- https://portal.genlayer.foundation/how-it-works/
