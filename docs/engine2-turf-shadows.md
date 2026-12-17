# Engine 2.0: turf contact shadows

Only the opt-in shared 3D drive paints an elliptical, soft shadow directly
under each visible player's projected ground anchor. This makes players
easier to place on the turf, especially around the line. Perspective
scales the footprint. The game does not move a body, change uniforms,
replace player labels, or infer a new tackle from the shadow.

The WebGL draw order is field, ground sprites, depth-tested bodies, then
overlays. The shadow atlas stamp is reused for all players. That adds at
most 22 quads and one sprite draw, with the same sprite buffer upload
and mesh vertex count. The standard renderer and opt-out use the original
single sprite draw. To compare the same camera and models without this
layer, append `&engine2ground=classic` to the 3D-drive URL.

`node scripts/engine2_ground_layer_test.cjs` verifies the layer order,
atlas reuse and unchanged legacy draw count. Shader binding, mesh
geometry, and Engine 2.0 scene checks also pass. Older broad GPU field
and sprite fixture failures reproduce on the unmodified parent commit.

Matched browser controls used the same 3D models and camera with this layer
off/on at 390×844 Chromium and 320×658 Linux WebKit. All four snaps
(handoff, deep lob, rollout pass, and sack) matched outcomes, EPA, drive
progression and mesh triangles. The run review and 15 pass alternatives
were available in each. Both pre-snap screenshots were inspected. The
matched active playback used one sprite batch without shadows and two
with shadows. This is not a physical iPhone performance result.
