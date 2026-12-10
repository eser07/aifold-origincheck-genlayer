# Preparation results

These results describe the development package, not the live AIFOLD application.
The contract source hash in each report is the same source checked by the real Studio schema/constructor simulation.

| Check | Result | What it establishes |
|---|---|---|
| Node tests | 24 passed | Request binding, SDK codec, finality/error guards, idempotency, auth boundary and loopback demo |
| TypeScript | Passed | React component type-checks against the pinned toolchain |
| Host Python policy tests | 7 passed | Actual policy helper functions reject fabricated excerpts and malformed outputs |
| genvm-linter 0.11.1rc2 | Passed | AST lint and SDK-semantic contract load for the pinned runner |
| Real Studio schema + constructor | Passed, chain 61999 | The target service accepts the pin/API and constructor; no state-changing transaction sent |
| Direct contract tests | BLOCKED | Upstream Windows fixture unlinks an open temporary file; all six stop before contract execution |
| Independent network consensus | NOT RUN | Requires a separate staging deployment and real observations |
| Abacus site / Mini App integration | NOT APPLIED | The host source code must be integrated by Abacus |

The direct loader was not patched and Windows security settings were not weakened.
Run the included direct tests unchanged on Linux before release. They include validator replay
with a changed source and a different independently derived finding.

No points, successful deployment, live verification or production readiness is claimed by these checks.
