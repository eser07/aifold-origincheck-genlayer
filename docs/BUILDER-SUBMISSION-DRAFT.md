# Builder contribution draft — NOT SUBMITTED

**Title:** AIFOLD OriginCheck: evidence-linked token, network and project-link assessments on GenLayer

**Current state:** development candidate. The existing AIFOLD application is hosted on Abacus
and has not yet received this module. There is no deployed contract or completed live consensus
observation in this package. Do not submit it as an already-live AIFOLD feature.

## Problem

Users often encounter a familiar project name or logo alongside an old token address,
the wrong network, or an unrelated claim/migration link. Traditional address comparison
does not resolve whether a current natural-language announcement links those exact entities.

## Contribution

An optional AIFOLD module submits an exact query to a GenLayer Intelligent Contract.
Validators independently fetch curated project statements and evaluate the relationship.
They agree on a bounded status and ground the leader's citations in independently fetched
documents. The resulting observation is tied to source-registry version, query and timestamp.

The application accepts a result only after the canonical transaction is finalized successfully,
the recipient/method/query are matched, and the same result is read from finalized state.
Pending, stale, conflicting and insufficient-evidence states are explicit. The feature never
labels a token safe and does not prove private-key control.

## Evidence to fill after Abacus staging/live integration

- Repository URL: https://github.com/eser07/aifold-origincheck-genlayer
- Public source commit: PENDING
- Live AIFOLD feature URL and Mini App route: PENDING ABACUS INTEGRATION
- GenLayer network / contract / deployment transaction: NOT DEPLOYED
- Finalized observation ID and transaction: NOT RUN
- Real consensus and regression test report: NOT RUN
- Preparation tests: see validation report; distinguish Node tests, schema simulation and direct VM tests.

## Review request after gates pass

Please assess the actual deployed integration and independently validated evidence flow as a
Builder contribution. We do not claim automatic points, monetary value, ownership verification,
or a guaranteed reward. AI-assisted code preparation and referenced official APIs are disclosed.
