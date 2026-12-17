# Queue and bare-browser control for the snap pause

Run `python scripts/bare_animation_loop_audit.py webkit chromium` with
installed Playwright engines (`CHROMIUM_PATH` for a custom binary). Ten
restarts per engine/arm, 390×844 at 2× density. The standalone test replaces
buttons, alternates a scroll, and on separate arms draws simple Canvas
rectangles or resets the backing canvas at restart.

| Standalone arm | Linux WebKit max | Chromium max |
| --- | ---: | ---: |
| No canvas work | 17 ms | 16.8 ms |
| Draw simple canvas each frame | 123 ms | 16.8 ms |
| Reset backing canvas, then draw each frame | 68 ms | 16.8 ms |

The 0.4-second signature did not occur on the bare page. It was present
on the game page with browser callback tracing and rendering skipped
for the first 0.35 seconds of simulation. The initial live callback
queued its immediate successor at 7,229 ms on the page clock. That
request was not canceled and fired at 7,598 ms, 369 ms later. The
25 ms timer heartbeat had no overlapping gap over 50 ms.

This rules out the game's JS deliberately waiting to request that
frame, and does not reproduce a universal bare WebKit failure. The
browser may still be affected by game-page presentation or host
scheduling. No evidence justifies changing the simulation clock or
forcing a timer-driven renderer. Local diagnostics and iPhone Safari
remain separate measurements.
