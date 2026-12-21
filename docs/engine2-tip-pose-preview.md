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

### In-flight 3D fallback and diagnostics

The opt-in Coach drive now shows a persistent, accessible fallback notice
when the 3D assets fail to load, the mesh fails, or the shared WebGL
surface becomes permanently unavailable. The notice does not restart
the snap or change the requested renderer preference. Healthy preview
and the ordinary renderer retain their existing status.

The touch audit also injects a mesh exception and loses the real WebGL
context through `WEBGL_lose_context` during the second snap's live ball
flight, after verifying that the first snap used indexed 3D. A mesh
failure recovers with WebGL players and field; a shared WebGL context
loss recovers with Canvas All-22. The test checks the recorded snap,
Teach Tape, the next rollout snap, and the actual renderer used.
This is a software-rendered browser test, not physical iPhone evidence
or a basis for enabling the preview by default.

### Presentation continuity on the fault frame

On the earlier fallback build, the same instant in flight rendered a
nominal ball radius of 4.7 before either injected fault and 3.1 after it
(a 34% drop), with contrast switched off. The recorded football position
was unchanged. The renderer now keeps the already-active preview
presentation for that snap and its Film review, even when player bodies
fallback; it resets those presentation settings at the next snap.
Reduced motion, Helmet Cam, and Read View remain independent.

The audit captures the painted ball properties and the camera window
immediately before failure and redraws that exact same simulation time
after failure. It compares coordinates, radius, angle, contrast and
camera window without judging by a screenshot or conflating frame-time
motion with fallback. Test the repeatable fixtures at 390px and at
320px with reduced motion. This is a renderer presentation check, not
a device performance or pixel-identical raster claim.

```sh
PG_RENDERERS=standard,mid-mesh,mid-context python scripts/engine2_coach_fallback_touch_audit.py 390
PG_REDUCED=1 PG_RENDERERS=standard,mid-mesh,mid-context python scripts/engine2_coach_fallback_touch_audit.py 320
```

### Linux WebKit cross-check

At 390 CSS pixels in touch-sized Linux WebKit (Playwright WebKit 26.5),
the healthy preview used actual indexed 3D, not the fallback. Across the
standard renderer, healthy indexed 3D, forced mid-flight mesh failure
and forced WebGL unavailability (12 matched snaps), the three-play
Coach sequence and Film receipts matched. The mesh exception switched
to WebGL sprites with exact same-frame ball position, radius, contrast,
angle and camera projection. When WebGL was denied at startup, all
three plays and Film ran with the Canvas All-22 renderer and the preview
notice appeared. Independent WebKit and Chromium standard baseline
receipts matched exactly on seed, outcome, yards, release, EPA, grade
and passer rating. This does not simulate iPhone hardware, browser
compositing performance, or a mid-flight WebKit context loss.

```sh
python -m playwright install webkit
PG_BROWSER=webkit PG_RENDERERS=standard,indexed,mid-mesh,no-gpu \
python scripts/engine2_coach_fallback_touch_audit.py 390
```

### Qualify a matched drive without opening developer tools

The collapsed **Drive pacing check** on the opt-in comparison page uses
a separate, in-memory instance of the existing performance monitor.
**Read drive sample** reports the actual renderer and backing size,
completed single-renderer/single-size snaps, retained active-play
interval count, p95 and intervals over 50 ms. Mixed-renderer or mixed-size
snaps are counted separately rather than qualifying either backend.
Frame intervals remain the monitor's rolling sample at each size.
A row is ready to compare only with at least five qualifying snaps and
120 intervals; this is a sample-size gate, never a device or FPS pass.

Use **Match at fixed 1.50× mobile** to compare both arms at the same
backing size. In browser testing automatic quality had three successive
preview sizes (780×702, 683×614 and 585×527), which correctly could not
be pooled. The fixed URL uses no saved preference, does not change
normal rendering settings, and carries the setting across the
comparison link.

If the drive ends before five snaps, use **Repeat matched drive** and
replay the same calls without switching camera or resolution. Repeating
does not clear the pacing sample, restarting the page for the paired
renderer does. Read both arms on the same physical phone under the same
conditions before drawing device conclusions; cloud browser timing is
only a harness check. The panel and sampler are not active in the normal
game. No reports are uploaded or persisted.

```sh
node scripts/engine2_pacing_gate_test.cjs
PG_PACING=1 PG_RENDERERS=standard,indexed python scripts/engine2_coach_fallback_touch_audit.py 390
```
