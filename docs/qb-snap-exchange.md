# Snap possession in Continuous mode

On an ordinary simulated pass in Continuous mode, the ball travels from the
center to the moving quarterback. The exchange is distance-based and uses a
nominal 21 yards/second. A regular shotgun look takes about 0.30 in-game
seconds. This is a presentation parameter, not an NFL tracking measurement.
Fumbled snaps aren't modeled here. The exchange is also visible when
scrubbing the recorded live snap in Film Room.

A throw-style, rollout or scramble input before possession waits for the
exchange. A player can choose or change targets before possession; changing
targets cancels a queued throw. A queued input cannot override a dead play
or carry into the next snap. Imported tracking, designed run/option meshes,
the AI quarterback, and Freeze/Daily Five/Elite keep their existing snap
behavior. From the same legal release state, the flight and outcome physics
are unchanged.

Run `node scripts/snap_exchange_test.cjs`,
`node scripts/continuous_qb_test.cjs`, and
`node scripts/worker_parity_test.cjs`.
