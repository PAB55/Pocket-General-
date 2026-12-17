# Deep safety reach: rejected post-release experiment

**Decision: keep both variants offline.** The candidate code lives only in
audit scripts; the regular page and worker are unchanged.

The first variant lets a deep zone safety omitted from the engine’s original
reaction list take a reachable intercept line. The second also redirects a
safety already on the list, only after its ordinary reaction delay. The
safety reads two delayed samples of the ball’s actual flight and projects
where it becomes playable. It must have leverage at release, a plausible
view of the ball, and enough time under its existing speed and turning
limits. It cannot cut across the neighboring safety’s lane. We scoped both
changes to modeled standard pocket passes aimed at 30+ air yards. Neither
variant changes quarterback placement, defender catch radius, speed, or
interception odds.

## Matched results

Two disjoint scenario-seed sets, with six coverages and four release times.
Each comparison fixes the throw, QB placement, release, pressure, and
pre-release football state. The test required at least a three-point
absolute completion reduction in each set, with shorter throws identical
and clearly open, centered catch windows preserved.

| Variant | Deep throws | Times help took a new path | Completions | Interceptions |
| --- | ---: | ---: | ---: | ---: |
| Give omitted help a chance | 1,593 | 0 | 972 → 972 | 42 → 42 |
| Also redirect existing help | 1,593 | 73 | 972 → 969 | 42 → 40 |

All 17,052 attempts under 30 air yards were unchanged in both variants.
Redirecting help changed 16 results in total, including one of 18 clean
controls (open at release, open at the forecast catch, centered placement).
It did not improve the first seed set and reduced completions by just
0.34 percentage points in the second. The effect is too small to justify
the regressions. In these sampled situations, the existing reaction list
was not missing a reachable deep safety under the new model’s constraints.

The companion envelope check asks whether any declared deep zone defender
could reach *any* playable point on the actual ball path if given an
optimistic 12 yd/s from release, without recognition delay or acceleration.
It distinguishes no deep zone role from a deep zone defender physically
out of reach. It does not say that any defender in range will make the play,
or that a man defender cannot contest it. In 154 CPU-selected deep passes,
111 were completions. On 20 of the completions, the available deep zone
help was out of range even under that generous bound; eight had no deep
zone role. The other 83 completions had a deep zone defender within the
optimistic envelope. Pre-release alignment is a meaningful target, but not
the whole explanation: the next comparison should also time recognition
and turns for the safeties who are physically in range. Raw counts are in
[`data/benchmarks/safety-reach-shadow.json`](../data/benchmarks/safety-reach-shadow.json).

## Reproduce

```sh
node scripts/safety_reach_shadow_test.cjs
node scripts/safety_reach_shadow_audit.cjs 192
node scripts/safety_reach_shadow_audit.cjs 192 --allow-existing
node scripts/deep_help_range_audit.cjs
node scripts/worker_parity_test.cjs
```
