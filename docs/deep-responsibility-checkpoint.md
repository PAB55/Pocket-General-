# Matched deep coverage responsibility checkpoint

This is a **read-only diagnostic**, not a change to gameplay. It addresses why the earlier top-leverage, Cover 2 exchange, seam-shade and post-release tests did not justify promoting a defense patch. The checkpoint gives a future change a concrete test of what a safety can see before asking whether it reduces the completion rate.

The same seed, alignment, receiver traits, rush, QB and call are replayed with three routes: sustained same-side twin verticals, a late inside curl off the same called stem, or an RB who leaks into the flat off the same called prefix. Everything but the named route is fixed. Production route physics may reveal a curl through deceleration before the player reaches the called waypoint; the reaction clock therefore starts at the **first actual positional divergence**, not the waypoint. It tests standard Cover 2, the existing opt-in coached Cover 2 overlay, and unmodified Cover 3. Both sides are mirrored.

The audit modifies only an in-memory Node module to observe assignments, final defender targets, recognized motion delays, existing drill events, and physical positions. The on-disk simulation worker and browser code are unmodified. Every available release/target/trajectory is compared to the uninstrumented worker in the same variant. This guards against logging changing an outcome but is not an A/B efficacy or NFL calibration claim. Read windows and coaching markers after pocket closure are excluded from the leverage and overlay counts; the underlying simulated trajectory can continue only for timing observations. Assignment labels are the engine's stored zone selection; the practice overlay may shade a different way without replacing those labels.

An outside corner is counted as in position to take the vertical only if at least 0.5 yd ahead and within 4 yd laterally of the outside receiver at that checkpoint. This is a deliberately simple physical diagnostic, not an NFL assignment requirement. A safety more than 8 yd lateral to the seam is descriptive; it does not imply that all capable cover defenders were absent.

```sh
node scripts/deep_responsibility_checkpoint_test.cjs
node scripts/deep_responsibility_checkpoint.cjs 12
node scripts/worker_parity_test.cjs
```

## Recorded result

Two seed sets, 12 lineups each: 216 simulated snap variants and 657 available release probes. All logged and unlogged outputs were identical, including at least 1,803 deep and 6,873 short throw candidates. The separate browser/worker parity suite passed (24 replay scenarios, 72 passes and 72 runs). Full result and representative positions: [benchmark JSON](../data/benchmarks/deep-responsibility-checkpoint.json).

| Matched fixture | Standard Cover 2 | Coached Cover 2 |
| --- | ---: | ---: |
| Twin verticals, completions at 30+ air yards | 163/226 | 154/226 |
| Twin verticals, picks at 30+ air yards | 2/226 | 2/226 |
| Twin verticals, safety at least 8 yd laterally from the seam | 34/49 observed checkpoints | 6/49 observed checkpoints |
| Twin verticals, outside corner ahead and within 4 yd of vertical | 0/49 | 0/49 |
| Late curl, completions at 30+ air yards | 108/149 | 107/149 |
| Arriving flat, completions at 30+ air yards | 163/226 | 163/226 |

The existing coached overlay recognized all 24 arriving-flat variants and none of the 24 twin-vertical flat controls. From the first physically differing route movement, median defender target divergence was 0.35 s for the curl and 0.58 s for the arriving flat. This measures observable position to final modeled target, not human recognition latency. The equivalent standard targets changed on the curl in 9/24 fixtures; in other cases the monitored same-side defenders simply were not assigned to the inside receiver.

**No promotion.** The drill reduced completions on this constructed twin-vertical look without adding picks, but differed on short throws too (273 → 265 completions on that look), did not lower deep completions with the arriving flat, and was not tested with CPU selection or NFL tracking in this checkpoint. More importantly, the same-side corner never had physical top leverage on the outside vertical in these snapshots. A rule that simply tells the safety to hand him the route is therefore not supported. A next candidate should build outside leverage earlier when the flat is genuinely absent, then yield when the now-observable flat arrives; evaluate physical leverage before any assignment change, mirror both sides, and require unchanged clean/short controls and improved CPU-selected deep results on separate holdouts.
