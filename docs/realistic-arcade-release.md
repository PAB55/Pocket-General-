# Pocket General: realistic-arcade release checklist

Keep the game on the regular GitHub Pages URL. Use separate branches for
unvalidated movement or defensive changes. Run local tests instead of paid
GitHub Actions. Do not move unqualified 3D into the default game.

| Priority | Acceptance |
| --- | --- |
| Continuous QB input | **Live.** Direct release timing outside standard Daily Five, visible center exchange, buffered early inputs, retargeting and sacks verified. Continuous Focus has direct left/right rolls and step-up with fixed throw controls; six browser snaps verified the chosen motion and Film Room EPA at two touch sizes. |
| Game flow after the whistle | **Next.** Benchmark a full drive at 320×658 and 390×844 with controls visible. In Continuous Focus, make outcome and next snap immediately apparent; keep EPA and Film Room available without forcing a readout or moving the field during live play. |
| Multiple snaps and coverage | Then run a full rotation and a multi-snap drive with motion, an audible, movement, a pass and game-clock progression. Compare labels with what defenders actually do; prioritize a reproducible learner-facing problem rather than boosting aggregate INT or drop rates. |
| Mobile render smoothness | Measure where a stall occurs (snap, live read, flight, catch, render) and fix the highest measured bottleneck. Report software Chromium separately from physical Safari. Test All-22 and Helmet Cam. |
| Engine 2.0 defaults | Keep optional until a real iPhone Safari pass and run replay/interactive parity and acceptable frame pacing. If this is the only open gate, pause automatic work and ask once for that specific test. |

This workstream is release-focused, not a promise of 24/7 execution or a
claim that all football physics are NFL-calibrated. Keep standard Daily
Five/Elite, regular saves, and the verified recorded EPA and Film Room
shaping intact. Stop the ongoing task when the named release gates pass or
when the remaining gates genuinely require external evidence.
