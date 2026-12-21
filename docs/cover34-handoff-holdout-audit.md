# Held-out Cover 3 and Cover 4 boundary traces

Evaluate the existing greedy baseline and opt-in joint matcher, not a
new assignment rule. The worker on the research parent is byte-for-byte
the production V6.99.38 worker at main e11f1dd5. No production code was
changed. The instrumented review trace is an offline diagnostic.

Fresh seed 593803: 80 fixtures per shell, both orientations, varied
field position, defensive presentation, route-stem depth and crossing
width. Each fixture has a diagonal crossing, the same crossing with the
receiving-side outside vertical replaced by a shallow route, and a
matched straight-vertical control. Only score a crossing while the
pocket remains live, on the delayed positions consumed by the solver.
Assignments are distinct from physical arrival, which is measured from
the defender to the receiver at the first matching preserved review
(with a four-review maximum). This is simulated evidence, not calibrated
tracking data.

```sh
node scripts/cover34_handoff_holdout_audit.cjs 593803 80
```

| Default trace | Crossings per crossing arm | Assignment when observed | Mean receiver gap at matching review |
| --- | ---: | --- | ---: |
| Cover 3 | 73 | 63 early, 8 immediate, 2 other | 7.79 yd |
| Cover 4 | 44 | 20 retained then handed off; 24 truncated | 4.76 yd |

Clearing the receiving-side outside vertical did not change those
summary counts or mean gaps. Both straight-vertical controls recorded
zero crossings. All 24 unhanded Cover 4 traces ended with fewer than
four available reviews; these cannot support a failed-handoff claim.
All 73 acquired Cover 3 traces in each crossing arm still had at least
4.5 yd of physical gap at the matching review. Some receiving safeties
already carried the threat before crossing; their gap is sampled at the
first post-crossing review, not the instant they originally adopted it.

On 8,586 matched throws across the crossing receiver and the unchanged
flat, the joint matcher changed 14 catch/pick forecasts and four
interceptions to incompletions (two in each Cover 3 crossing arm), no
completions. None of 3,454 clean-open-short controls changed result.
Six crossing traces differed under joint matching, all Cover 3. The
matched revisions did not change release pressure, trajectory depth,
travel time, throw accuracy outcome, or pocket availability. Existing
coordinated zone, coverage responsibility and Cover 3 flight-preview
unit tests passed.

Do not promote the joint matcher. The useful next candidate is a
physical Cover 3 receiving-third path change, not an earlier assignment
label: before changing anything, trace time evolution from the first
review until the fixed throw's arrival with release-eligible timing.
Keep a deep outside vertical, flat, and untouched straight vertical as
controls. Cover 4 first needs additional uncensored review windows.
