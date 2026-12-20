# Does the early RB rollout break cause a movement jump?

Branch-only follow-up to [the route and leverage trace](rollout-rb-leverage-trace.md).
On the same two 35-snap Daily Five collections (Dec 7–13 and Dec 14–20),
use the planted pocket and preassigned manual rollout direction, fixed
release clocks, and identical receiver and trajectory. Keep the same
clean/open/short matching thresholds. Compare every matched branch, not
only interceptions. The worker is unchanged; the audit adds position
diagnostics in a separate in-memory copy and asserts outcome parity.

Track the intended receiver and the nearest defender at the nominal
catch attempt. Use the nine pre-release frames plus the nominal flight
through the direct catch attempt. When there is no direct attempt, use
at most the first 25 nominal flight frames and the closest defender at
release. Report maximum speed, frame-to-frame acceleration, and heading
change between two moving steps (both at least 2 yd/s), plus acceleration
at the release seam separately from later flight. Compare with staying in
the pocket. An abrupt target or assignment change need not imply a
position jump; these metrics measure the positions actually simulated.

Run the collector described in the earlier audit, then:
`node scripts/rollout_break_continuity_audit.cjs /tmp/known.json /tmp/control.json`.
This is an engine trajectory check, not evidence about frame pacing on a
physical phone or about NFL coverage accuracy.

## Results

Across 70 browser-origin snaps there were 168 matched choices, 31
of them early (.25 s) RB throws against man-like looks. They reproduced
the four original and two fresh-cohort added interceptions in the
fixed-direction comparison. No physical jump was evident in those
six examples:

- RB acceleration peaked at 18 yd/s² across release and 23 yd/s²
  during nominal flight, the same maxima as the matched pocket arms
  in the two early RB/man-like groups.
- The nominal arrival defender's maximum observed speed in the six
  was under 10.0 yd/s, acceleration at most 20.8 yd/s², and one-frame
  turn at most 5.3° while moving. The RB's largest single-frame turn
  was 8.2°. Turning a few degrees every frame still changes the run
  direction substantially across the flight.
- The trace does not validate assignments or reaction choices against
  NFL tracking. For the off-target pick it describes the nominal
  rather than realized flight.

The hand-checkable PIVOT example stays at 19.0 yd/s² defender peak
acceleration on the touch pass even though the nominal arrival gap
shrinks from 3.61 yd in the pocket to 0.62 yd on the rollout. This
supports a closing window rather than a defender teleport for the
tested throws. Do not alter the rollout movement or catch/pick
odds based on this trace. Put any future rollout-specific changes
behind a reproducible route or assignment error. The next independent
gameplay gate is to test whether post-snap zone handoffs match the
intended coverage responsibilities.
