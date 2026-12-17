# Engine 2.0 candidate: packed mesh colors

Baseline: `29e9f06e55a8ed3e3e8b924a75fc4d9792012fc76ad9f9bf7477627801fb7fbe`.
This candidate is not deployed. It removes per-face CSS color strings from
the live 3D mesh path and makes the GPU batch validate/write each face in
one pass. Canvas still consumes CSS colors. The GPU writer's string path
remains supported for Helmet Cam and the standalone lab.

## Matched mesh verification

```sh
git worktree add --detach ../pg-mesh-baseline 29e9f06e55a8ed3e3e8b924a75fc4d9792012fc76ad9f9bf7477627801fb7fbe
node scripts/preview_mesh_profile.cjs ../pg-mesh-baseline
```

All 80 matched frames from one pass and four run concepts submitted byte-for-byte
identical vertex buffers (1,079,502 vertices, including depth and color).
Five malformed submissions confirmed that a rejected batch preserves already
queued geometry. The mesh, possession, helmet GPU and worker parity suites pass.

Across two CPU benchmark runs, the median model generation + vertex packing
time dropped from 3.20–3.79 to 1.77–2.13 ms on the pass frames, and from
3.45–4.04 to 1.93–2.17 ms on the run frames. This is not a GPU/device timing.

## Browser smoke

Three regular-game snaps per build on Chromium with software WebGL at each
viewport. The flight/release timing of these touch-driven snaps was not
fixed to identical frames. These are indicative browser observations,
not an iPhone Safari result or a default-release qualification.

| Viewport | Active frame interval p95 | Active draw cost p95 |
| --- | --- | --- |
| 390 × 844 | 29 → 18 ms | 14 → 10 ms |
| 320 × 658 | 17 → 17 ms | 9 → 8 ms |

After forcing loss of the preview's depth context on both candidate viewports,
the game fell back to the regular renderer and completed the next throw.
Film Room kept its 15 options. Hardware Safari frame pacing remains open.
