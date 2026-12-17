# Snap startup pacing

Baseline: production revision `1156626481a5`. Phone-sized Chromium, 2× CPU
throttling, Cover 2 Rotating, Continuous controls; timings start in the Snap
Ball handler and end when the first live canvas draw completes. They do not
measure physical input latency, display presentation, or iPhone Safari.

The largest delay in the immediate-snap fixture was waiting for a new defensive
trajectory when the displayed alignment had not yet moved. At 390×844 in
All-22, four baseline snaps waited 55–110 ms before live startup. The passing
reference request took 1–6 ms on those snaps, not the bulk of the delay. Four
matched candidate snaps reused the prepared timeline: first draw improved
from 78–155 ms (median 105 ms) to 20–48 ms (median 34 ms). The benchmark was
deliberately snapped just after the pre-snap shift was queued. It does not imply
the same savings after defenders have started to move.

The optimization checks exact starting coordinates for all players. If anyone
has moved, the existing exact-alignment worker and fallback still run. The
guard also preserves motion-dependent zone landmarks. Twenty-four matched
worker fixtures compare all 721 frames and pocket contact fields for exact
equality when reusing identical geometry. In the eight paired All-22 game
snaps, the release target, result, yards, and best-read reference were
unchanged. Displayed EPA matched; unrounded recorded EPA differed by less
than 0.002 points because the browser closes plays on rendered frame timing. The reference calculation and live timing policy are unchanged.

Next: isolate latency when the defense actually moves and frame stalls in the
smaller Helmet Cam viewport. Keep 3D opt-in pending physical iPhone Safari.

## Snap during visible defensive motion

Baseline V6.93 recalculates the exact displayed alignment. The position job,
not a new projection, remains necessary when defenders are moving. In a
390×844 All-22 Cover 2 drill, the worker took a median of 29.8 ms to
rebuild, versus roughly 1.2 ms to unpack its result, at 2× Chromium CPU
throttling. Measured from the Snap Ball handler, the median first draw took
102 ms. Three candidate snaps near the same 700 ms point in the shift took
61 ms from snap to first draw, with a median 11.4 ms of worker compute.
This small browser check is directional, not a mobile performance guarantee.

Precompute fixed coverage landmarks, responsibilities and zone bounds once
per trajectory rather than each frame; reuse the per-frame QB-look selection.
The original assignment selection, read delays, trajectory sample rate, and
snap timing rules are unchanged. Keep the main-thread and worker kernels
in sync, including when the worker is unavailable. An alternating Node run
(297 timings/build) across 99 exact alignments, 11 coverage families, three
play styles, and motion/rollout cases matched all 71,379 frames and all contact
markers. Median compute plus packing was 15.10→12.68 ms; p95 was 30.86→26.77
ms. This is not a real iPhone benchmark.

Run the regression with:
```sh
git show 493298be77ea4d2884a94ec183bc3cc70d66a02cbd1e41be63dc59abb8f88ceb:engine/simulation-worker.js > /tmp/pg-v693-worker.js
node scripts/trajectory_landmarks_audit.cjs /tmp/pg-v693-worker.js
node scripts/worker_parity_test.cjs
```
