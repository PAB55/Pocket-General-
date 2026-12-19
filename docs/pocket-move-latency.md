# Pocket move: input to first QB movement

V6.99.23 starts the playback clock after the new rollout trajectory arrives and
the controls are updated. Time spent waiting on that calculation is not charged
to the player. The last displayed frame is the anchor rather than being drawn
again. Other phase resumes and the hidden-tab policy are unchanged.

Compare V6.99.22 to the candidate with `scripts/pocket_move_latency_touch_audit.py`.
It waits for the pre-snap shift to settle, requests Extend Play at game time
0.55s, and releases at 0.95s. The render measurement uses first QB x movement
in a drawn frame, not a browser paint acknowledgment or a physical input sensor.
The hook invokes the actual control handler; it does not measure touchscreen
latency. Five fixed plays per browser matched rollout direction, recorded pass
outcome, timing, EPA, and passer rating.

| Phone-sized software browser | Tap to first movement, median | Ready to first movement, median | Draws through first movement |
| --- | ---: | ---: | ---: |
| Chromium 390×844 | 191 → 98 ms | 31 → 12 ms | 2 → 1 in all five |
| Linux WebKit 320×658 | 293 → 260 ms | 99 → 39 ms | 2 → 1 in all five |

These are small, loaded cloud-browser samples, not iPhone measurements or a
guarantee of end-to-end gains. With both arms forced onto the synchronous
fallback in a separate WebKit run, draws still fell from two to one, but median
tap-to-movement was essentially unchanged (190 → 192 ms). Date and plays were
fixed for comparisons. Replaying before the pre-snap shift settled changed
alignment/direction even in two unmodified V6.99.22 runs; do not treat those
comparisons as a renderer regression. The next target is the trajectory wait,
not another adjustment to the animation clock.

## V6.99.24: reuse the rollout assignments

The receiver assignments are selected from the already-recorded rollout anchor.
Reuse that selection within a trajectory and keep each receiver's existing
window recheck. No coverage, movement, timing inputs, or throw rules change.
The browser fallback uses the same cache policy, with a fresh cache for every
trajectory. Worker 715 supersedes 714.

`scripts/rollout_role_cache_bench.cjs BASELINE_WORKER` matched all 46,144
frames plus contact metadata across 64 fixtures (two seed groups, eight
coverages). Two interleaved Node runs each used 256 paired timings;
paired median savings were 7.4 ms and 6.9 ms. The software WebKit worker's
median rollout calculation was 102 → 88 ms in five settled in-game pairs;
tap-to-motion was 144 → 111 ms. Chromium tap-to-motion was 118 → 100 ms;
its sample mixed worker and fallback, so it is not a worker timing result.
Both browser runs kept release, rollout direction, outcome, EPA and rating.
These timings are not measurements from an iPhone.

## Research candidate: precompute fixed player motion inputs

Precompute each receiver's seeded speed and acceleration, each defender's
seeded man-coverage delay, and each rusher's speed and acceleration factors
once per trajectory. The player ratings, movement math and evaluation order of
each simulated frame stay unchanged. The browser fallback mirrors worker 716.

The V6.99.24 rollout-cache benchmark and a second matrix
(`scripts/seeded_motion_bench.cjs BASELINE_WORKER`) with varied player ratings
matched all 92,288 frames across 128 modeled plays,
including contact and pocket limits. The two Node runs used 256 paired
timings per matrix and saved 2.4 ms and 2.2 ms at the paired median. This is
kernel time, not a native iPhone tap-to-motion measurement.

**Release decision: hold at V6.99.24.** Every recorded result matched in all
three five-play browser comparisons. WebKit under the concurrent test showed
background calculation 165 → 121 ms and tap-to-motion 205 → 150 ms. Chromium
tap-to-motion was 109 → 176 ms during the concurrent test and 74 → 99 ms in a
solo repeat. The candidate Chromium samples did not return complete worker
timing for all five plays in either run. They cannot separate computation from
fallback scheduling, but the repeat is enough to withhold default promotion.
Instrument worker success, rejection, timeout and fallback at matched rollout
inputs before another release attempt.

### Chromium worker trace

The updated touch audit places test-only timing marks around posting, the
worker reply, response validation, timeout, and fallback. It does not change
the live game. Run it on Chromium with the V6.99.24 checkout as the baseline.

In a fresh five-snap paired run, all ten rollout requests returned successfully
and passed validation. No timeout, rejection, or fallback reproduced. Worker
compute median improved from 67.8 to 58.5 ms, but overall tap-to-motion was
98 vs. 118 ms; a candidate frame spent 25 ms between receiving the result and
finishing validation/unpacking, versus 1–10 ms in the baseline. This is a
candidate explanation for variable responsiveness, not proof that it caused
the earlier missing samples. A fresh 64-play Node rerun also matched all
frames, with ~1.3 ms median savings. Keep V6.99.24 live. Next isolate typed-array
validation/unpacking under comparable render load before considering any
further rollout change.

### Isolated decoder checkpoint (December 18, 9:41 p.m. ET)

Compared the existing decoder to fixed frame shapes and preallocated arrays
with the exact same worker 716 on both sides. The candidate matched 46,144
frames from 64 worker results and rejected all 26 malformed input cases.
Two 512-pair Node runs saved about 0.14 and 0.45 ms at the paired median.
Reproduce with `node scripts/trajectory_decode_bench.cjs BASELINE/index.html`
using the prior research checkpoint as BASELINE.

Five Daily Five touch-audit rollouts in Chromium matched the recorded
directions, release times, outcomes, EPA and passer rating. All ten worker
responses validated, without fallback. Reply-to-validated median/max was
3/5 ms before and 1/2 ms in this run, but tap-to-motion was 72 vs. 131 ms
and the identical worker reported 43.5 vs. 99.6 ms. That between-arm worker
variance dominates the difference and does not establish decoder causation.
These results do not reproduce the large earlier decode interval and do not
justify promotion. V6.99.24 HTML and worker 715 remain verified live.

Next: prioritize the open same-throw coaching-grade repeatability check.
Compare the same settled release with the reference worker present versus
unavailable, holding recorded physics/EPA and rating fixed; report which
reference inputs or candidates actually differ before changing scoring.
