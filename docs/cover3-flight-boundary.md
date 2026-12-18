# Cover 3 early-drop replays: reach cutoff

Run `node scripts/cover3_bail_flight_trace.cjs` for all five regression
fixtures. The trace was compared against uninstrumented output for each
arm. These fixtures diagnose the rejected early-depth experiment; they
are not a test of a production change.

On the four throws that depended on the flight preview, the exact same
defender started pursuit on the same tick (0.30 s). The first lost
pursuit tick was not a change in inferred receiver, primary defender or
release gap. Each time, the closest projected intercept was above the
allowed reach by just 0.001 to 0.033 yards. The first lost ticks were
0.467, 0.517, 0.383 and 0.700 seconds into the four flights.

The shipped preview generated a tip on one play, two missed contact
opportunities and one incompletion without contact. The early-depth
variant generated no contact opportunities on those four. The fifth
throw had no assisted pursuit in either arm.

Next test: short hysteresis for a defender who already started pursuit,
with no change to legal contact or initial eligibility. Freeze controls
before testing: these four cases only diagnose the mechanism; a fresh
split must improve deep outcomes without changing clean-open outcomes
or inflating interceptions. No production worker or browser code changed.
