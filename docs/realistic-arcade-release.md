# Pocket General: realistic-arcade release checklist

Keep the game on the regular GitHub Pages URL. Use separate branches for
unvalidated movement or defensive changes. Run local tests instead of paid
GitHub Actions. Do not move unqualified 3D into the default game.

| Priority | Acceptance |
| --- | --- |
| Continuous QB input | **Live.** Direct release timing outside standard Daily Five, visible center exchange, buffered early inputs, retargeting and sacks verified. Continuous Focus has direct left/right rolls and step-up with fixed throw controls; six browser snaps verified the chosen motion and Film Room EPA at two touch sizes. |
| Game flow after the whistle | **Implemented and checked in two touch viewports.** Continuous Focus shows the recorded result, EPA and Next Snap/Results in a compact bottom dock. Before the change, Next Snap began about 332–419 px below the viewport; it is now visible without an automatic scroll. Teach Tape and Film Room exit back to the dock; Freeze, Daily Five and Full controls retain their original layout. |
| Multiple snaps and coverage | Verified 18 rotating Cover 1, 2 and 3 reps with the new controls and a drive playing motion, an audible and a throw with the game clock advancing. Still compare observed post-snap defender handoffs to the coached responsibilities. |
| Mobile render smoothness | Profiled both cameras. Removed duplicate mesh work in Helmet Cam; see [pacing evidence](helmet-mobile-pacing.md). Immediate snaps can reuse an exact unchanged timeline; see [startup evidence](snap-startup-pacing.md). Animated shifts now reuse fixed landmarks without changing trajectories. Small-screen Helmet Cam stalls and physical iPhone pacing still need separate verification. |
| Engine 2.0 defaults | Keep optional until a real iPhone Safari pass and run replay/interactive parity and acceptable frame pacing. If this is the only open gate, pause automatic work and ask once for that specific test. |

This workstream is release-focused, not a promise of 24/7 execution or a
claim that all football physics are NFL-calibrated. Keep standard Daily
Five/Elite, regular saves, and the verified recorded EPA and Film Room
shaping intact. Stop the ongoing task when the named release gates pass or
when the remaining gates genuinely require external evidence.

Post-whistle regressions: `node scripts/post_play_dock_test.cjs` covers campaign summaries, result and EPA text, and exclusion of other modes. Touch tests at 390×844 and 320×658 check that Next Snap is visible before scrolling, the dock does not overlap film and disappears on the next snap, and standard Daily Five remains unchanged.
