# GPU-resident character geometry milestone

The opt-in shared 3D renderer currently constructs and projects all player
triangles on the CPU each display frame. A more detailed mesh on that path
is not an appropriate fix for the phone stutter. This prototype uses WebGL1
ANGLE instancing and reusable static indexed geometry instead. Request
`?engine2=1&engine2surface=shared&engine2mesh=resident`. Existing paths and
default choices remain unchanged; unavailable instancing/shaders fall back to
the current packed mesh. This is not yet a native iPhone performance pass.

- The existing causal rig supplies world positions, knees, feet, elbows,
  stance, brace, handoff, throw, reach and tackle pose. No physical state is
  moved by a mesh. Stationary linemen receive a visual crouched stance with
  exact foot/ground anchors. The amount eases down with causal stride/brace.
- Three static indexed vertex buffers describe a tapered ribcage and pads,
  smooth rounded helmet shell/cage/visor, and reusable tapered limbs with
  shader-based uniform trim cues (no extra limb ring subdivisions). A low
  field-view mesh budget avoids the dense prototype’s software submit regression. Team palette is the existing runtime palette. There are
  no downloaded assets, invented roster numbers or promised likenesses.
- Vertex positions/normals/material attributes upload once. Each frame
  streams 20 Float32 values per articulated segment (origin, axes, radii and
  three axis-aligned lighting coefficients).
  The shader transforms the static geometry into the existing field projection
  and computes lighting without re-normalizing each joint axis per vertex. The
  projected winding uses clockwise front faces; backfaces are culled by default
  in the experimental resident path (diagnostic fallback `residentcull=0`).
  Depth increases downfield (camera is behind offense),
  so the correct surface occludes the far-facing side of the player.
- The renderer shares the existing GPU field, shadow and receiver overlays.
  It resets instancing divisors and element binding before sprite rendering.
  The stock packed renderer remains the feature-detected fallback.

## Measurable acceptance

`node scripts/engine2_resident_mesh_test.cjs` evaluates 132 matched pass/run
snapshots, two camera views. It checks exact ground anchors and deterministic
seek, input coordinate immutability, instance bounds, finite streams and exact
static-index expansion. It measures dynamic upload bytes and alternating
CPU-only generation+packing times; these exclude GPU/compositor/refresh pacing.

`AUDIT_DIR=/tmp CHROMIUM_PATH=/path/to/chromium python scripts/engine2_resident_mesh_touch_audit.py`
compares real Daily Five touch receiver selection, freeze controls, pass styles,
actual EPA/outcome/grade/stats/Film Room and replay at 320 and 390 CSS pixels.
It captures both renderers, actual backend selection and stage timings. The
software Chromium timings are not physical iPhone timings; `SNAPS=1` is a
short smoke pass, default tests 3 snaps per width per renderer. The test
forces the reproducible release clock solely within the regression harness.
It also checks a no-instancing-feature packed fallback. Software A/B order is
packed first at 320 and resident first at 390. Screenshot/clock hold overhead
affects frame-interval measurements; use actual stage timings and physical
phone qualification before considering promotion.

## Next art/render milestone

This is GPU-resident **rigid joint instancing**, not seamless skeletal skinning
or AAA game art. It makes detailed author-controlled meshes feasible without
rebuilding CPU triangles. A full 2026-style character pipeline would add
a licensed/original high-detail football figure with a skinned joint hierarchy,
athlete role/size variants, texture and material atlases, helmet/face/jersey detail,
contact-aware IK/animations, GPU bone matrices and per-distance LOD. Vertex
normal/material consistency, replay identity, touchdown/contact visibility,
and actual phone pacing must be measured. The current field-scale actor is
only about 20–30 logical pixels high, so a detailed model also needs intentional
camera framing/LOD and cannot become photoreal simply by adding triangles.

## V6.99.75 experimental deployment gate

The default and existing packed 3D path are intentionally unchanged. The
resident URL is for a physical iPhone A/B, not a replacement renderer. It
explicitly labels actual GPU-resident vs packed fallback in diagnostics.
132 matched fixtures retain exact ground anchors and deterministic seek.
Final static indexed bytes: 5,924; dynamic upload in a full team example
26,400 vs 196,240 bytes (85.94% smaller); 8,932 triangles vs 5,016.
Alternating CPU-only build/pack p50/p95 2.499/7.309 ms packed vs
.089/.488 ms resident. Software Chromium actual frame A/B is mixed:
320 packed 46/172 vs resident 48/145 ms; 390 reverse order packed 78/206
vs resident 87/271 ms. These are software-rendered, phone-sized browser
intervals, not a physical iPhone speedup. Real touch/replay/Film Room and
forced no-instancing fallback tests pass; real device and art gates remain.
Compare five matched snaps at fixed 1.5× using the existing drive modes:
packed ?drive3d=1&drivepacing=fixed&engine2mesh=packed and
resident ?drive3d=1&drivepacing=fixed&engine2mesh=resident.
