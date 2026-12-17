# Recorded in-game EPA (regulation)

## What was wrong
The earlier fix corrected the sign and scoring transitions. It did not replace
the expected-points inputs. The live 2026 pack has no official EP column, so
the normal 2026 flow used the arcade formula. Uploaded PBP could substitute
10-yard field-position averages and switch back to arcade whenever one bucket
was sparse. Neither default had a time-sensitive EP model.

## What changed
Displayed and accumulated EPA for a completed regulation play uses a fixed EP model
with down, exact distance, field position and seconds remaining in the half.
One model evaluates both states. From the original offense's perspective:
`EPA = signed points scored + next possession sign × next EP − pre-snap EP`.
The next state comes from the recorded result (including the interception return
spot). In campaign modes, the same simulated clock policy used by gameplay advances
EPA through any runoff before the next scrimmage snap on a retained possession.
If time expires before another play, no EP carries across a half or regulation end;
points scored still count. Opponent-drive runoff is not attributed to the player's play. Kick spots, seven-point touchdown convention and end-of-play
clock are still simulator conventions. Overtime, stadium and timeouts are not EP model features. A campaign's timeout
clock policy still governs whether time runs off before the next snap. Missing regulation context is unscored.
The post-play card now labels the snap EPA separately from the running total.
Historical feeds cannot change the source of the recorded model halfway through a
session. Previous EPA aggregates are preserved separately without changing any
pass/rush results or statistics.

The QB grading formula, read rankings, pre-snap references and live physics
outcomes remain unchanged. Film Room's **Every throw** panel separately projects EPA at
the actual release (or throwaway): the weighted mean of catch, incompletion and
interception EPA, using those same modeled play consequences and the recorded
EP model. Catch uses one pursuit path, incompletion uses the trajectory's
ground time, and interception runs one return through the same chase and
tackle simulation as live play, starting at the highest-weight projected pick
opportunity. Touchbacks and return touchdowns use the same scoring and
possession transitions as a recorded play. This is a representative branch,
not an estimate of the entire return-yard distribution.
If a positive-probability branch has no modeled state, the projection is not
displayed. A zero-probability branch does not need a modeled spot. Overtime
projections are unscored. The highest projected EPA is distinct from the top
graded QB read, and no projected EPA enters the running total.

## Evidence and limits
Return-only audit: 6,405 deterministic throws at 427 releases across six
coverages. Of 240 realized interceptions, 230 had a modeled pick branch.
On those paired picks, mean absolute error against the game's recorded pick
EPA dropped from 0.315 to 0.052 points. This holds the pick conditional and
uses the same physics on both sides; it is **not** independent NFL calibration
or a calibration of the chance of an interception. The unmatched 10 remain a
forecast limitation. This sample contained 21 matched touchbacks but no
pick-sixes; a separate forced-case test covers pick-six, touchback, sideline
and unimpeded return. Added projection work in the Node audit was about
4.1 ms at p95 per full set of throw options, not an iPhone measurement.

Fit to 228,181 published pre-play `ep` labels, 2018–23, using a fixed ridge penalty
0.1 and no outcome features. On 37,967 eligible 2025 pre-play reference rows, EP
RMSE was 0.259 vs 0.505 arcade and 0.325 historical buckets. No 2025 rows were
used to fit the weights. The existing richer offline model requires context the
game doesn't consistently know. This model does not substitute invented context.

Separate audit: 29,631 consecutive same-half 2025 nonscoring scrimmage transitions
for which both nflfastR EP labels reconcile to the published EPA. With the actual
next-snap state and clock, EPA RMSE was 0.163 vs 0.331 arcade. On the 664 eligible
possession changes the numbers were 0.394 vs 0.601. This checks fidelity to the
published reference on that subset; it is not independent next-score calibration,
and does not validate simulator kick/clock rules. Scoring and terminal rules
have separate accounting tests.

Additional 2025 reference diagnostic: 4,127 same-half scoring/kick cases, with
the observed clock and the actual ensuing snap spot on punts and misses.
Using the game's modeled start after scores, error vs the prior arcade formula
fell on TDs (0.716 → 0.296, 1,332), field goals (0.568 → 0.296, 851),
pick-sixes (0.892 → 0.459, 29), and safeties (1.546 → 0.440, 7). Punt and missed
FG improvements use the observed successor state, **not** simulated kick
placement. A 35-yard scoring-kickoff counterfactual is reported independently,
not selected or deployed based on the reference results. Modern [NFL kickoff
rules](https://operations.nfl.com/rules-officiating/featured-rules/) can yield a
35-yard touchback; Pocket General's ordinary scoring kickoff is modeled at the
25. EPA uses that same actual game spot rather than valuing a possession the game
doesn't create. Kick simulation and overtime remain separate work.

A 13-case regression directly exercises the campaign clock transition and recorded
EPA together, including a clock-running final scrimmage play, incompletion,
timeout, two-minute warning, end of quarter and scoring/possession changes.

Source: [nflverse NFL play-by-play](https://github.com/nflverse/nflverse-data/releases/tag/pbp)
and [nflfastR expected points](https://nflfastr.com/reference/calculate_expected_points.html).
Modified derived model; no raw play-by-play redistributed. Input compact JSONL
SHA-256 `f137f70a0987e41f26e75e74b16d1ac20b4c331e6fa0d387231df46c71cbbc1f`;
2025 PBP gzip SHA-256 `c5d8ea60b5b9163a6db133a0a7a868fb4a325cda03a22e9e1cf620a6868ac280`.

Reproduce locally (no Actions):
```sh
python3 scripts/export_ep_training_data.py --output ep-input.jsonl /path/play_by_play_20{18,19,20,21,22,23,24,25}.csv.gz
node scripts/train_game_ep.cjs ep-input.jsonl report.json
python3 scripts/recorded_epa_reference.py /path/play_by_play_2025.csv.gz > reference.json
node scripts/recorded_epa_test.cjs reference.json report.json
python3 scripts/recorded_scoring_reference.py /path/play_by_play_2025.csv.gz > scoring.json
node scripts/recorded_scoring_test.cjs scoring.json
node scripts/film_projected_epa_test.cjs
node scripts/film_return_kernel_test.cjs
node scripts/film_return_epa_audit.cjs 20
node scripts/campaign_epa_clock_test.cjs
node scripts/epa_accounting_audit.cjs
```
