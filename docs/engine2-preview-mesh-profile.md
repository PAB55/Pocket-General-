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

## Stage profile and receiver-label experiment · December 19, 6:40 a.m. ET

Against V6.99.27, tried counting label collisions without temporary arrays
and skipping later candidates when their minimum possible cost cannot beat
the current best. `node scripts/receiver_label_layout_bench.cjs BASE/index.html`
matched all 2,000 generated layouts, including dense and clipped labels.
Two 260-pair runs saved only 0.0015–0.0016 ms per whole label layout at
the paired median. Do not release this as an iPhone pacing improvement.

`CHROMIUM_PATH=/path/to/chromium python scripts/renderer_stage_touch_profile.py 390`
isolated JS costs at 390×844 in software Chromium with the equivalent
label change in both render arms. Handoff +1, pocket pass +13, right-roll
pass +15 and sack −7 matched, including release time, EPA, rating and saves.

| JS stage | Standard mean / p95 | 3D mean / p95 |
| --- | ---: | ---: |
| Whole draw | 1.22 / 1.9 ms | 6.46 / 16.8 ms |
| Label layout | 0.016 / 0.1 ms | 0.009 / 0.1 ms |
| Field | 0.08 / 0.2 ms | 0.14 / 0.2 ms |
| 3D preview bridge and mesh submission | — | 2.79 / 5.0 ms |
| Mesh generation (included in preview) | — | 2.08 / 3.1 ms |

One drive per arm, 603 and 589 active draws. These are nested JS stages,
not GPU, compositor, native Safari or on-screen timings. The 3D mesh is
large enough to justify investigation, but does not explain all of the
whole-draw cost. Next isolate the shared mesh flush/upload from labels,
uniforms and overlays at matched frame inputs. Do not promote 3D or the
label change based on this run.

### Shared WebGL flush trace · December 19, 7:40 a.m. ET

Run the same `renderer_stage_touch_profile.py` at 390 and 320
(no argument runs both, reversing comparison order at 320). The audit
wraps drawing calls only in the test page; no production source was changed.

| Software Chromium p95 | 390×844 standard / 3D | 320×658 standard / 3D |
| --- | ---: | ---: |
| Whole JS draw | 1.8 / 17.1 ms | 1.5 / 8.9 ms |
| Shared sprite flush | 0.2 / 12.1 ms | 0.2 / 3.9 ms |
| 3D mesh flush, inside sprite flush | — / 12.1 ms | — / 3.8 ms |
| WebGL getError, inside mesh flush | — / 12.0 ms | — / 3.7 ms |
| JS bufferData call | — / 0.1 ms | — / 0.1 ms |
| Labels and touch targets, including layout | 0.2 / 0.2 ms | 0.2 / 0.2 ms |

Both widths and both renderers matched all four plays, including release,
EPA, rating and saves. These durations are CPU-side observations and
must not be added across nested stages. Cheap JS upload/draw calls do not
imply cheap GPU work. The synchronous error check is where the software
browser spent most of the measured mesh flush time, not proof of the
underlying hardware wait nor evidence about native iPhone Safari.

Next isolate a shared-preview-only bounded error-check cadence. Preserve
immediate context-loss handling and checks on first use and resize.
Measure exact visuals, functional fallback including an injected GL
error, and frame pacing before considering a release. Leave normal
All-22 and separate Helmet Cam unmodified.
