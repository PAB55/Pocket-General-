# Recorded EPA v3 (regulation)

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
spot). Time advances to the play's end; a half/game expiration has no remaining EP,
but points still count. Kick spots, seven-point touchdown convention and end-of-play
clock are still simulator conventions. Between-play runoff, overtime, stadium, and
timeouts are not modeled as EP features. Missing regulation context is unscored.
Historical feeds cannot change the source of the recorded model halfway through a
session. Previous EPA aggregates are preserved separately without changing any
pass/rush results or statistics.

Pre-throw values and QB grades remain unchanged; displayed throw-option estimates
are decision projections, not the new recorded result. The physics worker is not
a second implementation of recorded EPA; its existing forecast code is unchanged.

## Evidence and limits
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
and does not validate simulator kick/clock rules or EPA on excluded scoring plays.
Scoring and terminal rules have separate accounting tests.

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
node scripts/epa_accounting_audit.cjs
```
