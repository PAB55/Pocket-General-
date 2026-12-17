# Off-target interception risk (shadow only)

The release forecast runs the intended trajectory. Actual passes can be
deflected sideways by the release accuracy branch. A forecast of exactly
zero is therefore not a guarantee of zero interception risk. Film Room,
Teach Tape and the grading reports now say "No pick modeled" for exact
zero and preserve "<1%" for a small positive estimate. This display change
does not change odds, outcome sampling, grades, or EPA arithmetic.

## Paired synthetic audit

Holdouts were two fixed scenario seeds over six coverages and up to four
release times. Each candidate used the same simulated throw, with the
baseline forecast compared to a fixed mixture of one on-target route and
four off-target paths. The off-target paths used both sides at the 25th and
75th percentiles of the simulator's existing miss-distance rule. The
existing probability of accurate location weighted the on-target path.
No model was fit to these holdouts; the outcome sample remained unchanged.

| Held-out world set | Throws | Actual picks | Picks with zero baseline risk | Off-target among those | Picks still at zero with mixture | Baseline → mixture Brier |
|---|---:|---:|---:|---:|---:|---|
| Red | 5,730 | 235 | 9 | 9 | 0 | .033930 → .033930 |
| Blue | 5,745 | 250 | 7 | 7 | 0 | .035401 → .035421 |

Log loss improved in both sets because actual picks were no longer assigned
exact zero. Paired whole-scenario resampling did not show a reliable
Brier improvement in either set; pressure Brier worsened in both. The
mixture assigned at least 1% to 261 previously-zero non-pick trials.
Extra Node compute was 48–51 ms at p95 for the full menu, before any
return simulations; that is not an iPhone latency measurement. **Do not
enable the mixture in live play.** It is not evidence of calibrated NFL
interception probabilities and does not validate using the changed odds
to rank the user's reads.

The complete result is in
[`data/benchmarks/miss-branch-risk-shadow.json`](../data/benchmarks/miss-branch-risk-shadow.json).
Reproduce locally with `node scripts/miss_branch_risk_audit.cjs`.
