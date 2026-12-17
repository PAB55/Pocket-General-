# Helmet Cam pacing, December 17, 2026

Scope: regular Pocket General in phone-sized touch Chromium with 2× CPU
throttling. This is a comparative browser run, not a physical iPhone or
Safari performance claim. Helmet Cam used its standard Canvas renderer;
Broadcast All-22 used its standard WebGL field renderer.

On the initial three-snap samples at 390×844 and 320×658, active All-22
live-read frame intervals were about 16.7–16.8 ms at p95. Helmet Cam had
~33.3 ms p95 during the live read at both sizes. On the 390×844 run,
Helmet Cam took 17.5 ms p95 to draw a live frame vs 7.2 ms for All-22.
Player draws averaged 9.26 ms in Helmet Cam; 4.90 ms was spent generating
helmet-player geometry itself. The field averaged 1.04 ms. This points to
mesh work, not a turf/map simplification. A separate cold/first-snap
delay showed up in both views; the active-frame change does not target it.

## Change

Transform shared equipment and limb vertices once per pose. Project them
only if needed after culling, reuse their projections across adjacent faces,
and cache color parsing within the pose. No geometry cache persists across
frames or replays. Colors, depth ordering, screen positions, near clipping,
and canvas or GPU choice are unchanged. Physics, throw controls, recorded
and projected EPA, and play outcomes are untouched.

Run `node scripts/helmet_mesh_pacing_audit.cjs` (pinned baseline
`479d371`, or pass a baseline HTML path) to compare exact face data and
CPU time across 660 poses. It matched 30,746 faces exactly with no
change in clipping or ordering. In one run, the median time for a
matched 660-pose batch fell from 72.64 ms to 48.20 ms. This is model
generation time only, not the time to draw 660 players on a phone.

A paired 390×844 check with three attempts per build at 1.34 simulated
seconds found Helmet Cam live-read frame intervals of 33.4 → 16.8 ms p95
and live-read draw cost of 17.2 → 14.4 ms p95. Flight draw cost was
17.7 → 13.1 ms p95. Occasional long frames still occurred in both builds.
This small browser sample does not establish the same frame-rate gain on
other devices. The optimized mesh also passed the existing Helmet GPU mock
batch tests and 240 perspective/pose geometry cases.

Keep the measured first-snap delay separate from in-play frame pacing.
A physical Safari comparison is still required before calling mobile
smoothness fully qualified or changing the default 3D renderer.

## Small-screen follow-up

The V6.95 candidate reduces work inside Helmet Cam's existing player mesh. Each clipped
face is projected, measured for depth, and checked against the four viewport
edges in one pass. Limb prisms use the same scalar arithmetic and vertex
order without allocating vector arrays for each corner. Camera, field,
uniforms, draw order, GPU option, play outcomes and rules are unchanged.

An alternating Node check against V6.94 matched all 61,482 face records
exactly across 1,320 poses at two viewport geometries. Median CPU time for the
whole batch was 92.57→49.46 ms in this run. That isolates mesh work, not
display frame rate on a phone. A same-page check on a live 320×658 snap also
matched all 60,989 face records across 908 visible player poses. The Helmet
GPU protocol test, 240 perspective
mesh cases, small-screen gesture tests, and clock suite also pass.

Keep this on a separate branch. In four paired 320×658 touch-Chromium
snaps with 2× CPU throttling, live mesh work averaged 3.23→2.13 ms per
frame, but live-read frame interval stayed at 33.3 ms p95. The flight
tail worsened from 16.8 to 33.3 ms p95; renderer load varied during the
run. A same-canvas repeated-draw snapshot was not pixel-identical at
all sampled instants, so do not claim screenshot parity from the mesh
result. Trace the long frame intervals separately from geometry cost
and verify on physical iPhone Safari before promotion.

```sh
git show 618fc90fc5485a68dafe6513a71f419a5890048a946eb909723e378aceeabae7:index.html > /tmp/pg-v694.html
node scripts/helmet_mesh_pacing_audit.cjs /tmp/pg-v694.html
```

## Long-frame trace: software compositor, not mesh CPU

V6.94, 320×658 touch Chromium, 2× CPU throttle, four Cover 2 practice
snaps, standard Canvas Helmet Cam. Chrome still composites the canvas
through its GPU process using the SwiftShader software adapter. Trace
markers bracket each game draw and were compared with renderer-main and
GPU/compositor tasks between in-phase frames.

- All 15 frame gaps of at least 500 ms overlapped GPU/raster work for
  more than 90% of the gap. The longest was 3,212 ms: the preceding game
  draw was 11.3 ms, the following draw was 8.0 ms, and recorded
  renderer-main tasks between the two draws totaled 22.4 ms. The long
  task sat on `CrGpuMain`; no substantial JavaScript or GC pause was
  observed in that gap.
- With GPU compositing and GPU raster disabled **in the test browser**,
  four further snaps had zero 500-ms gaps. Ordinary frame pacing was
  slower (e.g., median live interval 16.7→28.5 ms), so this is a test
  control, not a recommendation to switch production renderers.
- Software Chromium is not physical iPhone Safari. The trace locates an
  artifact in this test environment; it neither proves nor disproves
  an on-device hitch. Do not promote the mesh patch or lower graphics
  quality based on the software tail. Next qualification: five Helmet
  Cam snaps on an actual iPhone and the in-game Performance Diagnostics
  report, with where in the play the hitch occurs.
