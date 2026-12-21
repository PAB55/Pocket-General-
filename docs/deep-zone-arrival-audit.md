# Physical deep-zone arrival, after a receiver is assigned

Simulation worker checked byte-for-byte against V6.99.39 main
`d938d8fae204`. This is an offline audit with no default or experimental
gameplay changes.

For 60 new fixtures per shell and both orientations, pair a diagonal
crossing against the same route continuing vertically. The deeper safety
review trace stays alive to the actual simulated pocket limit rather than
being clipped at 3.5 s. These are designed fixtures with a modeled 4.5–5.5 s
pocket parameter, not a claim about the frequency of long pockets.

Choose the receiving safety by the first recognized lateral boundary
crossing at depth >=8 yd. Follow the contiguous assignment backward to
its first review; then count throws only when the safety is carrying the
receiver at the last review by release. At the actual catch-attempt
frame, track that **same** defender's gap and whether another defender
is closer. Separate tips/picks before a direct attempt, off-target
balls and no attempts. Count an on-target, uncontacted direct attempt
as still wide when both the assigned safety and all other defenders are
>=4.5 yd away. These are geometry categories, not scouting grades.

Remove diagnostic fields and compare every probe receipt exactly against
the stock worker. The physical test is staged outside any browser or
production assets. A same-snap short flat target remains a
clean-pocket/open control in every arm, and the straight vertical must
not register a zone crossing.

```sh
node scripts/deep_zone_arrival_audit.cjs 610127 60
```

## Results

All 7,716 fixed choices on the crossing receiver and the same-snap flat
exactly matched the stock outcomes, probabilities and throw receipts,
including 2,202 clean-pocket open-flat choices. No straight vertical
registered a boundary crossing. Every crossing play in both shells
acquired its receiving safety in the first four possible reviews.
Cover 3 had 60/60 full review horizons; Cover 4 had 59/60, and the
remaining case nevertheless adopted the receiver before the horizon
ended. The earlier Cover 4 clipping does not establish a handoff bug.

| Crossing group | Assigned at release | On-target direct attempts with no tip/pick contact | Safety gap at acquisition (median) | At release (median) | At attempt (median) | Still wide of all defenders |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cover 3 | 624 | 528 | 10.56 yd | 6.33 yd | 7.70 yd | 489 / 528 |
| Cover 4 | 420 | 349 | 2.99 yd | 2.26 yd | 0.40 yd | 0 / 349 |

In the Cover 3 direct-attempt group, the assigned safety was nearest on
279/528 and reached within 4.5 yd on only 39/528. The paired median of
release gap minus attempt gap was -1.28 yd, versus +1.87 yd for Cover 4.
Both arms can assign the correct safety; the Cover 3 fixture isolates a
physical delivery problem that assignment counts alone conceal. The
two crossing paths and zone widths differ by design, so this is not a
fair comparison of overall shell performance. Neither scheme is fit to
real NFL results. Counterfactual throws on one snap are correlated.

Next: follow the same defender's stock movement direction before and
after QB release to isolate whether its space loss is already built
into the alignment/run-up or begins at the ball pursuit switch. Compare
a strictly limited alternative only if the source of the change is clear.
Preserve the other shell, straight vertical and clean-open flat controls.
