# Where the manual rollout pulls its short outlet

V6.99.31 is the runtime baseline. The prior test shortened the time
before the outlet recomputed its route, and made viable outlet windows
less common. This test observes the **first** chosen target instead of
making the receiver change direction more often.

The instrumented worker logs the first target, the receiver's current
position, the observed QB position, and the target's delayed-observation
defender clearance and lane distance. For every snap the instrumented
trajectory must exactly equal the uninstrumented trajectory. A receiver
is already outside when he is at least 10 yards toward the rollout
sideline from the center of the field. A material inward pull is a first
target at least four yards closer to the center than the receiver's
current position, measured along the field-width axis.

Test five fixed release clocks .35/.55/.70/.85/1.05 seconds after the
command; don't select windows by their realized outcome. The viable
check still requires a reachable 0–10-yard bullet/touch throw with 2.5+
yards of separation at arrival, estimated catch chance at least 60%,
and estimated interception risk no higher than 6%. These are internal
model comparison thresholds, not NFL-calibrated probabilities.

## Results

| Test | Outlet starts inside | Outlet starts outside | Outside outlet pulled in 4+ yards |
|---|---:|---:|---:|
| 108 synthetic rollout commands | 28/55 viable at least once | 52/53 viable at least once | 1, eventually viable |
| 25 browser-origin Daily Five setups | 15/21 viable at least once | 4/4 viable by 0.70s | 2, both viable by 0.70s |

The two large inward pulls in the Daily Five sample did not eliminate
the modeled short throw. All six scenarios with no qualifying outlet
started inside the 10-yard width threshold. The same association appears
in the synthetic sample, but the test does not establish causation: the
receiver's original route, coverage, and field position also differ.
All 133 traced trajectories matched their untouched runs exactly.

**Decision:** Don't add a blanket "stay wide" instruction. Next inspect
the six browser-origin inside cases and label the first failure for each
option (target depth, arrival reach, contest, or interception lane).
This can distinguish a receiver assignment problem from a throwing
lane that is correctly unavailable. Nothing was deployed.

```sh
python scripts/rollout_pressure_daily_inputs.py >/tmp/rollout-inputs.json
node scripts/rollout_first_outlet_trace.cjs /tmp/rollout-inputs.json
```
