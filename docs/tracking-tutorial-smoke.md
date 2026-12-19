# NFL tracking tutorial importer smoke test

The [NFL Big Data Bowl tutorial](https://github.com/nfl-football-ops/Big-Data-Bowl#what-player-tracking-data-looks-like)
publishes one tracking game, 2017 Chiefs at Patriots (2017090700). This
does not supply charted Cover 3 assignments or substitute for the 2025
tracking benchmark. No raw sample data is included in this repository.

Put the official tutorial's `games.csv`, `plays.csv`, and
`tracking_gameId_2017090700.csv` from its Data directory in a local folder.
Run `python scripts/tracking_tutorial_smoke.py /path/to/local/folder`.

| Play | Offensive direction | Snap to release | Release to tagged arrival |
| --- | ---: | ---: | ---: |
| 68 | −x | 3.4 s | 2.1 s |
| 938 | +x | 2.8 s | 0.7 s |
| 309 | −x | 3.6 s | Missing |

The December 18, 2026 local run checked 129 consecutive frame records
across those windows, each with 11 home players, 11 away players, and one
ball. It rejected four altered fixtures: a missing frame, a missing
participant, a second release marker, and a nonfinite position. Frame
tags are collected across players; the ball row need not carry them.
Direction uses possession, official field position, and the snap ball
position only. Timing uses the tutorial's 10 Hz frame count, not the
whole-second timestamps. An absent arrival is left missing, never inferred
from the play outcome.

Nearest defender distance to the tracked release ball is a diagnostic,
not a QB-pressure estimate or confirmation that the old ball track is
accurate. These are checks on extraction and normalization only. Do not
use these three plays to tune gameplay or change the Cover 3 release gate.
