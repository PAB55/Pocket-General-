> V6.99.63 update: this feature is on by default for its supported live gameplay path. See [movement default release](movement-default-release.md) for fallback and qualification. The earlier preview details below describe the original isolated experiment.

# V6.99.62: opt-in manual-rollout braking

The user reported that players slid like bubble hockey figures despite a
60 FPS standard-renderer device report. V6.99.61 addressed sprite orientation
and gait. This follow-up checks the simulated positions themselves.

Audit of 636 deterministic synthetic clips (180 pre-pass timelines, 360 resolved
pass clips, 96 runs) found no full-tick position-derived speed above 14 yd/s.
The 14 yd/s and 60 yd/s² screens are engineering diagnostics, not NFL
calibration thresholds. High accelerations included contact separation,
boundary clamps, possession transitions and QB movement. Some post-arrival
discontinuities reflect the isolated replay export's sampling and QB freeze,
not necessarily live gameplay. Do not infer NFL realism from these fixtures.

Manual rollouts previously used a sinusoidal retreat with hard endpoint and
distance-capped forward/lateral motion. Use a symmetric acceleration/braking
profile for the same width and height limits and a smooth retreat envelope.
Both the live and worker kernel, including projected escape path, share the
same functions. No catch odds or defender ratings are retuned.

Held-out synthetic shadow: 192 rollout trajectories and 384 pass options;
288 pocket controls bit-identical. Stock flag-off trajectories match original
exactly. On full pre-whistle quarterback ticks after the rollout, acceleration
above 60 yd/s² changed from 895/32,237 to 0/32,357; peak 440.75 to 29.38 yd/s².
371/384 pass options kept both result and gain; completion 206→208,
interception 10→9, 2 completions became incompletions, 4 vice versa, one
interception became incomplete, six completions changed gain. Pocket-time
sum changed +2.0s across 192 (not a real-NFL performance claim).

The new physics is opt-in and limited to the matched Coach drive, not the
normal Daily Five/Elite, Season, or Dynasty. Test:
`?drive3d=1&engine2surface=regular&drivepacing=fixed&motion2=1&smoothroll=1`.
Normal gameplay and the prior directional preview remain unchanged. The
new worker and browser version are paired; actual iPhone feel remains
unverified. This is physical continuity, not licensed tracking calibration.

Reproduce: `node scripts/movement_trajectory_audit.cjs /path/to/v6.99.61`;
`node scripts/rollout_braking_shadow_audit.cjs /path/to/v6.99.61/engine/simulation-worker.js`.
