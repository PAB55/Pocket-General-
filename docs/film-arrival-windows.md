# Film Room: compare arrival windows

After a pass, open Compare every throw, then Compare arrival windows.
The collapsible panel starts with the receiver you chose. Selecting a
different receiver's lane updates the panel; returning to the recorded
play restores its original receiver. A throwaway has no initial target.

For each bullet, touch, or lob at the same release, show the time in air
and separation at the modeled direct catch window, when one exists.
The release and catch-window distance both measure the nearest
defender, including rushers. This is not the recorded outcome or the
clock at the end of a run after catch. No direct catch window does not
rule out a catch off a tipped ball. Missing model values stay missing.

The small snapshot comes from the same forecast already run to grade
options. Opening or switching the panel does not start a new simulation
or worker. No changes to physics, probability, grades, or EPA. The
production worker is identical. This does not include the separate
experimental off-target mixture forecast.

See the branch-only paired-trajectory audit for why this matters: in
one Cover 4 SNAG example the same target had 5.76 yards at release.
The bullet reached its catch window in 0.36 s with 5.79 yards of room;
the lob reached a higher, tighter window after 1.08 s with 3.98 yards.
On designed deep controls the longer arcs could instead create more room.

Validation: `node scripts/film_every_throw_test.cjs` checks unavailable
and zero-valued evidence. `scripts/film_arrival_windows_touch_audit.py`
compares five actual plays against the baseline, uses the Film Room touch
controls and checks that the panel agrees with saved inputs while preserving
the recorded outcome, grade, EPA and passer rating.
