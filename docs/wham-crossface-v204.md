# WHAM cross-face exchange V6.99.204

In the roster-initialized run audit some WHAM calls could not hand off even
without a pressure cutoff: the unbraked back passed the QB at a minimum
1.286177 yd separation, just outside the unchanged 1.25 yd reach.

For WHAM only, reuse the existing DUO fixed-point planning guard to brake
an otherwise unreachable cross-face approach. Neither reach, clock,
speed caps, scoring nor tackle odds are enlarged. Existing reachable
WHAMs retain their exact path. The newly recovered continuation uses the
existing swept body-separation solver across actual players, including
the kinematic noncarrier QB. This prevents passing through a defender
to reward a handoff that was previously unreachable.

Qualification: 96 development and 96 independent fresh roster-initialized
modeled WHAM calls, both directions. 14 and 17 previously unreachable
exchanges recovered, remaining 82 and 79 complete receipts identical.
576 other designed-run controls were identical. No new severe (<.35 yd)
actor pairs or invalid coordinates. Recovered gain mean 5.258 yd (10 of
31 negative), max rendered world step .186822 yd. This is a modeled
exchange qualification, not NFL tracking calibration or a guarantee of
rushing success. The prior candidate without the swept continuation
was withheld because it introduced severe overlaps.

Four frozen modeled roster fixtures are included in
`data/diagnostics/wham-crossface-v1.json` and tested by
`node scripts/wham_crossface_test.cjs` for physical reach, frame geometry,
and identical worker/browser-kernel outcomes. Worker parity and existing
DUO regression also passed. On the previously failing PHI roster-pinned
Coach call, old V6.99.203 refused to snap, V6.99.204 reaches the .50 s mesh;
actual standard and full weighted-team 3D produce the same 8-yard run,
EPA +1.516816, 100 continuation frames, Film Room and Next Snap.

Power Read/Zone Read outcome realism remains separate work. Native
iPhone graphics/pacing is not established by desktop mobile-sized tests.
