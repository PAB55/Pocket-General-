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

### Bounded polling does not improve pacing · December 19, 8:45 a.m. ET

The test-only shared-preview arm checks the first frame, a backing-size
change, then after 12 draws or 200 ms (whichever comes first, measured on
draws). Context loss is still checked immediately. Standalone Helmet Cam
and the shared preview's normal error polling are unchanged; the test
page alone wires up this option.

Run `node scripts/engine2_mesh_check_test.cjs` for exact GL command parity
apart from the poll calls, unchanged default/standalone cadence, fake
driver-error bounds and immediate context loss. The existing geometry
parity suite also matched all 396 frames. Run the matched-drive test with
`CHROMIUM_PATH=/path/to/chromium python scripts/renderer_stage_touch_profile.py --bounded`.
This compares the existing shared 3D preview to the same 3D preview with
bounded polling, not 2D to 3D. Each arm completed handoff +1, pocket pass
+13, rollout pass +15 and sack −7. Records, EPA, passer rating and saves
matched at both phone widths and Film Room remained usable. A separate
390 px fault run (`--fault 390`) forced a harmless WebGL invalid-enum
error during the handoff. Canvas All-22 took over within five draws
(89.3 ms); the handoff and next three snaps, stats and Film Room still
matched the ordinary preview.

| Active frame callbacks | Every frame | Bounded polling |
| --- | ---: | ---: |
| 390×844, p95 interval / gaps above 50 ms | 50.0 ms / 18 of 469 | 66.6 ms / 34 of 394 |
| 320×658, p95 interval / gaps above 50 ms | 33.4 ms / 8 of 544 | 50.0 ms / 17 of 468 |

The median interval was 16.7 ms in all four arms. Across the active draws,
checking fell from 470 to 52 calls at 390 px and 545 to 52 at 320 px;
the p95 time inside those calls rose from 34.6 to 86.9 ms and from 24.5
to 77.9 ms respectively. A preliminary draw-timestamp run showed the
same increase in long gaps at both sizes. Treat these shared-cloud
comparisons as directional rather than device performance estimates.

Do not change the public preview or standard rendering. Fewer polls
concentrated the wait into longer stalls instead of reliably reducing it.
Next test a smaller distant-player mesh while keeping the foreground QB
and receiver readability intact. Check same-play silhouettes and role
cues, as well as browser frame pacing, before considering live opt-in.
These software Chromium times are not native iPhone results.

### Simplifying distant helmets did not help enough · December 19, 9:42 a.m. ET

The experiment retains the full body, ground anchor, jersey, and movement.
Only helmets for unengaged non-carrier defenders in the far two-fifths of
the field model are simplified. Offense (including QB and receivers), ball
carriers, engaged defenders and the ordinary preview keep the same meshes.

- `node scripts/engine2_distant_mesh_test.cjs`: 22 fewer faces per
  fully visible qualifying defender; protected-case meshes and anchors
  matched exactly. The ordinary geometry digest matched all 396 frames.
- `renderer_stage_touch_profile.py --lod-visual`: held uniforms constant
  and placed one defender in camera range for a synthetic visual check.
  The composited screenshot changed only 82 pixels in a 14×12 device-pixel
  rectangle at 390 px and 67 pixels in an 11×11 rectangle at 320 px,
  both around that helmet. Foreground, field and route labels were identical.
- `renderer_stage_touch_profile.py --lod`: all four matched interactive
  snaps per arm at both widths retained outcomes, release times, EPA,
  passer rating, saves and Film Room. Mean face counts fell by only about
  three (2,684 → 2,681) on the actual drives.

| Software Chromium callbacks | Ordinary p95 / gaps above 50 ms | Simplified p95 / gaps above 50 ms |
| --- | ---: | ---: |
| 390×844 | 33.3 ms / 4 of 571 | 33.2 ms / 3 of 574 |
| 320×658 | 16.8 ms / 4 of 575 | 16.8 ms / 0 of 600 |

Do not publish this variant: the change barely reduced work on real
preview snaps, p95 did not improve, and rare-stall differences in one
short comparison do not establish a win. Next investigate reducing
invisible GPU work (face winding/culling) with exact-looking frames,
before reducing visible detail. This is not physical iPhone validation.

### Skipping back faces fails the picture check · December 19, 10:19 a.m. ET

