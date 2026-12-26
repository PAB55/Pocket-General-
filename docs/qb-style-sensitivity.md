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

## Actual NFL target-depth pattern comparison (V6.99.146 follow-up)

The existing rights-reviewed NFLverse 2026 Week 15 play-by-play source
(SHA-256 `299b4366c50f2f30e588ee34bbbea66e95376fe4eae440b52ae0eaf25191048c`)
contains 13,920 targeted, non-spike, non-sack regular-season throws with
finite air yards and a recorded target ID, excluding two-point attempts.
51 passers reached 50 recorded targets. The GSIS identity join to the
installed NGS player profile pack yields 50 named QBs and 13,396 targets.
The remaining qualified QB (GSIS 00-0039577, 50 targets) lacks a verified
identity in that pack and is omitted rather than assigned a name.

Four common depth categories, behind LOS, 0–9, 10–19, and 20+ yards, are
counted from actual passes and the simulated intended depth. Fractional
game depth uses exact boundaries at 0, 10, and 20 yards. Ranking uses
50 times the sum of the absolute differences in the four proportions
(total-variation percentage-point gap; 0 indicates matching shares).
Equal gaps break ties on absolute average-depth difference, then name.
No timing, defensive-gap proxy, throwing result, passer rating, EPA,
physical defaults or unverified tracking influences the ranking. Five
throws are insufficient to establish player identity or skill: one throw
moves shares by 20 percentage points. Different actual/game situations
are not normalized.

Daily Five and complete exact recent records use their own throws.
New season/career statistics record and reconcile four depth counters
against the count of targeted throws. Legacy/partial summaries without
complete counts do not qualify; average-depth benchmarks remain.
The regular/playoff final filter is unchanged and optional counters
sum only for qualified games with complete depth data. Existing outcome,
clock, rating and EPA calculations are unchanged.

The same NFLverse play-by-play file supplies actual passing attempts
(including throwaways/spikes), completions, passing yards, TDs and INTs
(excluding sacks and two-point attempts) and passer rating recomputed
from aggregate counts. All 432 shared QB/week records independently
reconcile exactly with the acquired NFLverse NGS weekly passing
summaries; play-by-play contains 34 additional QB/week records not
present in that NGS qualifying-player subset. The matched reference
outcome card identifies different sample sizes and does not feed the
style ranking.

## Unified comparison report (V6.99.150 follow-up)

V6.99.150 could show contradictory names: the initial reference cards used
four-band depth mix, but a second visible list used mean depth only, with a
remove-one check that measured the latter. In campaign modes the compact
post-snap badge also used the entire campaign totals while the detailed
post-snap report used the current game. The fix presents one named set
of three references per report, uses the same names for outcomes, and
uses current-game counts in the compact campaign badge. All-time,
career, regular-season and playoff reports retain their own scopes.

The four-band target mix is unchanged. A complete sample of 3–20 exact
throws now shows leave-one-target-out sensitivity of the actual mix
ranking, not the mean-depth-only ranking, together with the leading
gaps and sampling caveat. Large aggregate reports do not recompute
individual removals. Legacy records without complete depth counts retain
the separately labeled average-depth references; missing data does not
become zero observations. Game timing and defender-gap proxy are offered
as game context only, never as NFL matching dimensions.

Outcome cards use the same three named references and comparable
per-attempt rates (completion, yards, TD and INT) with attempts and
passer rating; raw totals remain visible for auditing. There is no
claim that a five-snap sample is a stable player similarity or that
NFL game conditions are controlled. The comparison is read-only: no
change to physics, release timing, outcome, scoring, grade, EPA,
passer-rating formula, or recorded statistics.

## QB play-style reference (V6.99.152 follow-up)

The primary comparison is no longer just target depth. A verified
2026 NFLverse dropback reference uses 36 matched QBs with at least
150 actual regular-season dropbacks through Week 15 (14,272 joined
dropbacks, from 16,406 total). The previously acquired PBP and roster
source hashes are preserved in `data/qb-playstyle-2026.js`. Every
targeted non-spike dropback has finite air yards and an unambiguous
roster position. No older acquired PBP snapshot with compatible
denominators is present, so no historical player throwback is invented.

