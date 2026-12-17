# Snap-start frame-dispatch controls

This is a Linux WebKit research harness for the fixed one-drive preview at
390×844. It does not claim a device-specific Safari result. Each arm uses
the same page and scripted handoff plus pocket pass. Changing the testing
controls can change natural release time; these tests are for attribution,
not a gameplay or score benchmark.

| Control | Largest observed live frame gap |
| --- | ---: |
| No automation selector polling during active play, 3D | 373 ms |
| No automation selector polling during active play, standard renderer | 358 ms |
| Direct activation of Snap, without an automation scroll into a button | 396 ms |
| Direct activation and no draw submission up to simulation t=0.35 s | 429 ms |
| No Film Room between the handoff and second snap | 410 ms |
| Field scrolled toward the viewport before direct Snap | 465 ms |

The largest gaps occurred immediately after the first live animation
callback. The timer heartbeat, sampled every 25 ms in the last three arms,
did not show a corresponding concurrent gap greater than 50 ms. In the
no-draw arm the preceding callback took 0 ms to timer precision. The passing comparison
worker, Film Room, DOM selector polling, or mesh generation is
therefore not required to reproduce this headless WebKit signature.
This does not establish a root cause or prove that the iPhone report
had this signature. Avoid changing physics time or adding a timer-driven
render loop on this evidence alone.
