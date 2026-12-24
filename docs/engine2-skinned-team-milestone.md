# Whole-team weighted skin and GPU matrix palette milestone

Explicit experimental query:
`?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam`
on this isolated V75 branch. No default renderer, play timing, football math,
field/player hit targets, recorded results or saved-game semantics change.

**Original role-aware art assets:** previous QB detail asset retains its exact
geometry hash. New low field-distance skill (WR/DB-type athletic pad silhouette)
and line (OL/RUSH, heavier/broader pads, 1.28 bind width vs skill 1.0) use
connected tapered jersey, waist/pant and split crotch/leg topology. Each has
the same 15 canonical rig joint roles and genuine blended shoulder/elbow/
wrist/hip/knee weights. Team shades are existing runtime palette, no copied
assets or invented roster numbers/likenesses. The new body geometry is
stylized field-view low-LOD, not full photographic 2026 art. Detailed QB and
lower detail skill/line avoid multiplying 932-triangle QB geometry across 22.

**GPU-resident matrix palette:** WebGL1 requires ANGLE instancing, float textures
(OES_texture_float), at least one vertex texture unit and 330 max texture size.
One 3×330 RGBA Float32 texture holds three affine rows for each of 22×15 bones;
15,840 bytes/update. Upload once per display frame with texSubImage2D. Stream 6
floats per visible actor (world anchor, yaw sin/cos, bone base row, team).
Three indexed static role asset buffers, grouped instanced draws. Vertex shader
reads three bone rows for primary joint and three more only when a second
nonzero weight needs blending. No CPU projected geometry. Bind bases are cached;
CPU writes target-basis affine rows directly into reusable texture memory.
Role selection is visual only, from existing production entity role/team.
Resident lineman crouch/brace visual stance, causal motion, possession/throw/
catch/tip/tackle evidence remain routed through the exact same rig.

Fallback hierarchy: unavailable texture-palette feature, team script or shader
falls back to existing one-QB uniform skin + 21 resident rigid when capable;
if not, all resident rigid; missing instancing -> packed renderer.
No feature-dependent football gameplay. The explicit route is for testing;
no promotion absent native device pacing and visual acceptance.

## Reproducible tests

- `node scripts/engine2_skinned_team_test.cjs`: role topology/index/weight
  validity, QB asset hash exact, seam connectivity, precise affine texture
  endpoint maps and weighted deformation versus uniform matrix reference,
  exact football inputs/ground anchors, deterministic seek/sample and
  role counts, feature detection and upload/preparation CPU cost.
- `SNAPS=1 CHROMIUM_PATH=/path/to/chromium AUDIT_DIR=/tmp python scripts/engine2_skinned_team_touch_audit.py`:
  real touchscreen Freeze selection and pass-type controls, exact results/EPA/
  grades/stats, all 15 Film Room choices and replay, actual renderer evidence
  and 320/390 screenshots. Test missing vertex texture units, low vertex
  uniform budget and missing instancing fallbacks through the same entrypoint.
  Use SNAPS=3 for the full Daily Five three pass-type control suite.
- `CHROMIUM_PATH=/path/to/chromium python scripts/engine2_skinned_team_tap_audit.py`:
  V75 Tap or Hold actual touchscreen gestures and resulting pass types,
  Film Room and attempts/stats. Gesture timing follows real browser frame
  cadence (not asserted as identical between renderer arms for delayed timers).

Next milestones: visual role-specific authored helmet/pad/jersey details and
material/texture atlas, role size/stance variants from actual permitted data,
continuous joint/IK corrections through route breaks, collisions and catches,
LOD selected by projected actor size and device capability. More detailed meshes
need native iPhone GPU/frame qualification and same physics/replay evidence.
Do not claim modern AAA likeness or NFL-tracking-calibrated movement based on
these renderer-only experiments.

## V6.99.77 explicitly experimental on the live site

The normal, packed and existing resident URLs retain their renderer choices.
Use the skinnedteam parameter only to test the new all-22 model direction.
Actual active mesh and fallback are clearly named in the performance report.
All 22 weighted role skins are not a default speed/visual qualification.
Software browser timing is variable: the first 320 trial regressed, later
three-way 320 and reversed 390 had mixed median and tail behavior. The
whole-team renderer is a coherent mesh pipeline, not an iPhone speed claim.
The separate hybrid eight-actor renderer is deliberately not deployed;
its mixed styles and six groups did not establish a reliable pacing gain.
