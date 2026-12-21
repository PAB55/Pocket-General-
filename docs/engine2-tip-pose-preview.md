# Recorded tip pose for the opt-in 3D players

V6.99.38 already gives the defender who tipped a pass a brief reach in
the standard renderer. This prototype sends that same recorded pose to
the 3D model. The renderer sees a single defender index and pose weight.
It moves only that player's right elbow and hand; hips, legs, orientation,
player coordinates, ball ownership and the authoritative football sprite
are untouched. The reach is absent under reduced motion. No new geometry
primitives are allocated, and the normal game does not load either
versioned preview asset without opting in.

## Checks

- `node scripts/engine2_live_preview_test.cjs` exercises both coverage
  defender and rusher, multiple weights, invalid evidence, untouched
  players, mesh face budget and no duplicate football.
- Mesh budget: 396 reference frames produced identical geometry.
  Indexed mesh: 132 existing reference frames retained exact expanded
  output and 22.7% fewer upload bytes than the expanded path. These are
  static mesh data checks, not device performance measurements.
- `scripts/engine2_tip_pose_touch_audit.py` drives matched Daily Five
  snaps in Chromium with either shared indexed or expanded 3D, checks
  the recorded frame and exact mesh actor and hand movement, reduced
  motion, and compares outcomes, grades, EPA, and passer rating. Set
  `AUDIT_INDEXED=1` for indexed, `AUDIT_WIDTH=390` or `320` and
  `AUDIT_DAY=17` or `14` for the matching fixture sequences.

No change to the simulation worker or default renderer. Keep the
prototype off production until the renderer checks and existing
iPhone acceptance gate are satisfied. This is not a mobile frame-rate
claim.

### Mixed Coach drive and failed preview

`python scripts/engine2_coach_fallback_touch_audit.py` uses touch-sized
Chromium (390 and 320 CSS pixels) and the same Coach drive in three arms:
standard renderer, indexed preview, and an injected 3D mesh build failure.
Wait for the defense's pre-snap shift to finish before each scripted
play so device pacing does not change the input alignment. Call Inside
Zone, then Stick from the pocket and Flood with a right rollout. The
pass input is pegged to the same simulation timestamp in all three arms.
Check the actual backend in live play and Teach Tape, parity on the
recorded play/yardage/timing, grades, EPA and passer rating, and rotation
through Cover 3, Cover 1 and Cover 2. The fault must occur exactly once;
the rest of the drive and review must use the standard renderer.

This is a 3D initialization/mesh-failure check, not a WebGL context-loss
test or physical iPhone qualification. These three scripted choices are
a renderer comparison, not evidence about tuned catch rates. The harness
does not change live or branch gameplay.
