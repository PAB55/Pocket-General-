# V6.99.63 movement default

On the owner's request, the V6.99.61 directional All-22 sprite locomotion
and V6.99.62 physically bounded manual QB rollout braking are enabled by
default in normal supported gameplay, without requiring a special URL.

- The directional sprite renderer keeps positions and outcomes unchanged;
  it remains disabled in reduced-motion, helmet, read view and the optional
  mesh renderer, as in the original preview.
- The bounded manual rollout path is now selected by the browser for normal
  modeled, standard-pass manual rollouts. The worker receives the explicit
  same scenario flag, including the recorded throw evidence. Recorded tracking
  snaps, run calls, and step-ups are unaffected. This is not a change to
  catch odds, defensive ratings, EPA or passer rating.
- Use `?motion2=0&smoothroll=0` as a reversible legacy fallback. Each flag
  can be set independently. No persistent save migration or 3D default change.
- Prior shadow tests: 192 paired rollout trajectories, 384 throws (371
  retained result and gain), 288 exact pocket controls; acceleration above
  60 yd/s² fell from 895 sampled ticks to zero. Those are engineering
  diagnostics on synthetic fixtures, not a claim of NFL tracking calibration.
- Native iPhone pacing and feel still require actual device feedback. Do not
  claim 3D hardware qualification. Tracking-data rights remain deferred.
