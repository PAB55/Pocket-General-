# On-demand Film Room placement forecast prototype

Branch-only extension to the V6.99.35 build. Daily Five only, opt-in with
`?filmplacement=1` on a locally served checkout. In Film Room → Compare
every throw, choose a trajectory and tap **Estimate off-target risk**.
The original throw is the default. No mixture is calculated automatically,
pre-snap, during play, at the whistle, or for all 15 lanes.

The preview saves the simulation inputs for the current play only when
enabled. On request, it sends the selected modeled release and its exact
position timeline to a separate short-lived worker. The worker computes
the nominal flight and two fixed off-target distances on either side,
using the QB's modeled on-target probability to combine those branches.
It never reads the actual sampled miss or inspection outcome.
A result describes only that receiver and trajectory. It does not replace
the existing projected EPA, pick comparisons, grades, or anything recorded
in the actual game. A latch ignores results for replaced selections or
other plays, and the worker times out rather than falling back onto the
main thread during replay. Below 1% positive risk is never printed as zero;
zero is presented as no interception found in the sampled paths.

Still to qualify before enabling this preview in production: actual iPhone
timing and replay responsiveness. Browser emulation is not device evidence.

## Touch Chromium prototype result

Five matched Daily Five plays at each of 320×658 and 390×844 (software
Chromium) preserved results, measured catch attempts, ball placement,
EPA and passer rating. An injected late response was discarded after
choosing another trajectory at both widths. Cold tap-to-result times
were 75–129 ms across the ten taps, including 12–23 ms worker computation.
This is not native Safari evidence. No production assets changed.

`AUDIT_WIDTH=390 CHROMIUM_PATH=/path/to/chromium python scripts/film_miss_forecast_touch_audit.py /path/to/v6.99.35-checkout`

## Replay lifecycle follow-up

The selection now stays in sync with the replay. Scrubbing away from an
alternate cancels its worker and restores the recorded throw as the
default. Leaving Film Room, starting Teach Tape, entering a new snap, or
rebuilding Film Room disposes of the request. If a preview worker cannot
start, the existing comparisons remain available, with no main-thread
fallback. This change does not touch worker simulation code or the
non-preview forecast.

Five matched snaps per browser (Chromium at 320×658 and Linux WebKit at
390×844) preserved actual outcomes, placement, catch attempts, EPA and
passer rating. Both touch suites delayed replies after receipt and
verified cancellation after scrub, close/reopen, and switching throws.
Both disabled just the preview worker, verified normal comparisons
remained available, and retried successfully. No production change.

`AUDIT_BROWSER=webkit AUDIT_WIDTH=390 python scripts/film_miss_forecast_touch_audit.py /path/to/v6.99.35-checkout`
