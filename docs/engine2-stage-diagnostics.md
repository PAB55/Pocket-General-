# Engine 2.0 preview stage timings

The opt-in matched Drive pacing report includes bounded, active-play-only
wall-clock JavaScript durations for the snapshot/pose bridge, 3D geometry,
CPU face packing and WebGL submission. These timings are not GPU execution
time and may include synchronous graphics-driver waits. The standard
renderer does not produce 3D stage samples. Clear drive sample also clears
these stage counters. No default renderer, football outcomes, grading,
EPA, saved stats, graphics or geometry are changed.

December 23 software-browser evidence: at 320 CSS pixels / fixed 1.50×
resolution, five actual standard and five indexed-preview snaps completed
with identical play-call sequence (actual human-equivalent input timing
varied). The two actual render backends reported 242 and 221 frame
intervals respectively. Standard draw p95 was 13.5 ms versus indexed
software preview 172.5 ms. These are not physical iPhone benchmarks.
In a separate 390px software-browser paired six-snap Coach test the preview
with stage telemetry preserved all actual gameplay, EPA, stats and replay
receipts. Geometry p95 was 35 ms, CPU packing p95 13 ms, WebGL submission
p95 307 ms; this identifies submission/wait as a candidate bottleneck in
that software run, not a device-specific cause or evidence of a hardware
speedup.

Physical-device check: same portrait orientation, All-22 camera,
4K off and battery conditions; five completed snaps and 120 active
intervals per backend at the same fixed 1.50× mobile resolution. Use
`?drive3d=1&engine2surface=regular&drivepacing=fixed` then
`?drive3d=1&engine2mesh=indexed&drivepacing=fixed`. Read Drive pacing check
in each mode. Do not enable default 3D before actual iPhone qualification.

## Optional edge-smoothing comparison

The indexed drive preview now exposes a separate compare link with
`engine2aa=off` for a new sample. It requests no multisample edge smoothing;
the regular game and normal indexed preview keep their existing context
configuration. The report shows the actual WebGL antialias property when
available. Turning this off can produce visibly jaggier outlines; this is
a device comparison, not an automatic quality change.

The initial V6.99.58 software-only shadow test ran two six-snap matched
blocks, with smoothing on/off and then off/on. All gameplay and replay
receipts matched. Frame p95 was 210 ms on vs 180 ms off in the first
block, and 299 ms on vs 240 ms off in the reverse block. Submission JS
wall-time median was 46→21 ms and 64→33 ms respectively. Software load
varied; these are directional comparisons only, not native device FPS.
Keep edge smoothing on by default and compare actual device reports if
performance remains inadequate.
