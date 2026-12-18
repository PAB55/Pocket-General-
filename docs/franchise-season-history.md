# Franchise HQ: Year-to-year history

Open Season, Career, or Dynasty HQ → **History**. The view shows the current year and the completed years retained by that save, newest first. Expand a year for recorded regular-season and playoff scores, passing and rushing yardage, formula passer rating, and total recorded EPA. The saved champion is displayed when available.

Only completed games enter the split totals. Yardage and rating are blank if a required source field is missing from a final; EPA sums only finals with scored plays and shows the number of contributing finals. Older saves that retained only aggregate stats show a clearly labeled combined line instead. No prior division standings, player splits, or missing scores are generated. Looking at history does not change the save or the game.

`scripts/franchise_archive_touch_audit.py` checks the active year, legacy archives, incomplete data, recorded postseason scores, save isolation, and mobile overflow at 320 px and 390 px.

Expand **Player logs** inside either season phase to see recorded offensive
lines by player. This uses the game logs already saved in that year, not
current roster totals. Regular season and playoffs stay separate. Player IDs
keep same-name players separate; a recorded game count counts stat lines, not
appearances. Missing logs are labeled, and logs that started mid-game are
counted as partial. No older save is changed or reconstructed.

`scripts/franchise_player_history_test.cjs` and
`scripts/franchise_player_history_touch_audit.py` cover stored log aggregation,
duplicate IDs, partial and absent logs, season rollover and reload, and distinct
Dynasty and Career saves.

Franchise HQ → **Players** starts with a sortable stat book. Choose passing,
rushing, or receiving and switch between current-roster totals, regular-season
finals, and playoff finals. Tap a player to see the finished game log. Older
finals with no records stay blank; partial logs are counted and labeled.

**Overview → Storylines** uses saved scores, playoff state, simulated division
standings, and logged QB performances. The QB storyline requires two current
QBs with at least two complete logged games and 15 attempts apiece. Stories
are generated from the current franchise state and have no gameplay effects.
