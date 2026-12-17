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
