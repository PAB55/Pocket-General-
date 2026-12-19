# Engine 2.0 release checkpoint · December 16, 2026 ET

**Next release:** qualify the regular game's optional All-22 3D players, then decide whether to expand it. No calendar launch date was committed. This is the sequence of acceptance gates, not a claim the release is on time.

| Roadmap | Current evidence | Still required |
| --- | --- | --- |
| 1–5: physics, renderer, clocks, possession, locomotion | Lab proofs and deterministic regression suites | Preserve those invariants in the main game |
| 6: rushing and contact | Regular-game opt-in handoff reach, ball tuck, block facing and tackle poses; Inside Zone, Outside Zone, Power and Counter in both directions | Physical iPhone play and replay acceptance before expanding the default |
| 7: biomechanics | Articulated joint poses; not a finished motion system | Validate contacts and player silhouettes at playing speed |
| 8: 4K and dynamic cameras | Regular game's paused 4K and lab cameras are separate | Integrated camera/visual qualification; do not render live mobile gameplay at 4K |
| 9: regular-game integration | Opt-in 3D All-22 players use the regular game's real snapshots, touch targets and ball; browser rushing, review and WebGL fallback qualified | Broader physical-device pass, rollout and run parity |
| 10: mobile qualification | Phone-sized desktop Chromium is a functional test only | Real iPhone Safari tests and comparison with the current renderer; no default rollout before sign-off |

## Preview and fallback

Add `?engine2=1` to the Pocket General URL and use the Broadcast All-22 field with the standard GPU renderer. The preview replaces the player bodies only. It receives the existing game positions and poses and uses the existing ball, receiver controls, statistics and grading. Read View, Helmet Cam, Canvas Compatibility and paused 4K still use their existing renderers. Without the query flag the preview modules are not loaded. Remove the flag to revert.

## Regular-game rushing verification · December 17, 2026 ET

The regular-game bridge now gives the QB and RB handoff poses at the existing mesh,
carries possession into the runner's body pose, and uses the existing resolved
contact selection for the defender pose. The ordinary game still draws the only
football. Nothing here changes where or when a runner, blocker, or defender moves.
The packed 3D path is used only for the optional Broadcast All-22 preview.

In touch-enabled Chromium with software WebGL, test Inside Zone, Outside Zone,
Power and Counter both ways at 390×844 and 320×658: 16 regular-game handoffs.
Assert one snap, one rushing attempt, zero pass attempts, matching rushing yards,
handoff/tuck/tackle frames, no second ball, and valid recorded EPA. Open the
rushing report from the actual Film Room. Force a WebGL context loss during one
more run at each size: the regular renderer must finish and credit the same play
exactly once. This does not replace physical-device qualification.

Local regressions: `node scripts/engine2_live_preview_test.cjs`,
`node scripts/engine2_contact_pose_test.cjs`,
`node scripts/engine2_possession_pose_test.cjs`, and
`node scripts/worker_parity_test.cjs`. The packing benchmark compared 80
identical frames with 1,079,502 unchanged vertices; median run mesh generation
plus vertex packing dropped from 4.63 ms to 2.56 ms on the test computer, not
an iPhone frame-rate measurement.

## Order of work

1. **Functional:** verify touch targets, all 15 throw alternatives, and identical outcomes at matched release frames. Confirm the regular renderer works with WebGL off and after context loss. Keep the preview opt-in.
2. **Device:** on a physical iPhone in Safari, play ten matched snaps per renderer, including a rollout, handoff and Film Room replay. Review tap-to-first-frame time, p95 frame interval, stalls over 50 ms and finish/next-snap behavior. Proposed gate: no stuck controls, no outcome drift, p95 below 33 ms in active play, and no materially worse stutter than the current renderer. Record the phone, OS and preset; this gate is not closed by software WebGL.
3. **Release:** only after the above passes, consider widening the preview. No new lab feature is on this release's critical path. Treat broader incompletion calibration as a separate gameplay workstream; keep the narrowly tested clean-pocket fix, and evaluate pressure, rollout and depth independently before changing their outcomes.

