# Engine 2.0 preview: less geometry preparation work

The CPU mesh builder now computes clip flags once per projected vertex and
avoids allocating arrays of unprojected points per face. The faces, colors,
depth sort, uniform silhouettes and projected anchors are unchanged; there is
no change to pixel density, gameplay, or the default renderer.

`node scripts/engine2_mesh_budget_test.cjs` covers 396 render states from
11 worker clips across two cameras and packed/Canvas styles. To repeat the
direct equality and interleaved CPU comparison, save the previous
`engine/engine2-players3d.js` to a temporary `.cjs` and set
`PG_MESH_BASELINE` to its full path. In 1,056 samples per arm, p95 mesh
preparation time was 2.75 → 2.32 ms (16% lower). The run uses Node 24 on the
cloud host, not phone hardware.

For the matched browser drive, the same handoff, pocket pass, rollout and
sack returned identical outcomes, EPA and drive progression. Film Room
still shows the run recap and all 15 pass alternatives. The drive did not
write lifetime records. At 390×844, the Chromium sample's active-play
p95 interval was 33.4 → 16.8 ms (8 → 0 frames over 50 ms); this timing is a
browser sample, not an iPhone forecast.

Linux WebKit's matched run, performed candidate first, measured 31 → 28 ms
p95 active-play interval and 4 → 3 ms p95 mesh build. Long outliers remain
in this software test. iPhone Safari pacing and visual signoff are still
required before any change to the default renderer.
