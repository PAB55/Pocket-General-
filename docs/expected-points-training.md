# Expected-points model: offline training gate (candidate v1)

The corrected game EPA accounting remains authoritative. This workstream does not change the live model, simulated rewards, existing saves, or browser assets.

## Target and data

This candidate approximates the published nflfastR pre-play `ep` reference value, not a realized next-score target. See https://nflfastr.com/reference/calculate_expected_points.html. It uses down, yards to go, field position, time remaining in the half, both sides' timeouts, home possession, roof and goal-to-go. Overtime is excluded. No play outcome, future scoring or post-play features enter the model. Input provenance must be established independently; hashes identify exact input bytes, not authenticity. The current 2026 Shield mirror does not supply official EP and must not be substituted.

## Local run (no GitHub Actions)

From the repository root, supply official local NFLverse CSV or CSV.gz PBP exports for 2018–2025 (https://github.com/nflverse/nflverse-data/releases/tag/pbp). Keep these and model reports outside the published game. Use Python 3 and Node.js:

```sh
python scripts/export_ep_training_data.py --output /path/ep-input.jsonl /path/play_by_play_20*.csv.gz
node scripts/expected_points_training_test.cjs
node scripts/train_expected_points.cjs /path/ep-input.jsonl /path/ep-report.json
```

The trainer uses up to 2023 for fitting, 2024 for regularization selection, and 2025 for one untouched evaluation; use only 2018–2025 inputs for the proposed protocol. Each split needs at least 10,000 eligible rows. Duplicate game/play IDs and cross-split games are rejected. The reference metric is RMSE in points, against the arcade formula and training-only historical bucket means. The candidate must improve overall held-out RMSE by at least 5% versus both baselines; subgroup gates require at least 200 records, absolute mean error <=0.35 EP and RMSE no worse than 105% of either baseline. These are provisional engineering thresholds, not proven optimal. The report includes subgroup sample counts, bias, baseline and model RMSE, split counts, input SHA-256 and candidate parameters. Exit 2 means the reference gate failed; exit 1 means processing failed. Neither a pass nor an exit code authorizes live release.

## Remaining release conditions

1. Run on verified official PBP and review coverage and source manifests; record model and exact input versions. Reference-label fidelity alone does not demonstrate independent NFL scoring calibration; the upstream EP model may itself have been fit using these seasons.
2. Build an independent realized next-scoring-event target, excluding overtime until supported. Evaluate prospective/held-out seasons and subgroup calibration. Preserve the sign from the offense's pre-play perspective.
3. Build complete pre/post context handling: elapsed clock, timeouts for both sides, possession swaps, scoring and period boundaries. Current game does not track all required context reliably. Do not invent missing inputs.
4. Compare browser/worker inference and transition parity, verify inference timing, and version EPA totals/reward traces before switching. Never blend trained and fallback values within a decision.
5. Only then run staged agent training and evaluate decision quality and simulated outcome distributions against held-out games, before scaling to one million scenarios.

The synthetic audit checks fit determinism, duplicate/leakage handling, malformed values, a shifted holdout and a fail-closed deployment gate. Synthetic labels are not NFL data. `releaseEligible` is always false in this candidate, intentionally.
