# Deep passing: read quality versus outcome calibration

This is an offline audit plus a Film Room wording change. It does not change
coverage, throw placement, catch odds, receiver grades, or interceptions.
Do not treat simulated or charted bins as targets for a global INT boost.

## Reproduce

```sh
node scripts/deep_window_audit.cjs 192
python scripts/nfl_deep_window_reference.py path/to/locked/source_files
node scripts/deep_window_feedback_test.cjs
```

The simulator audit uses two disjoint scenario-seed sets (384 scenarios),
six coverages and four fixed times. All 15 throws are evaluated in each
available window with diagnostics. Separate CPU selections across four
decision policies are reported as a check on the mix of throws chosen.
The chart comparison uses [FTN charting](https://github.com/nflverse/nflverse-data/releases/tag/ftn_charting)
and [nflverse play-by-play](https://github.com/nflverse/nflverse-data/releases/tag/pbp).
It covers 2024 and 2025 regular season plus the available 2026 data through
week 14; exact file hashes and filtered sizes are in the JSON. The two
populations differ in situations, coverage, QB behavior and conditioning.
A charted contest or recorded hit is not identical to simulated separation
or rusher distance.

## Results

| Same scenario, release and depth band | Pairs | Safer complete | Risky complete | Safer INT | Risky INT |
| --- | ---: | ---: | ---: | ---: | ---: |
| 20–29 air yards | 347 | 209 | 112 | 0 | 67 |
| 30+ air yards | 115 | 78 | 38 | 0 | 14 |

Pairs were selected from the existing forecasts **without inspecting actual
outcomes**. The safer option had at most 4% estimated pick risk, the risky
option at least 8 percentage points more, and its projected catch chance
was no higher. Results show that these synthetic decision comparisons
discriminate; they are not overall target-selection rates or independent
player forecasts. Reused scenarios/receivers are correlated.

The two CPU samples combined completed **92 of 141** throws of 30+ air yards
(65.2%). The 2024–25 chart sample completed **429 of 1,462** (29.3%); the
partial 2026 sample **192 of 615** (31.2%). Even among in-pocket throws with
no recorded hit, 2024–25 completed about 30% at this depth. The gap recurs in
both simulator sets. It is a signal to examine safety reach and the mix of
launch windows, not a license to force the game to the NFL aggregate.

At **2,878** deep attempts with exactly zero forecast pick probability,
**13** resulted in a pick; all 13 were off-target throws. The unmodified
estimate runs along the intended trajectory and is not a guarantee that a
different trajectory cannot be intercepted. Film Room and Teach Tape now
say **none projected** instead of showing **0%** for that case. They also
flag the deep throw that looked open at release but was projected to close
by the catch. Browser smoke checks kept all 15 options available on two
touch-sized viewports.

The next gameplay test should isolate why 30+ yard receivers have so much
room at arrival, and preserve open throws when the secondary is beaten.
Do not merge the earlier aggressive safety prototypes simply to match the
chart completion rate.