One category per dropback: sack, scramble, untargeted pass, interception,
short RB target (under 10 air yards, including behind LOS), other behind
LOS, other 0–9, 10–19, or 20+ yards. Interception takes precedence over
depth. Untargeted NFL throws lack an identified receiver; game untargeted
throws are throwaways. Short RB target is not an observed checkdown.
Pass attempts, sacks, and QB scrambles constitute game dropbacks;
designed QB runs/hand-offs, spikes and two-point tries are excluded.
New counters must reconcile to existing attempts + sacks + scrambles,
and existing sack/scramble/throwaway/interception counts, before display.
Incomplete historic samples fall back to their available depth evidence.
Outcome stats use actual NFL passing attempts including spikes, not
dropback denominators. The game-only decision grade is not an NFL read
label and never selects a reference.

The ranking uses total variation across the nine mutually exclusive
shares, not manually weighted scores. Average intended target depth
breaks ties where available, then name. A compact result names the
closest observed QB and states one shared action category with observed
sample count/rate and the reference rate. Explain exact categories,
per-attempt outcome rates, gap, and leave-one-category-out sensitivity
inside optional details. A remove-one test for 3–20 dropbacks does not
invent the removed throw's depth (tie-break omitted). Small samples
remain preliminary, not a player identity claim or skill rating.

Heldout validation: train from Weeks 1–10 only, with >=150 dropbacks
per training QB (31 training profiles); score non-overlapping actual
chronological dropback blocks of five and twenty from Weeks 11–15.
The known QB was rank 1 in 43/726 five-dropback blocks (5.9%) and top 3
in 108/726 (14.9%); depth-only TV baseline 32/726 and 69/726. For twenty
dropbacks, rank 1 was 8/171, top 3 24/171; depth-only 6/171 and 19/171.
This modest gain and low identity recovery bar explicit similarity
claims. We report the closest observed reference, not a learned identity
prediction, crowd comparison, NFL read grade, or historical throwback.

## Outcome-independent attempted target mix (V6.99.196)

The previous nine-way comparison assigned all interceptions their own
category; an identical intended pass could change the reference just
because it was intercepted, even though the comparison screen said
passing results didn't select the style reference. The now-default
complete comparison uses eight categories. A targeted interception
retains its attempted receiver role and air-yard band, exactly as a
completion or incompletion. Sack, scramble and untargeted pass remain
distinct observed dropbacks (not necessarily QB-controlled decisions).
Passer rating, completion percentage, yards, TD, INT, EPA, mechanics
and decision grades are not changed. Old saves with picks but no
complete recorded intended-target breakdown retain the legacy reference
model explicitly labeled as including interception frequency. A complete
old sample with zero interceptions can be compared without fabricated
history. Regular/playoff and archived totals reconcile only observed
pick-target receipts.

The official NFLverse CC BY 4.0 files acquired on Dec 26 have additional
partial Week 16 events; all Week 16 is excluded here. Their SHA-256s are
recorded in the intent source metadata. All 36 prior Week 15 QB counts,
dropback totals and mean intended depths independently reconcile exactly.
The eight-category TV gap remains a descriptive distribution gap, not
an estimated probability of NFL identity. With Weeks 1–10 training
and Weeks 11–15 chronological holdout, actual known passers were first
in 40/726 and top three in 110/726 five-dropback blocks (old nine-way
43/726 and 108/726); twenty-dropback results were 7/171 and 21/171
(old 8/171 and 24/171). No accuracy gain is claimed. A separate
contextual-likelihood prototype was held because five-snap retrieval
worsened despite improvement at 20. No model is chosen after observing
the holdout. This release corrects the target-choice definition, not
an NFL identity prediction or trained read-correctness model.
