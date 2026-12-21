# V6.99.51 Daily Five decision grade vs. catch outcome
Tested release: `e3ca6115eeebece06beedbdcea95677f14d7e2abc8db5f8293dc6de0b3a3a090`.

The existing coaching, Daily Five reveal, passer rating, and recorded EPA
tests passed; none alone exercised a paired catch draw through Daily Five.
The targeted Chromium audit serves the *same* local code twice, replacing
only the receiver catch-draw expression in each intercepted browser/worker
script in memory (0 vs 1, boundary values for diagnostics only). No production
edit, seed change, or site write. Its selection rule seeks the first reachable
and uncontested-by-contact result pair with identical recorded attempt geometry
and no modeled aim miss; this is a causal probe of catch outcome, not drop-rate
calibration or a random estimate. The Daily Five date is fixed; all releases
are .95s, with three pocket and two right rollout reps.

| Concept | Type | QB grade in both | Caught arm | Uncaught arm |
|---|---|---:|---|---|
| Double Out | Touch | 196 | 19-yard TD | Drop |
| Drive | Bullet | 135 | 5 yards | Contested breakup |
| Quick Game | Touch | 200 | 23 yards | Drop |
| Yankee | Touch | 188 | 21 yards | Difficult catch, incomplete |
| Pivot | Touch | 131 | 6 yards | Difficult catch, incomplete |

All five grades and full category breakdown, reference/ranked alternatives,
recorded release position evidence, catch/pick/accuracy estimates, and actual
catch-attempt geometry were identical. Reference worker had finished before
release in all 10 instances. Both complete Daily Five ranks matched exactly
across 38 bundled references, with Love, Penix and McKee the same close style
matches; modeled release/target profile was 0.95s / 40% tight / 9.27 yd.

Actual evidence and stats changed: 5/5, 74 yards, 1 TD, 0 INT and 158.3
passer rating vs. 0/5, 0 yards, 0 TD, 0 INT and 39.6; recorded EPA was
+6.468 vs. −3.805. Per-snap outcome explanations and the separate
rating-based performance ranking changed. These are intentionally extreme
paired test results, not an observed NFL drop distribution.

Browser source separates pre-outcome intent in `throwBall` /
`dailyStyleDecision`; `finish` ranks forecast reads at the recorded release
and calls `settledSnapEPA` / `recordStats` on the realized play.
The tested displayed Daily Five ranking specifically consumes
`dailyStyleHistory` via `liveQBMatch(..., true)`; legacy history and non-Daily
style aggregation are outside this claim. No native iPhone,
interception, off-target or deflection branch verdict implied.

Run locally with Playwright and Chromium:
`CHROMIUM_PATH=/path/to/chromium python3 scripts/qb_catch_draw_invariance_touch_audit.py`.
Optionally set PAIRED_REPORT to save full test evidence. No GitHub Actions.
