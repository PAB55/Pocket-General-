# Daily Five NFL quarterback comparison

After the fifth snap, the report compares the player's completions, passing
yards and targeted passer rating with NFL examples containing the same number
of targets (three to five) in the same average target-depth band: under six,
six to under 12, or at least 12 yards from the line. It shows the NFL median
and optionally the middle 80% of those samples. With fewer than three targets
it reports the player's line without finding a match. If current NFL QB
profiles are available, it can show up to two QBs whose season-average
intended depth was within one yard. Those examples compare depth only.

The reference includes 33,675 regular-season targets in 1,307 QB-game
groups from 2024–25. Within each group, eligible targets are sorted by play
ID, then split into non-overlapping windows for each length independently.
The generator uses [nflverse play-by-play](https://github.com/nflverse/nflverse-data/releases/tag/pbp)
joined to [FTN charting via nflverse](https://github.com/nflverse/nflverse-data/releases/tag/ftn_charting).
Only charted passing attempts with an air-yard value are eligible.
It excludes spikes, throwaways, two-point attempts, and non-pass plays.
Source checksums are in the generated file. Regenerate without fetching
anything from the game:

```sh
python scripts/build_qb_five_reference.py path/to/locked/source_files > data/benchmarks/qb-five-reference.js
node scripts/qb_five_comparison_test.cjs
```

Targeted passer rating excludes throwaways on both sides; the ordinary
session rating still counts them. Decision grade and release timing are
game metrics only. The NFL comparison does not control for down, opponent,
coverage, pressure or target separation. Daily Five situations are
assembled across games, so these are descriptive reference windows, not a
projection, a skill grade, or a matched NFL drive.

## Related presentation fix in this candidate

A committed pass, carry or return now has a 120 ms presentation step cap;
an active QB read stays at 50 ms. Release, arrival, exchange and end-of-play
still use recorded event times. No throw odds or physics changed.

In a 390 × 844 Chromium smoke test with ~80 ms added before each flight
frame, the same Cover 2 practice lob took 2.70 s to show arrival on the
baseline and 1.46 s on the candidate (1.35 s nominal). The exported
physical outcome and catch geometry matched exactly and both files replayed
offline. This shows less slow-motion drift when frames are late, not a fix
for the underlying rendering stall or validation on a physical iPhone.
