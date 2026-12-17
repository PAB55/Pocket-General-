# Engine 2.0 opt-in: packed mesh colors

Baseline: `29e9f06e55a8ed3e3e8b924a75fc4d9792012fc76ad9f9bf7477627801fb7fbe`.
The optional All-22 preview uses a packed path that removes per-face CSS color strings from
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

## Combined preview: continuous throws and packed 3D players

The combined preview preserves the **Game Settings → Throw Timing → Continuous**
opt-in and the separate `?engine2=1` All-22 renderer opt-in. Against the same
continuous-control build before this renderer change, the matched mesh check
again found byte-identical uploads on all 80 frames and 1,079,502 vertices.
CPU-side pass mesh work had a median of 3.672 → 2.028 ms and run mesh work
4.151 → 2.200 ms in one repeat.

Touch-enabled Chromium passed a pocket throw and a right-rollout throw on
each build at 390×844 and 320×658. The simulation advanced while the receiver
was selected. All 15 Film Room options and Next Snap were available. In the
packed build, forced loss of the 3D context after receiver selection did not
clear the target, stop the rush, or prevent the pass. A separate Coach Mode
Inside Zone Right on each layout produced one handoff, one credited snap,
zero pass attempts, a rendered run, and the Film Room run report.

| Viewport | 3D draw cost p95 | 3D frame interval p95 |
| --- | --- | --- |
| 390×844 | 14.4 → 9.0 ms | 16.8 → 16.8 ms |
| 320×658 | 13.2 → 6.5 ms | 16.7 → 16.8 ms |

These are two interactive snaps per viewport/build under software WebGL, with
human-equivalent touch events but not identical release frames, so they don't
establish pass-outcome parity or show a frame-rate gain. The independent
simulation regression (24 trajectories, 72 passes, 72 runs) still passes.
The regular site uses the packed renderer only with `?engine2=1`. Physical
iPhone Safari remains the gate before changing the default.
