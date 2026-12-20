# Post-snap zone handoff trace

This compares the shipped landmark matcher against the existing,
disabled-by-default joint matcher. The scout report is not used as a
proxy for assignments: the audit records the solver's actual reviews
inside the simulation, only while the QB remains live. The extra
worker diagnostics exist only in memory; the shipped worker and
browser are unchanged.

Two seeded 80-situation matrices cross Cover 2, Cover 3, Cover 4,
Tampa 2 and Cover 1 Robber with Cross, Mesh, Flood and Verticals,
both field orientations, occasional RB protection, and mixed
presentations. These are designed football controls, not tracked
NFL snaps. Test within-layer uniqueness, excluded man and specialty
roles, and width/depth eligibility, including each existing carry
allowance. A handoff is a receiver moving directly from one defender's
assignment to another within a layer, not a claim the two players
got there in time. Safety help and underneath coverage can coexist.
A one-review gap means the receiver disappears from that layer then
reappears one review later; a legitimate release beyond reach need
not reappear at all.

```sh
ZONE_THROW_MATRIX=1 node scripts/zone_handoff_trace_audit.cjs 603251 80
ZONE_THROW_MATRIX=1 node scripts/zone_handoff_trace_audit.cjs 710619 80
```

## Findings

Both arms respected all of those assignment invariants in 2,768
live review instants per arm. Neither exhibited a one-review gap
by the narrow definition above. No deep handoffs were triggered:
these routes and clocks do not qualify the deep crossing behavior.
The observed changes were concentrated underneath in Mesh.

| Seed | Baseline → joint handoffs | Cover 2 handoffs | Matched throw choices | Catch gains / losses | Pick gains / losses |
| --- | ---: | ---: | ---: | ---: | ---: |
| 603251 | 28 → 34 | 12 → 18 | 1,503 | 6 / 0 | 0 / 0 |
| 710619 | 29 → 36 | 15 → 21 | 1,503 | 0 / 1 | 3 / 0 |

The throws were evaluated at the same fixed release times and styles
while both paths were live. All changed outcomes were on Cover 2 Mesh
and outside the baseline clean-open-short group. The extra handoffs
made one sample easier to complete and the other more interception
prone. Handoff count is not an effectiveness or realism metric.

Decision: leave the current default alone. An actual targeted deep
crossing fixture should send a receiver across an adjacent deep-zone
boundary before the whistle, then check the safety and underneath
tracks as well as the nearest eligible catch window. Keep a straight
vertical and opposite-side flat as controls; do not make the full
joint matcher the default to close an unverified gap. V6.99.36 remains
live with no physics, controls, grades, or EPA changes.
