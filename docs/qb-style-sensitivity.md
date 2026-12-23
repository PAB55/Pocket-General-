# Daily Five style comparison detail (candidate)

After five completed snaps, when a QB style reference is available, a compact
expandable comparison lists the player's pre-outcome targeted-throw averages
beside the three closest stored season reference profiles. It shows release
time, tight-window proxy, intended depth and distance for all three, instead
of requiring the player to infer the gap from a single reference's bars.

For three or more sampled throws, the report removes each throw in turn and
recomputes the existing style ranking using the same reference set and the
reduced sample size. It reports how often the current leading name remains
closest and the other names observed. This describes small-sample sensitivity,
not a confidence interval, skill rating, win probability or calibration claim.
Below three targets it explicitly says the check requires more throws. No
outcome, grade, ranking methodology, simulation, EPA, save, or regular mode
has been altered. The actual box score remains separate.

Run `node scripts/qb_style_sensitivity_test.cjs` and
`CHROMIUM_PATH=/path/to/chromium python scripts/qb_style_sensitivity_touch_audit.py /path/to/baseline`.
Tests used the repository's stored 2026 profiles and actual Daily Five game
controls at 320 and 390 pixels, fixed throw choices/timing. Ten matched throw
pairs (20 actual snaps) including incompletions and interceptions preserved
all style intent, reference ranks, outcomes, EPA, passer rating and grades.
The detail is absent before the fifth snap; expanding it changes no stats.

When a measured style attribute falls outside every stored season-profile
average, the final report says "Nearest season profiles" rather than implying
a close playing-style match. It states the observed range and the player's
sample average. A deterministic five-pass fixture at both widths averaged
1.054 seconds versus a much slower season reference range; the range warning
and three-profile detail were visible, and all actual play receipts matched.
This does not imply a population-level difference or warrant changing the
pass clock. The source profiles are season aggregates, not individual throws.

December 23 live smoke: at 320 and 390 CSS px the actual five-snap
comparison warned that traits were outside the stored range, while the
summary called the references close. A near tie of ranking distances is
not an absolute match. V6.99.57 corrects the presentation on the badge
and report; no ranking, grade, physics, EPA or save change.
