# Cover 2: reversible seam shade, not an assignment swap

**Decision: research only.** The live gameplay tree is not changed by
the candidate. See the [scheme status](coaching-scheme-status.md) for the
different roles of authored coverage, play-call training and defender
assignments.

The corner keeps his existing assignment. When two current same-side
vertical stems are visible, the safety can lean toward the seam without
abandoning his half. The shadow adjustment is capped at 2.65 yards
laterally and 1.15 yards in depth. It uses delayed receiver motion and
current corner/safety positions. A visible flat, curled stem or lateral
break cancels it. There is no new defender speed, no future trajectory
used to pick a target, and no change to catching or interception
mechanics. Practice drills, short field, tracked plays, and non-Cover-2
schemes don't use it.

Two fresh sets of twin verticals, floods, curl controls and mixed concepts
were tested. Fixed probes hold release frame, receiver, trajectory, intended
depth, placement and pocket contact identical. CPU selectors are tested
separately, not assumed to pick the same throws.

| Twin verticals, 30+ air yards | Throws | Completions | Interceptions |
| --- | ---: | ---: | ---: |
| Fresh set A | 341 | 264 → 261 | 1 → 1 |
| Fresh set B | 337 | 239 → 238 | 1 → 3 |
| Combined | 678 | 503 → 499 | 2 → 4 |

The candidate preserved completions in all 27 predeclared clearly open
deep windows. Across the flat and curl controls, 28 individual fixed
outcomes still changed. The 30+ completion reduction was under one
percentage point in both sets, below the predeclared 2.5-point target.
The CPU-selected result was effectively unchanged: 26/32 to 25/31.
Unsupported coverage and flagged practice controls were identical. No
reason to promote the shade or tune interception rates globally.

The useful next step is a designed coaching checkpoint with a known
responsibility for each player and actual replayable observations:
compare the same play with the same first two stems when one receiver
curls, a flat arrives, or both really continue. This can validate
recognition and release rules before any learned call-selection policy
is asked to use them. The current training is not an end-to-end model
of those responsibilities.

[Raw audit](../data/benchmarks/reversible-seam-shade-shadow.json).

```sh
node scripts/reversible_seam_shade_shadow_test.cjs
node scripts/conditioned_cloud_exchange_audit.cjs --seam-shade
node scripts/trained_coverage_prior_test.cjs
node scripts/franchise_adaptive_coverage_test.cjs
node scripts/worker_parity_test.cjs
```
