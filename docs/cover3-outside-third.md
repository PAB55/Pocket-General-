# Cover 3 preview: outside-third leverage

Reproduce with `node scripts/cover3_outside_third_audit.cjs`. The hook
recorded the defender's position, velocity, assigned receiver and desired
target during the unmodified simulation. Each of 288 instrumented probes
matched the shipping worker exactly. Each pair changed only the inside
receiver's route (shallow cross versus vertical near the hash); X ran
the same corner route, with the same lineup and release time. Of 144
lineups, 35 did not have an available throw at those release times.

Across 109 pairs and 303 matched deep throw options, the inside route
did not change outside-third assignment or any completion result.
Median absolute outside-third position shift was zero in both splits.
This rules out that particular clear-out as the explanation in these
fixtures, not clear-outs generally.

The outside-third defender was assigned X at release in 94 lineups.
In 68 he had less than a yard of depth cushion; in 65 of those, he had
been assigned X and aiming more than a yard ahead at both release and
a quarter second earlier. Median modeled target was 3.04 yards ahead,
but the defender was roughly level with X and already moving downfield
at 9.26–9.32 yd/s. Thus simply increasing that final target or
reassigning the receiver is not supported by this audit.

Next isolated experiment: test earlier depth during the outside
receiver's observed vertical stem, not earlier knowledge of the break.
Use unchanged short reads, no loss of clean open throws, and a second
set of formations/coverages before considering an opt-in change. This
was a synthetic geometry audit, not NFL calibration or a release.
