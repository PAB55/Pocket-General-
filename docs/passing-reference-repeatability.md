# Passing reference repeatability: standard Daily Five

December 18, 2026, 10:43 p.m. ET. Live baseline V6.99.24, worker 715.

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/reference_browser_probe.py chromium . reference
```

Two clean Chromium touch contexts (390×844) played the same Daily Five
with a fixed date and receiver/throw style at 0.95 simulated seconds.
Snaps waited for the displayed pre-snap shift to settle. This diagnostic
uses the normal play/throw handlers and local assets, with optional JSON
data requests blocked on both sides. It does not claim native iPhone
performance. Hooks compare the synchronous reference at snap and at the
whistle, and optionally prevent only the passing reference worker from
starting. They add extra computations; do not use this run as a latency test.

| Snap | Coverage | Grade, worker / fallback |
|---|---|---:|
| Double Out | Cover 3 | 198 / 198 |
| Drive | Cover 2 | 130 / 130 |
| Quick Game | Cover 3 | 200 / 200 |
| Yankee | Cover 3 | 166 / 166 |
| Pivot | Cover 1 | 131 / 131 |

All five worker references were ready at post-play and all five opposing
plays used fallback. In each matched pair, the references had identical
best choice, per-receiver shortlist, release, probability and expected value.
The at-snap and post-play synchronous scans also matched. Actual outcome,
yards, release, recorded EPA and passer rating matched exactly. This excludes
reference worker availability as the cause **in these fixed pocket throws**.
No game or scoring change was made.

The existing reference-worker transaction test passes. Its separate
source-text drift test fails on baseline: it extracts from browser
`calculateEPA` through `epaFmt`, now including browser-only recorded EPA
helpers. The actual `calculateEPA` bodies match. Do not use that failure
to infer a behavioral mismatch.

Next audit: repeat the same fixed manual rollout in clean contexts,
compare exact recorded alignment/timeline (not just outcome) and each
grade component. The neutral pre-snap timing comparison is intentionally
disabled when extended, so capture same-release alternatives and modeled
escape value, rather than rewriting the passing reference.

## Matched manual rollouts (December 18, 11:39 p.m. ET)

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/rollout_grade_touch_audit.py chromium
```

Replayed the same five settled setups, manually extending at 0.55 and
releasing a touch pass to the same receiver at 0.95 simulated seconds.
One arm used the deployed rollout trajectory worker. The other forced
only that rollout to use the existing main-thread fallback; all other
worker handling was unchanged.

All five pairs matched bit-for-bit across the 721 frames of player
positions and matched pocket limit, contact time and contact rusher.
Actual outcomes, recorded EPA and rating, grading components, modeled
pass choices and escape choices all matched. Per-snap grades were 200,
153, 146, 131 and 167 in both arms. This excludes rollout trajectory
fallback for these matched setups; it does not prove every alignment,
pre-snap input or control configuration is repeatable. No score change
or live patch is warranted by either fixed-input audit. Keep the harness
as a regression check, and reopen on a concrete reproducible example.
