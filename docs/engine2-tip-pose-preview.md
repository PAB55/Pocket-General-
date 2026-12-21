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
