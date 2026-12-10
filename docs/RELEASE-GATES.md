# Required before enabling the live feature or claiming a completed Builder integration

- [ ] Contract lint and direct tests pass with pinned runner/tools; preserve logs.
- [ ] Schema AND constructor dry-run pass on the deployment day's real target network.
- [ ] Dedicated staging deployment is finalized successfully; source hash and address recorded.
- [ ] Curated sources are human-reviewed and their onchain immutable versions are finalized.
- [ ] Source redirects/DNS/egress policy is reviewed at the GenVM provider boundary.
- [ ] Successful real consensus proves independent web fetch + assessment and exact query binding.
- [ ] Positive, contradictory, retired and insufficient evidence cases are exercised with controlled
      published test sources. The test publisher and fixture nature must be obvious.
- [ ] A fabricated leader result or changed source is rejected in validator replay/integration tests.
- [ ] Pending/appealed/canceled/failed execution and provider outage show no confirmed-match card.
- [ ] Server authorization, cross-user reads, body limits and Telegram initData verification tested.
- [ ] Persistent jobs survive a host restart; retries use the same key and do not send a second write.
- [ ] Unknown-broadcast recovery and expired observations tested; no automatic re-broadcast.
- [ ] Actual quota, fee ceiling and deployment day costs measured and approved by the operator.
- [ ] Existing `/scan`, `/claim`, Wallet Safety Check-up, menus and tier limits pass regression tests.
- [ ] Site and Telegram Mini App tested on real mobile layout, keyboard and long evidence text.
- [ ] End users see the public-query notice, bounded claim language and evidence limitations.
- [ ] Deployment receipt, finalized observation, live demo and repository are included in Builder submission.

No checked box should be inferred from a mocked test or a UI screenshot alone.
See `validation/` for the actual current preparation results.
