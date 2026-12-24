# V6.99.73 — shared live frame pacing and manual QB step-up

The stock Auto selector used only JS draw cost. A fast JavaScript submission
can coexist with slow GPU/compositor delivery: cheap draws could incorrectly
raise resolution during a slow session.

Auto now uses the existing sustained frame-cadence measurement for both the
standard and packed 3D GPU surfaces. Two valid matched slow snaps can lower
the cap by .25; CPU-cost downward adjustment remains available. Increasing
pixel load requires a sufficient, homogeneous near-60-Hz sample (>=90% of
measured intervals <=20ms) and the prior cheap-draw check. Sparse/mixed samples,
isolated large gaps and stable 30 Hz do not justify increasing pixel load.
No active-snap resizing, deliberate freeze, result or replay changes.
The explicit low-load and paced modes, fixed device experiment and 4K review
remain unchanged.

Measured integration: inject two deterministic 41ms cadence samples with 2ms
JS draw time after actual matched Daily Five snaps. The old Auto cap rises
2.00→2.25, while the candidate lowers 2.00→1.75. Actual freezes, pass inputs,
recorded outcomes, EPA, grade, passer rating and every-throw Film Room remain
matched. This is a controlled decision-path test, not an iPhone FPS benchmark.
The physical device must still be measured.

Separately the manual QB step-up had a piecewise minimum that immediately
reversed dropback momentum and hard-stopped on hitting its destination. Keep
the same forward 3.2yd maximum and LOS bound, preserve initial retreat, brake
at the existing 9yd/s² climb acceleration, then accelerate/decelerate under
the existing trait speed cap. Only an actual manual standard-play step-up
uses this model; pocket, side rollouts, nonstandard designs and imported
tracking remain on their existing path. The simulation worker, recorded
evidence export and live fallback share the same function. smoothstep=0 is
a diagnostic legacy control, not a new player setting.

Shadow: initial 72 synthetic step-up trajectories / 144 throws and a different
72-trajectory held-out block / 144 throws. Each block had 648 exact non-step-up
trajectory/pass controls. Final held-out old→new >60yd/s² transient spikes
135→0, peak 449.28→9.002. 11/144 passes changed result or gain, including three
incomplete→complete and two complete→incomplete; five interceptions and eight
sacks had unchanged result. This is mechanical boundedness, not a calibrated
NFL completion-rate claim. Physical effect is deliberately limited to the manual step-up.

Run scripts/automatic_frame_pacing_test.cjs, scripts/step_up_momentum_test.cjs,
scripts/worker_parity_test.cjs with Node. The browser touch audits separately
exercise actual controls and recorded Film Room outcomes, with deterministic
pacing injections only for Auto.
