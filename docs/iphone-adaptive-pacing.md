# iPhone adaptive pacing (opt-in)

The older iPhone report shows 41 ms median frame intervals but only 2 ms
median JavaScript draw time. The prior Auto policy can interpret short
JavaScript submission as permission to increase resolution even when
frames arrive slowly. This does not establish why the phone misses frames.

The adaptive preview (`?livepacing=1`) begins at the normal 2× mobile cap.
It steps that cap down by 0.25 only between snaps, after two consecutive
samples at the same WebGL backend and backing-buffer size. Each sample
needs at least 24 active intervals, with 40% above 37 ms. Phase startup and
intervals over 120 ms do not count toward the decision. The preview holds
at or above 1.5×, does not chase individual stalls or upshift during play,
and leaves real-time controls, play resolution, and paused 4K review alone.
This is a render-budget mitigation, not a promise that GPU pressure is the
cause or that the initial snap hitch is fixed.

Compare the regular game with `?livepacing=0` and `?livepacing=1` in Safari.
Keep the camera, Live UI, power state and game mode the same. Play at least
three snaps per link, then open Game Settings → Performance Diagnostics
→ Read Report. Look for a pacing adjustment and compare the actual
WebGL frame intervals and stalls, not just draw time. After a downshift,
Reset the report between snaps and collect a fresh sample at the lower
cap if measuring its steady-state effect. The link never saves a preference.

V6.99.5 adds **Frame intervals by render size** near the top of the report.
If a downshift occurs, keep playing and read the report without resetting:
the same report retains separate counts, median, p95 and gaps over 50 ms
for each actual renderer and backing-buffer size. The data is local only,
doesn't mix a resize or interrupted interval into either size, and clears
on Reset. Compare groups with enough active samples on the same backend;
changing resolution is not itself evidence of better cadence.
