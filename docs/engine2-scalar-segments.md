# 3D mesh segment allocation reduction (candidate)

Segment directions, perpendicular bases and rings now use scalar arithmetic
instead of intermediate vectors and per-coordinate callbacks. No changes to
player coordinates, ball or possession, lighting, mesh topology or draw order.
The standard gameplay renderer remains unchanged; the 3D preview is still opt-in.

Run `PG_MESH_BASELINE=/path/to/baseline/engine/engine2-players3d.js node scripts/engine2_mesh_budget_test.cjs`.
The benchmark compares 396 full geometry snapshots with deep equality and the
existing digest, and times 1,056 model-generation calls per version. A matched
comparison after layering the recorded pass poses gave p50 2.422 → 1.742 ms and
p95 3.691 → 2.818 ms. Two repeats before layering the poses gave similar CPU
results. These are not GPU timing or a physical-phone measurement.

`CHROMIUM_PATH=/path/to/chromium python scripts/engine2_mesh_scalar_touch_audit.py /path/to/baseline`
compares six 390px indexed-preview Coach snaps at fixed 1.50x density, including
two handoffs, two pocket throws and two rollouts. With software WebGL, all
outcomes, EPA, passer rating, grade, game stats and Film Room records matched.
Frame callback p95 was 48 → 37 ms; gaps >50 ms were 17/521 → 6/550. The
uncontrolled single software-browser sample is directional only. Native Safari
full-drive evidence is still required before any renderer default change.
