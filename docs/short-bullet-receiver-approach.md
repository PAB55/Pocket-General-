# Short bullet receiving approach · December 19
V6.99.30 remains the verified live baseline. This branch does not change runtime behavior.

The pass solver already leads a moving receiver. In the last 0.20 seconds the
targeted receiver can also steer up to 0.65 yards farther along the route.
In an isolated copy, remove only that second steer on the existing modeled
clean-pocket short/intermediate bullet gate. Preserve the ball launch and
path, through-speed setting, other throw types, rollout behavior, defender
movement model and catch/deflection odds formulas. A changed receiver
position can still change which physical contacts happen.

The 4,650 synthetic choices compared across two independent seed cohorts
included 4,342 exact out-of-scope controls and 308 eligible choices. The
candidate converted one incompletion with no net change in tightly contested
arrivals or picks in either cohort. On 291 paired catch attempts the average
reach grew ~0.005 yards; eliminating the extra steer did not consistently
improve short bullet arrival.

Across 25 browser-collected Daily Five pre-snap inputs (1,095 choices), the
candidate produced no outcome changes. The 989 out-of-scope controls were
exact; the 106 in-scope choices preserved both interceptions and every
prior clean completion, and did not reduce contested arrivals. Do not
deploy the narrower or broader receiver-side steering change based on
this evidence.

A separate, directly observable presentation gap remains: `eventPose`
only shows a receiver reaching for the ball on completions or picks,
despite the worker recording real receiver attempts on some incompletions.
Next, give the intended receiver a visible reach timed to the recorded
attempt, not a completion or possession pose. Exclude no-attempt placement
misses and defender-only touches. Match Film Room and live timing and keep
the original result, ball path, statistics and controls.

## Re-run
```sh
node scripts/short_bullet_receiver_approach.cjs
CHROMIUM_PATH=/path/to/chromium python scripts/short_zone_daily_inputs.py > /tmp/daily-receiver-inputs.json
node scripts/short_bullet_receiver_approach.cjs /tmp/daily-receiver-inputs.json
```