QB Dimes reference review (one guided snap): the recommended receiver was the fourth read (Z comeback against Cover 3). It showed why it worked on the break and compared first-down and interception odds across alternative throws. Use that as a feedback benchmark, not as evidence about NFL outcome rates or a reason to replace the engine.

## Reciprocal line contact candidate · December 19 ET

Research flag: `?drive3d=1&engine2contact=paired` in this checkout only.
The candidate keeps an All-22 3D block pose only when the nearby
offensive and defensive linemen point to one another; a resolved
tackle or possession pose takes precedence. Both bodies share one
distance-based weight. This uses existing display proximity, not
charted responsibilities, and is not a pass-protection or double-team
simulation change.

`node scripts/engine2_paired_blocks_test.cjs` exercised 16 resolved
runs (four concepts, both directions, two seeds), 1,784 sampled
frames, and 80 generated meshes. It retained 6,586 paired frame
contacts and removed 1,674 one-sided pose signals. Player positions,
locomotion inputs, possession, and the single authoritative ball
were unchanged. Existing contact, motion and preview suites passed.

Do not promote from these counts alone. Shared-surface 3D next needs
a foreground browser drive against the old preview at both touch
sizes: check that one-sided contact is less distracting without
losing the look of genuine help blocks, that the standard renderer
and replay remain intact, and that pacing does not regress.
Physical iPhone qualification is still separate.

### Shared-surface browser drive match · December 19, 1:42 a.m. ET

`CHROMIUM_PATH=/path/to/chromium python scripts/engine2_paired_blocks_touch_audit.py`
ran the old and candidate 3D previews at 390×844 and 320×658 using
software WebGL. The experiment changed only the paired-contact flag;
arm order was reversed at the smaller width. Four consecutive snaps
matched at both sizes: Inside Zone +1, pocket pass +13, right-roll pass
+15, and sack −7. Release times (0.98 s), recorded EPA, passer rating
(118.8 after the passes), snap counts, and saved values matched.
Teach Tape opened the advanced Film Room after both completions and
returned to the grade with the same record.

| 3D viewport | p95 active callbacks old → paired | Gaps >50 ms | One-sided poses during handoff |
| --- | ---: | ---: | ---: |
| 390×844 | 41.8 → 37.8 ms | 13/497 → 9/484 | 9 → 0 |
| 320×658 | 31.6 → 32.1 ms | 4/555 → 5/535 | 12 → 0 |

These were single foreground drives per arm, not evidence of a speedup.
Pose counts reflect different sampled frames, not exact pair counts.
The test verifies rendered pose inputs and interaction, not whether
actual help blocks look convincing or how an iPhone will pace. Keep
the branch isolated. Next, inspect matched same-time run/film frames
and verify temporary WebGL loss for the new flag before preview promotion.

### Context-loss and visual check · December 19, 2:41 a.m. ET

Run `CHROMIUM_PATH=/path/to/chromium python scripts/engine2_paired_blocks_visual_audit.py`
on the research branch (screenshots are local; optional `AUDIT_DIR`).
At both touch sizes, intentionally lost the shared WebGL context
during the candidate's active Inside Zone handoff. Canvas All-22 took
over, credited the run once, allowed the next snap and a 13-yard
completion, and kept Film Room usable. The paired 3D, old 3D, and
fallback arms matched outcomes, EPA, 118.8 rating after the pass, snap
counts, and saved values. Context restoration is not claimed; Canvas
remained active through this page session.

Six matched frames across both viewport widths at 0.60, 0.80 and
1.00 s each showed five reciprocal block pairs in both 3D versions.
Those fixed-time screenshots were generated from the saved run through
the live-pose draw path, not a replay-rate or motion-quality measure.
They do not show a perceptible improvement on those common contact
frames. The prior moving audit detected occasional one-sided poses,
but without a perceptible gain established, keep this off the live
preview. No default rendering or football change. Rather than promote
from pose counts, prioritize a clearer visual or coaching improvement.
