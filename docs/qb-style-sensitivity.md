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

## Depth-only benchmark correction (V6.99.141 comparison regression)

The screenshot sample (1.45s, 20%, 12.8 yd) was outside the stored
2026 Week 15 season ranges for both release time (2.4995–3.2994s)
and intended air yards (5.2156–11.2992 yd). The three-axis distance
mixed game timing and actual NFL timing despite no validated common
clock or situation distribution; the tight-window proxy likewise uses
projected arrival in Daily Five but recorded/estimated separation in
older aggregate modes. A stable nearest name did not establish a match.

The correction ranks the 51 installed QB references by absolute
difference in average intended target depth, expressed in yards.
Depth has the same field-unit interpretation, not a matched
distribution. The screenshot sample's nearest average is Marcus
Mariota (11.2992 yd, 1.5008 yd gap); it exceeds every stored profile's
average. Raw game release time, tight-window percentage, and the
corresponding NGS context remain visible, distinctly labeled. Neither
timing nor window proxy selects a QB name. The report shows the stored
depth range and its sample size. No similarity claim, rescaling,
calibration, fabricated profile, or confidence estimate is made.

Cards show all four metrics (time, gap proxy/aggressiveness, depth,
depth gap) in a two-column responsive grid, including the player's
sample. No sideways scroll is needed. Leave-one-out sensitivity uses
depth only and remains descriptive. Passer rating, EPA, outcomes, play
grading, histories and saved gameplay statistics are unchanged.
