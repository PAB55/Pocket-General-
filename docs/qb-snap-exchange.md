# Snap possession in the regular game

On modeled pass snaps, the ball now travels from the center to the moving
quarterback before he can throw. The exchange is distance-based: the model
uses a nominal 21 yards/second and solves when the ball reaches the QB's
position. The ordinary five-yard shotgun look receives it at about 0.30 s.
That speed is a presentation model parameter, not an NFL tracking result.
The game does not model a bad center exchange or a fumbled snap here.

An early receiver tap is buffered. It locks the read on the first presented
frame after possession, without a second tap. The direct-throw mode can pick
a receiver immediately; a throw-type tap is buffered until possession. An
early scramble or rollout similarly waits for the ball. The coverages and
rush keep moving on the existing play clock. The queue does not override a
dead play, follow the player into the next snap, or turn a blocked receiver
into a legal target. Existing designed run/option exchanges and imported
tracking snaps keep their original paths.

The center-to-QB ball is shown at the start of live play and on the actual
Film Room timeline. From the same legal release state, the physics worker
and pass outcomes are unchanged.

## Verification

- `node scripts/snap_exchange_test.cjs`: exchange geometry, four input
  paths, single dispatch and guards.
- `node scripts/playback_smoothness_test.cjs` and
  `node scripts/worker_parity_test.cjs`: retained freeze, continuation and
  handoff checks; 24 matched trajectory cases and 72 pass checks.
- Regular-game touch tests at 390 × 844 and 320 × 658 with regular WebGL
  and Canvas Compatibility. Taps at 0.044 s and 0.114 s locked the read
  at 0.300 s and 0.306 s respectively, without a second tap. An early
  rollout at 0.037 s also queued and released a pass after possession.
  In Elite, a direct throw command at 0.189 s released at 0.312 s.
  All sampled throw evidence replayed exactly, the Film Room snap was
  visible, and all 15 pass alternatives remained available.

This is an undeployed candidate. Browser checks use touch-shaped software
Chromium, not physical iPhone Safari.
