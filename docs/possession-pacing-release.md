# V6.99.65: possession-transition playback pacing

Audit the browser's actual `visualFrame` and `visualQB` rather than the
worker's frame-export representation. Fixed-release selected-outcome fixtures
were played through the normal Daily Five entry point. They are targeted
continuity fixtures, not a representative NFL calibration sample.

V6.99.64 ten actual events: 5 completions, 3 incompletions, 2 interceptions.
No positional discontinuity at release/arrival at the 1-microsecond
sampling resolution: maximum measured two-sided distance under 0.000022 yd.
All seven catch/return continuation workers were ready at transition. Both
interceptions did have genuine momentum discontinuities: all 10 non-carrier
defenders ceased moving at possession, and offensive velocity jumps reached
8.9–9.4 yd/s. That is a separate return-model limitation, not a rendering
teleport. Do not hide it with invented blocking motion or tune return outcomes
without a dedicated matched experiment.

The focus Daily Five presentation jumped from live pace 1× to flight 1.15×,
then instantly to RAC/return 1.50× even when the world trajectory was smooth.
Use a deterministic smoothstep ramp over 0.18 simulated seconds for flight
and 0.45 for continuation; the arrival rate is exactly the preceding flight
rate. This retains the fast arcade resolution tempo while eliminating the
instantaneous speed change. Normal non-focus, Elite, Coach and campaign
presentation rates and live read clock are unchanged. Physics, positions,
worker, catch odds, scoring and EPA formulas are unchanged.

Qualify with actual matched Daily Five post-play receipts, including
completed catches, incompletions and interception returns. Ten matched 390px and five matched 320px browser events preserve physical
result, gain, timing and EPA. Actual 390px scores differed by one point on
one fixture; cross-width scores differed on two. Controlled reference-fallback
retest (three matched 390px events, including the differing fixture) matched
all three scores and full recorded outcomes exactly: 170, 191, 57.
The largest observed frame-to-frame pace step fell from 0.35× to 0.074×;
no rate jump across the recorded flight→RAC phase change.
Native iPhone performance is not established by these browser tests.
