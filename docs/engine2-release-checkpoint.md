# Engine 2.0 release checkpoint · December 16, 2026 ET

**Next release:** qualify the regular game's optional All-22 3D players, then decide whether to expand it. No calendar launch date was committed. This is the sequence of acceptance gates, not a claim the release is on time.

| Roadmap | Current evidence | Still required |
| --- | --- | --- |
| 1–5: physics, renderer, clocks, possession, locomotion | Lab proofs and deterministic regression suites | Preserve those invariants in the main game |
| 6: rushing and contact | Four physical run calls and recorded contact in the lab | Verify regular-game handoffs, carries and tackles in the new renderer |
| 7: biomechanics | Articulated joint poses; not a finished motion system | Validate contacts and player silhouettes at playing speed |
| 8: 4K and dynamic cameras | Regular game's paused 4K and lab cameras are separate | Integrated camera/visual qualification; do not render live mobile gameplay at 4K |
| 9: regular-game integration | Opt-in 3D All-22 players use the regular game's real snapshots, touch targets and ball | Pass, handoff, scramble and Film Room coverage; fallback parity; no duplicate possessions |
| 10: mobile qualification | Phone-sized desktop Chromium is a functional test only | Real iPhone Safari tests and comparison with the current renderer; no default rollout before sign-off |

## Preview and fallback

Add `?engine2=1` to the Pocket General URL and use the Broadcast All-22 field with the standard GPU renderer. The preview replaces the player bodies only. It receives the existing game positions and poses and uses the existing ball, receiver controls, statistics and grading. Read View, Helmet Cam, Canvas Compatibility and paused 4K still use their existing renderers. Without the query flag the preview modules are not loaded. Remove the flag to revert.

## Order of work

1. **Functional:** verify touch targets, all 15 throw alternatives, and identical outcomes at matched release frames. Confirm the regular renderer works with WebGL off and after context loss. Keep the preview opt-in.
2. **Device:** on a physical iPhone in Safari, play ten matched snaps per renderer, including a rollout, handoff and Film Room replay. Review tap-to-first-frame time, p95 frame interval, stalls over 50 ms and finish/next-snap behavior. Proposed gate: no stuck controls, no outcome drift, p95 below 33 ms in active play, and no materially worse stutter than the current renderer. Record the phone, OS and preset; this gate is not closed by software WebGL.
3. **Release:** only after the above passes, consider widening the preview. No new lab feature is on this release's critical path. Treat broader incompletion calibration as a separate gameplay workstream; keep the narrowly tested clean-pocket fix, and evaluate pressure, rollout and depth independently before changing their outcomes.

QB Dimes reference review (one guided snap): the recommended receiver was the fourth read (Z comeback against Cover 3). It showed why it worked on the break and compared first-down and interception odds across alternative throws. Use that as a feedback benchmark, not as evidence about NFL outcome rates or a reason to replace the engine.
