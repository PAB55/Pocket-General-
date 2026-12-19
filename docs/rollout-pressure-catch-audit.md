# Rollout pass realism: pressure and release direction

Baseline: live V6.99.31, `a1781d6e817a`. These are fixed-input
engine comparisons, not player stats or measured NFL accuracy.

## Should QB pressure still reduce a routine catch?

Once a ball is accurately placed, a clean two-hand arrival should not be
penalized twice for the QB's release. The model already treats release
accuracy and receiver catch difficulty separately, but the existing
short-pass routine catch floor requires 2.5 yards of pocket space.
We trialed applying that same floor to a manual rollout when the receiver
was open at release and the actual ball still arrived within a normal
two-hand window. The narrower intervention additionally required the
existing protection logic to confirm a blocker screened the nearby rusher.
Neither intervention touched ball placement, contact, throwing lanes,
timing, deep passes, pocket throws, or step-ups.

On three fixed synthetic sets (17,205 valid matched throw choices) and
25 Daily Five setups captured in a mobile-width Chromium browser (2,220
valid modeled choices after replaying the same release commands), neither
intervention changed **any** catch forecast, interception risk, or outcome.
Across both datasets there were 1,140 rollout choices with a rusher within
2.5 yards (450 screened by the model); none had a genuinely routine
on-target arrival under this test's geometry. Clean rollouts did have 620
routine arrivals, with 22 drops. These are counts of correlated choices
off the same snaps, not independent throws or drop-rate estimates.

**Decision:** Do not change the routine-catch gate for pressure. Changing
this gate did not explain or fix the observed problem. The next hypothesis
examines placement, not the receiver's hands.

## Should a QB moving toward the throw lose less release accuracy?

The live placement formula charges for movement speed, not direction. A
second research trial halved only that movement cost for clean, short
(0–12 yards), open-at-release throw windows when the QB's observed
pre-release motion pointed substantially toward the target. No change on
lobs, deep throws, tight windows, pressured releases, pocket throws, or
easier difficulty. This is a physical hypothesis, not a calibrated rule.

Of 10,785 synthetic choices, only 16 qualified; of 1,860 modeled choices
from the same 25 browser-origin setups, 64 qualified. The model gave those
throws 3 percentage points more release accuracy, but the fixed draws
produced **no difference in completions, off-target throws, or picks** in
either sample. The other 12,565 choices were exactly unchanged. No change
was made to the live game.

Next test how the rollout outlet comes open, separating route availability
and pressure from ball-placement misses; do not tune a global accuracy
slider. Reproduce the two comparisons with:
```sh
python scripts/rollout_pressure_daily_inputs.py > /tmp/rollout-inputs.json
node scripts/rollout_pressure_catch_audit.cjs /tmp/rollout-inputs.json
node scripts/rollout_pressure_catch_audit.cjs --broad /tmp/rollout-inputs.json
node scripts/rollout_aligned_release_audit.cjs /tmp/rollout-inputs.json
```
