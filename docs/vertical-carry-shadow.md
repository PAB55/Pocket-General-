# Deep coverage: keeping top leverage before the throw

**Decision: research only.** This is the first tested change in this round
that lowers long completions in both fixed-throw holdouts and retains the
predeclared clear windows. It does **not** lower completions when the CPU
picks its own throw, so it remains out of gameplay.

The candidate keeps an already assigned deep zone defender ahead of a
sustained vertical route in Cover 2, 3, or 4. The safety reads delayed
receiver movement inside his zone. It adds at most 3.4 yards to the target
depth without changing speed, leverage on the lateral axis, reaction time
or ball physics. It does not apply after a visible break, when the safety
is already beaten, in the short field, on rollouts, or in imported tracking
or practice drills. It is not a general safety-depth boost.

## Fixed-throw holdouts

The run used two disjoint sets of 144 synthetic snaps, six coverages and
four fixed release times. For each available throw, receiver, release,
placement, trajectory, intended depth and actual pocket contact were
held constant.

| 30+ air-yard throws | Attempts | Completions | Incompletions excluding picks | Picks |
| --- | ---: | ---: | ---: | ---: |
| Holdout A | 355 | 234 → 220 | 108 → 121 | 13 → 14 |
| Holdout B | 296 | 198 → 185 | 92 → 98 | 6 → 13 |
| Combined | 651 | 432 → 405 | 200 → 219 | 19 → 27 |

That is a 4.1 percentage-point decrease combined; 19 of the 27 net
completions removed became ordinary incompletions, not interceptions.
All 25 baseline beaten-coverage controls and 15 clear, centered catch
controls avoided a lost completion (small samples). Shorter-than-20-yard
completion drift was under 0.2 points in each set. All 6,330 unsupported
scheme throws and 270 flagged practice throws were identical.

Across 1,152 CPU decision probes, there were eight changes of target,
trajectory or release. At 30+ yards the attempted mix went from **72/109**
complete to **76/113**. That pass selection result does not validate a
broader balance improvement and cannot be compared to unmatched NFL rates.

## Where to investigate next

The read-only assignment audit compared the baseline simulation with itself
plus logging; all measured results matched before and after logging. On 36
CPU-selected 30+ yard throws, the nearest deep zone defender to the intended
catch point was assigned to a different receiver at release. Those throws
completed **27/36**, versus **34/60** when the nearest deep defender had the
target. In 33 of the 36 “other receiver” cases, the nearest safety was at
least eight yards away laterally. These bins are descriptive (they contain
different routes and looks); a player correctly stressing a defense should
still get rewarded. The next candidate should concern who carries a seam or
outside route when two players stress the same zone, not a blanket depth
increase.

## Exploratory Cover 2 handoff

A second, smaller test enabled the existing practice drill's dual-vertical
corner/safety handoff in ordinary Cover 2. Across 517 fixed deep throws,
completions moved only **338 → 335** and it lost 2 completion(s) in
the predeclared beaten-coverage controls. CPU-selected deep completions
were 50/66 → 51/71. This is not a candidate to promote. It suggests the
next handoff test should target the specific lateral assignment conflict,
rather than transplant the whole practice rule into general play.

Raw counts are in [`data/benchmarks/vertical-carry-shadow.json`](../data/benchmarks/vertical-carry-shadow.json).

## Reproduce

```sh
node scripts/vertical_carry_shadow_test.cjs
node scripts/vertical_carry_shadow_audit.cjs 144
node scripts/deep_assignment_audit.cjs 144
node scripts/vertical_carry_shadow_audit.cjs 72 --cloud
node scripts/worker_parity_test.cjs
```
