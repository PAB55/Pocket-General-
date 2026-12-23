> V6.99.63 update: this feature is on by default for its supported live gameplay path. See [movement default release](movement-default-release.md) for fallback and qualification. The earlier preview details below describe the original isolated experiment.

# Directional All-22 locomotion preview (V6.99.61)

Opt-in URL: `?motion2=1`. The ordinary All-22 renderer remains the default.
For matched drives use `?drive3d=1&engine2surface=regular&drivepacing=fixed&motion2=1`.
The flag has no effect in Helmet Cam, Read View, the 3D mesh preview or with
the device's reduced-motion preference. This is a presentation change only.

The old tactical sprite uses an always-front-facing torso and a time-driven
stride. The preview samples the existing resolved positions at 30 Hz and
derives cumulative distance, restrained heading changes and deceleration/cut
planting. Slow defensive drops and pocket retreats can remain facing the play;
hips and shoulders turn on directional runs. Eight cached torso views and
continuous limb axes retain the compact player icons and the existing GPU batch.
It does not change routes, positions, player decisions, catch probability,
contact, EPA, grade, or the worker.

Validation: directional, distance, stop, backpedal, cut and replay unit tests;
12 resolved pass/rush clips and 31,548 sampled poses; three paired phone-sized
Coach snaps (inside zone, pocket pass, rollout), exact results, EPA, stats,
and replay, active backend GPU field on both arms. Worker parity, fixed throw
and shader/helmet checks pass. Actual iPhone fluency and subjective animation
quality have not yet been qualified. The 3D performance gate and licensed
positional tracking gate remain separate. This preview is not a calibrated
NFL biomechanics model.
