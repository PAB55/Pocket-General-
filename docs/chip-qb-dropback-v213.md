# V0.6.99.213 — continuous QB footwork for check/release

The check/release protection (internal `chip`) previously had the exponential shotgun drop used by a legacy screen branch. Actual roster-initialized trajectories started the QB at 6.1451 yd/s in one 60Hz step, even though the standard drop's first step from rest was 0.075 yd/s. This is a modeled trajectory defect, not real NFL tracking.

Use the already-established standard dropback acceleration/braking envelope for non-tracked chip calls without a designed run. The intended 2.1-yard depth, actual quarterback speed profile, blocker/release assignments, protection rules and RB's 0.75s eligibility threshold are unchanged. Smooth player rollout retains the actual observed incoming velocity, as for standard passes. No catch-rate, grading, passing accuracy, EPA or ratings edits.

Evidence: 12 development roster contexts and 24 disjoint fresh contexts. On the 240 fresh actual physical chip throws (varying target, trajectory, release time and both rollout directions), outcome counts were identical: 125 complete, 101 incomplete, nine interceptions, five sacks. Mean net gain 6.550→6.571 yards. No new <.35-yard pre-snap/early-play severe actor pair or invalid state in 24 fresh trajectories, and 96 exact non-chip controls. Peak measured step acceleration 9.0019 yd/s² (Float32 model samples). Independent source test uses six existing real roster contexts, 18 straight/rollout calls and exact browser/worker path parity; the shared kernel parity suite passed 103 functions, 40 trajectories of 721 frames, 120 passes, 120 runs and 56 continuations.

Actual 320px standard and 390px weighted mobile browser check/release controls: first speed 0.075 yd/s; RB unavailable at .74s and available at .75s; fixed actual 1.05s RB Touch produced a contested incomplete with EPA -1.1475523706593198, identical complete statistical receipt and world in both renders. Film and Next Snap succeeded. Native iPhone performance is not established by these tests.

Screen is intentionally unchanged; same candidate produced new line contact overlaps in screen-specific setups and is held pending separate causal validation.
