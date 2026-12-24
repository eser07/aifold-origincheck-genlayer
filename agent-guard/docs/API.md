# Local integration API

Preview endpoint: `POST /api/agent-guard/preview`, Content-Type application/json. Example (fictional identifiers and units):

```json
{
  "policy": {
    "agentId": "demo-agent", "version": "v1", "asset": "demo-usdc-base",
    "maxAmount": 1000,
    "recipients": ["0x1111111111111111111111111111111111111111"],
    "commitment": "Payments only for documented completed work."
  },
  "observation": {
    "agentId": "demo-agent", "version": "v1", "observationId": "example-1",
    "asset": "demo-usdc-base", "amount": 1200,
    "recipient": "0x2222222222222222222222222222222222222222",
    "evidence": "Invoice states that the agreed work was completed."
  }
}
```

Returns `reported_rule_violation` and findings `amount_exceeds_limit`, `recipient_not_allowed`. HTTP 400 invalid input, 413 oversized input, 415 unsupported media type. The preview labels are not authoritative blockchain verdicts.

AIFOLD can add a separate "Agent Guard" link or authenticated server-side integration. The module does not touch bot tokens, production database, wallet safety check-up, token scan or existing tools. On the production host, put authenticated API access, rate limits, per-user ownership, and request quotas in front of the service. Never expose a writer key to the browser. Use a dedicated funded test account and durable write-ahead job log for future on-chain requests. Access to AIFOLD production remains separate.