`CHROMIUM_PATH=/path/to/chromium python scripts/renderer_stage_touch_profile.py --cull`
tries each WebGL front-face winding inside the shared 3D **mesh draw only**.
The test freezes one presnap frame, four play ends (handoff, pocket pass,
rollout pass, sack) and two Film Room frames at each phone width. It reads
the framebuffer synchronously with culling off, with each winding, then
again with culling off; the final baseline reproduced every pixel at all
14 positions. Field, shadows, tags and normal draw state never enable
culling. The test code does not change the shipped renderer.

| Width | Pixels changed with CW fronts | Pixels changed with CCW fronts |
| --- | ---: | ---: |
| 390 px | 4,943–8,819 | 998–1,759 |
| 320 px | 5,052–6,385 | 693–1,526 |

Neither winding passed the visual gate. Even the better CCW arm changed
98–317 pixels per sample by more than 16 in at least one RGBA channel.
No performance claim or release follows this result.

Next test reusing the four vertices of each quad while preserving its
two triangles and submission order. A storage count across 18 wide
passing frames (3 demo scenarios × 6 frozen times) estimates 6,500,736
unindexed bytes versus 5,027,616 using per-face vertices and 16-bit
indices, 22.7% less combined data. That is a sizing calculation, not a
measured frame-rate improvement. Require expanded triangle equality and
matching GPU pixels before the timing comparison.

### Indexed triangles preserve the 3D picture · December 19, 10:40 a.m. ET

Built a research-only shared 3D draw with per-face corner reuse and
16-bit triangle indices. It keeps every triangle, color, winding,
primitive order and draw-time error check. It adds a second buffer
upload and unbinds the index buffer before sprites are drawn.
Standalone Helmet Cam, ordinary shared preview, and the live site
do not select this path.

`node scripts/engine2_indexed_mesh_test.cjs` expanded the indices back
to the existing float stream: all 132 pass and run frames matched exactly
(wide and detail walkthroughs). Across these frames the uploaded
positions, colors and indices require 34,846,176 bytes instead of
45,063,936, down 22.7%. Invalid appends rolled back both buffers and the
16-bit boundary did not wrap. The ordinary geometry digest still passed
all 396 frames.

`renderer_stage_touch_profile.py --indexed-visual` renders the same
captured faces through both methods and compares the mesh framebuffers.
All 14 pairs matched pixel-for-pixel; each contained 5,243–9,319
nontransparent pixels. Live matched drives also retained the outcome,
pocket and rollout release timing, EPA, rating, saves and Film Room
at both phone widths. Context-loss fallback remains unchanged in code
but has not yet been injected with this indexed path.

A separate `--indexed` pass did not create the extra readback contexts:

| Software Chromium active callbacks | Existing p95 / gaps above 50 ms | Indexed p95 / gaps above 50 ms |
| --- | ---: | ---: |
| 390×844 | 33.3 ms / 6 of 565 | 16.8 ms / 0 of 585 |
| 320×658 | 16.8 ms / 0 of 604 | 16.7 ms / 0 of 602 |

Whole JS draw p95 was 23.3 → 16.3 ms and 7.6 → 6.5 ms at the two
widths. The separate readback drive showed the same direction at 390 px
(33.3 → 16.8 ms p95, 6 → 3 long gaps), with both 320 px arms near
16.7 ms and no long gaps. This is software Chromium only. Hold this on
the research branch until repeat timing under WebKit and an injected GL
loss show no regression; an opt-in live comparison may then be warranted.
It is not a native iPhone result or approval to change the default.

### Independent WebKit and forced loss · December 19, 11:27 a.m. ET

`renderer_stage_touch_profile.py --webkit --indexed` completed both
matched four-snap drives. At 390 px, active callback p95 was 35 → 32 ms
with 8/476 → 9/495 intervals over 50 ms. At 320 px it was 27 → 28 ms
with 9/568 → 7/569 long intervals. This is broadly similar pacing in
Linux WebKit, not a repeat of the larger Chromium improvement.

`--webkit --indexed-loss` deliberately lost the WebGL context during
the handoff. Both viewport tests switched to Canvas on the first draw
after loss (10 ms at 390 and 11 ms at 320). Both drives retained the
handoff and next three results, recorded release times, EPA, rating,
stats, saves and Film Room. No native device runs occurred.
