# Is the late Cover 3 safety caused by its post-release reaction?

Follow-up to the [deep-zone arrival audit](deep-zone-arrival-audit.md).
This deliberately diagnostic arm prevents only the already assigned
Cover 3 crossing defender from using its ball reaction on the selected
throw. It does not freeze the defender. The normal route-derived targets,
dynamics and contacts remain, as do every other defender's ball reactions.
It is not a proposed gameplay rule. Keep the simulation worker file and
production untouched.

Use a fresh seed with 48 fixtures per shell, two orientations, and the
same crossing/straight vertical controls, for four 48-fixture cells.
The first-crossing safety must be assigned by the release review before
treatment. The stock baseline and diagnostic baseline must match exactly.
Cover 4, straight verticals, and all non-target throws in the instrumented
probe are strict exact-match controls.

For each matched pair in which both throws have a direct, uncontacted,
on-target attempt, measure the same safety:
- assignment-to-release approach distance (positive means it closed);
- release-to-attempt gap increase in each arm (positive means it lost ground);
- route-only minus stock gap at the original stock catch-attempt time when
  the route-only arm still has that frame (positive means route-only was worse).

Do not extrapolate a missing frame when the alternate throw ended sooner.
Classify late versus nearer by the stock safety gap of 4.5 yd at attempt.
This is a stock-conditional mechanism split, not a performance benchmark.
Fixture outcomes are correlated modeled choices, not NFL evidence.

```sh
node scripts/deep_zone_route_only_audit.cjs 630751 48
```

## Findings

The paired worker receipts matched the stock simulation before treatment.
All 14,817 out-of-scope choices were then exact, including the other
receivers, the flat, Cover 4, and straight verticals. There were 483
eligible Cover 3 crossing throws, of which 412 were on-target,
uncontacted direct attempts in both arms with comparable frames.

| Stock gap at actual attempt | Paired direct attempts | Closed before release (median) | Gap grew in stock flight (median) | Gap grew in route-only flight (median) | Route-only minus stock gap at stock attempt (median) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Late, >=4.5 yd | 385 | 4.84 yd | +1.43 yd | +1.57 yd | 0.00 yd |
| Near, <4.5 yd | 27 | 2.52 yd | -3.57 yd | +0.80 yd | +4.64 yd |

At the same stock frame for late attempts, route-only was more than 0.10
yd farther 138 times and more than 0.10 yd closer 39 times. The median
was zero because some safeties were not selected for an in-flight
reaction at all. The baseline had reacted before the direct attempt
on 201 of 385 late cases and all 27 near cases. Removing the reaction
converted three near incompletions to completions without turning
any late throws into different results.

Reject the no-reaction option. The safety was already several yards
away when the throw left the hand, and stock flight decisions helped
rather than producing this late-arrival pattern. If proceeding, test
one pre-release hypothesis: a receiving third that already owns a
crossing threat uses the observed route direction to reduce short
lateral lag near its boundary, without abandoning its own depth or
other legitimate threats. Leave speed, the ball path, and post-release
reaction unchanged and require fresh no-regression controls.
