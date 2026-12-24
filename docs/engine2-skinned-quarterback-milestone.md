# Weighted quarterback character asset milestone (experimental)

This is a one-role original football player asset, built on the experimental
GPU-resident renderer. To test, use
`?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedqb`.
No default or football gameplay change. It does not use externally sourced
art, fictional NFL identities or unverified jersey numbers.

- Static indexed character geometry with a continuous tapered jersey and
  split/crotch-connected pants to both legs; connected shoulder/elbow/forearm
  sweeps; shoe and glove shapes; curved shoulder pads, helmet face recess, cage
  and visor. Team helmet/trim color produces uniform shoulder flashes. The
  existing team palette is authoritative, not a claimed exact NFL uniform.
- Fifteen joint bones (pelvis, torso, helmet; thigh, shin, cleat, upper-arm,
  forearm, glove per side). Two normalized weights per vertex, with genuine
  blended waist, hip, knee, shoulder, elbow and wrist transitions. Welded
  position+weight continuity across jersey/pant material seams.
- Map each bind joint endpoint to the existing per-frame causal rig endpoint
  with a joint transform. The GPU vertex shader blends two bone matrices and
  deforms the mesh, not a CPU-projected collection of rigid pieces. Pose is
  computed from the production rig only. The ball and field remain authoritative.
- The one QB replaces, rather than supplements, its rigid body in the resident
  batch. Remaining 21 remain resident instanced models. Extra draw is bounded
  to the one QB. Feature-detect vertex uniform capability and shader link;
  fall back to the original resident QB on unsupported skin capability.
  Existing no-instancing packed fallback remains untouched.
- This is a compact field-scale football asset, not photographic likeness, fully
  authored mocap, or a claim of 2026 AAA graphics. Real skinning is a foundation
  for detailed role variants, proper gear/art assets, joint corrective weights
  and locomotion/contact animation.

## Validation and qualification

`node scripts/engine2_skinned_quarterback_test.cjs` checks static index/weight
validity, joined waist/pants/knee topology, weighted vertex samples, bind identity,
exact per-bone endpoint mappings, unchanged football inputs, exact deterministic
pose reuse/replay, shared ground anchors and replaced actor counts. It profiles
matched rigid-versus-skinned frame preparation CPU cost and dynamic bytes.
Browser audit compares real touch receiver selection, freeze, throw, result/EPA/
grade/stats, Film Room alternatives/replay and shader capability fallback at
mobile CSS widths. Native iPhone speed and feel require separate verification.

Next: expand this original prototype to generic position-specific weighted assets,
add corrective knee/shoulder weights and empirically validated animations; for
higher detail create original/rights-cleared authored models/textures with actual
GPU skinning and per-distance LOD. Keep the renderer experimental until native
frame pacing and visual acceptance are confirmed. Do not invent tracked data or
alter football outcomes for art tests.

## Next bounded team milestone: shared skin topology and bone instancing

1. Keep this QB asset as the canonical articulated template and create two
   original role variants first: lean skill player (WR/DB/RB/LB silhouette,
   foot/skate and catch/coverage poses) and heavier lineman (OL/RUSH pad width,
   lower center of gravity, sustained brace/hand fight). Generate bind bones
   using the same existing rig by role, not a new gameplay skeleton. Preserve
   shared waist/leg seams and blended joints, test each variant with matched
   recorded run/pass/rollout/contact clips. Add a low-poly distant-view LOD of
   each mesh before raising total team triangle count.
2. Prototype per-actor GPU bone palettes for all 22 entities rather than one
   uniform draw per player. WebGL1 minimum vertex-uniform vectors cannot hold
   22 × 15 mat4s. Feature-detect vertex texture units and OES_texture_float;
   allocate one static-size 3-by-(22*15) RGBA float texture with affine 3x4
   bone rows (22*15*12*4 = 15,840 bytes per update), nearest/clamp/no mipmaps.
   Encode a bone base row and world anchor/yaw/team/role in an instanced
   attribute stream. Sample the two weighted matrices in the vertex shader
   (six texture reads per vertex); group role/LOD models into static indexed
   instanced draws. Compare against the existing 26,400-byte 22-player rigid
   stream and measure actual CPU, GPU submission and physical-device pacing.
3. Preserve a capability hierarchy: skinned instanced groups only if the
   vertex texture shader qualifies; selected-QB uniform skin is a small
   bounded fallback, then current resident rigid, then existing packed
   renderer. Distant players must use appropriate authored lower-detail
   geometry, not switch gameplay or hide a read. Native phone pacing and
   readable silhouettes—not feature count—determine promotion.
4. Gate every step: actual paired 22 actor coordinate anchors and same
   football event/grade/EPA/Film Room, deterministic pose/replay, joint
   deformation continuity, shader/resource fallback, exact input controls,
   repeat mobile-width software stage A/B then physical iPhone comparison.
   Add original/honestly licensed material/texture atlases, gear and
   role-specific corrections only when visual and frame budgets permit.
