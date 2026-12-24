# Engine 2.0 packed indexed color stream (V6.99.68 preview)

Base: V6.99.67, 7cd84b68b01e868409e75dd05aefa5c19fb31c2de331dd8c488001b24562c1fd.

The existing indexed shared WebGL mesh uploads 24-byte vertices (six floats). Every vertex color already originates in an exact eight-bit palette. A normalized unsigned-byte RGB attribute plus one padding byte reduces each vertex to 16 bytes while leaving float positions, depth, triangle indices, shader, depth testing, ordering, anti-aliasing, pose and football state unchanged. One native-endian-aware word stores the RGB bytes without per-channel allocations. Existing float mesh path remains unchanged. Only an explicitly requested shared 3D drive with `engine2mesh=packed` opts into the packed stream. Use `?drive3d=1&drivepacing=fixed&engine2mesh=packed` for matched tests; regular/default game and prior indexed preview stay unchanged.

Validation:
- 132 pass/run geometry fixtures: expanded positions, colors and every triangle index identical; combined upload bytes 34,846,176 → 24,482,560 (29.74% less).
- 12 nonblank real WebGL framebuffer samples across pass and run poses with AA on and off: byte-identical RGBA in software Chromium SwiftShader.
- Actual 390px Coach fixed-resolution six pairs across both test orders (handoff, pocket pass, rollout): exact play result, EPA, grade, stats and Film Room replay; actual backend gpu-engine2-preview. At the last post-play frame, matching mesh upload fell from 279,312 to 196,240 bytes.
- Exploratory software-only CPU writer profile 360 samples each, alternated order: p50 0.308→0.266 ms, p95 4.084→3.633 ms; software browser ordered indexed→packed submit p95 350→165 ms; reverse packed→indexed 305→251 ms. Results are inconsistent by ordering and shared host load, not a verified speedup, GPU execution measurement or native-device FPS claim.
- Eight focused existing regression commands pass including helmet GPU protocol, indexed mesh, live preview, pacing gate, mesh budget, ball visibility, player mesh and mixed QB drive.

Reproduce: `node scripts/engine2_packed_mesh_test.cjs`; `node scripts/engine2_packed_pixel_fixture.cjs >/tmp/pg-packed-faces.json`; then set CHROMIUM_PATH and run `python scripts/engine2_packed_pixel_audit.py`, `python scripts/engine2_packed_touch_audit.py` (PACKED_FIRST=1 reverses arms; PACKED_GATE_ONLY=1 tests the opt-in gate). `node scripts/engine2_packed_cpu_profile.cjs` measures packing only.

The bottleneck remains native iPhone qualification. The packed stream remains explicit preview-only pending matched physical device results; normal play is unchanged. Neither native FPS nor native color equality has been measured.
