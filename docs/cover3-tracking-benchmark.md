# Cover 3: NFL tracking baseline, pre-release

Run `node scripts/cover3_tracking_benchmark.cjs --self-test`, then
`node scripts/cover3_tracking_benchmark.cjs /path/to/private/bdb2025`
when the original permitted CSVs are available. See the
[NFL Big Data Bowl 2025 data dictionary](https://www.kaggle.com/c/nfl-big-data-bowl-2025/data)
and [private import workflow](tracking-experts.md). No download, raw
coordinates, identifiers, or real data results are included here.

Hold out 2022 weeks 7–9. Require one charted defender in each deep
third (3L/3M/3R). Use physically opposite snap positions for the
outside defenders; reject ambiguous positions rather than guess a
role from depth at release. Sample the widest eligible WR on each
side with an outside alignment and a downfield stem at release.
This is a geometric matchup, not a claim of man assignment, intended
target, air yards, or pass outcome. Measurements stop at release.
The existing importer restricts personnel and drops missing tracking.
Report only aggregate strata with at least 30 observations and six
games; never pool undersized strata silently.

Record outside-third depth and width relative to the receiver, the
fraction one yard ahead, downfield speed, heading over the final 0.3 s,
and middle-third distance. Then match simulation strata on release
time, alignment, receiver depth/speed and coverage assignments to
compare. This step prepares the observed baseline; it does not
compare trajectories, tune parameters, or change the live game.

Validated reflection, chart ambiguity, duplicate exclusion, week
holdout and aggregate thresholds with synthetic fixtures. The official
CSV endpoint returned HTTP 401 without authentication. Do not substitute
nflverse play summaries for missing player-position traces or accept
competition terms on behalf of someone else.
