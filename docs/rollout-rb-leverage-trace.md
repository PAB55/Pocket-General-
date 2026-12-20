# Early running-back outlet: route and defender trace

Follow-up to the matched platform audit. Keep V6.99.36's worker and
resolver unchanged; observe the models in memory only. The analytical
unit is still the same receiver, pass type, command and release time.
Keep both releases available with .50 yards maximum difference in
effective rusher distance, .75 in receiver gap, and 1.5 in air depth.
Each path must be clean (effective rusher gap at least 2.2 yards) and
open at release (receiver gap at least 3.0 yards; intended pass 0–18 yd).
The same command time is tested toward either side, not chosen after
seeing the outcome. The browser-origin control dates are distinct from
those where the original four picks were found.

Trace the nearest defender at the **nominal direct catch attempt** back
to release; that defender need not be the closest at release or the
defender who actually intercepted the resolved throw. Record both
receiver and defender coordinates; lateral leverage is the difference
toward the rollout sideline. A zero signed leverage for the pocket arm
does not represent a real lateral measurement because the QB has no
rollout side. The trace does not identify a coverage assignment. An
off-target throw may never follow its nominal lane. Treat all choice
counts as correlated tests, not player percentages.

Reproduction: collect asset-settled inputs with the instructions in
[the paired platform audit](rollout-matched-platform.md). Capture Dec
7–13 (original sample) and Dec 14–20 (date controls) separately.
`node scripts/rollout_rb_leverage_trace.cjs /tmp/known.json /tmp/control.json`
compares its instrumented rendering-independent outcomes to the
unmodified worker. The live page and worker matched V6.99.36 exactly.

## Results

Both browser collections had 35 presnap situations and passed parity.
Counts below are additional rollout interceptions versus the same
pocket throw, in matched-geometry cases. The two rollout sides can
inspect the same situations and are not independent evidence.

| Early (.25 s) matched throws | Dec 7–13 | Dec 14–20 |
| --- | ---: | ---: |
| RB, man-like, original direction | 4 / 23 | 2 / 8 |
| RB, man-like, opposite direction | 2 / 13 | 0 / 5 |
| RB, other looks, both directions | 0 / 58 | 0 / 29 |
| Other receivers, all looks and both directions | 0 / 44 | 0 / 53 |

No late (.55 s) matched group added an interception in these two
browser samples. Of the eight early RB interceptions, six carried the
scramble **cross** assignment, not the outlet assignment. Seven
were on target. The rollout's nominal catch-point gap was 0.62–2.45
yards. The .25 s release is earlier than the assigned cross break for
the RB. Calling all eight "outlet routes" would incorrectly imply that
the RB had already made the early outlet break.

In the fresh PIVOT Cover 1 case at 1.80 s, the nearest arrival defender
was the same one in both arms. That defender was 3.31 yards from the RB
at release; the nominal touch pass catch-point gap was 3.61 yards from
the pocket but 0.62 on the rollout. Relative lateral separation on
the rollout went from 3.24 yards toward the sideline to nearly zero.
Both early added PIVOT picks are alternatives from the same snap.
One earlier QUICK OUT interception was actually off target, so this
nominal leverage trace cannot explain which defender caught it.

A 24-scenario synthetic smoke check also produced two early additions
outside the man-like group, one on an RB assigned comeback and one
off-target to a different receiver. The browser pattern is not a
universal rule. Don't alter the scramble outlet anchor or add a
catch/pick bonus from these counts. Next look for a concrete heading
or pursuit discontinuity at the rollout route break before trying a
change to the live mechanics.
