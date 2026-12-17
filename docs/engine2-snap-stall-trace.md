# Engine 2.0: trace the pauses at the snap

Two 390×844 Linux WebKit drives reproduced the largest gaps right after
the first live draw: 399 ms with a fixed-release test harness and 388 ms
with the synthetic playback clock holds removed. The preceding JavaScript
draw callbacks took about 5 ms. These gaps are not explained by the
measured player-mesh loop alone. The smaller rollout gaps did coincide
with a pending physics worker request; the startup ones did not show a
physics-worker completion or grade event within the gap.

Settings → Performance Diagnostics → Read Report now includes a bounded
recent sample of >50 ms continuous-phase gaps, each with backend, phase,
simulation time and JavaScript draw time recorded between frames.
Visibility/pause resets and transitions between phases/renderers are
not included. JavaScript draw time is not a measurement of GPU or
compositor work; no evidence here assigns the remaining time to one cause.
The telemetry stays on the device. No renderer default, timing policy,
physics result or score has been changed.

`node scripts/performance_diagnostics_test.cjs` verifies bounded
retention, attribution, phase handling and reset. The touch audit
`scripts/performance_stalls_touch_audit.py` checks the actual Read Report
and Reset controls at 320×658 and 390×844.
