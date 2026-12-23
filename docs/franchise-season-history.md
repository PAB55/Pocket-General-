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

**Team Stats** has a sortable game log with regular-season and playoff
splits, points for/against, recorded yardage, passer rating, and EPA.
Missing yardage or rating inputs do not get counted as zero. EPA cards
show how many finals contributed to the total. The older advanced
efficiency, game detail, and modeled scoring views remain expandable.

**League Leaders** uses the same sortable layout for regular-season passing.
Your team's recorded totals and opponent simulated box scores are labeled
separately. Completion rate and passer rating require at least 10 attempts.

**Franchise Wire → Weekly timeline** follows each saved final in order,
showing when streaks start or end and how the division rank moved in the
current year's modeled standings. Archived years also have a timeline
under **History**, rebuilt only from their saved scores. Archived
division ranks aren't reconstructed. Reading the timeline writes no
data and has no gameplay effects.

Before an active matchup, **What’s at stake** can show the latest saved
head-to-head score, an active streak, and playoff stakes. For a division
opponent with both records available, it shows the games-back change
from a head-to-head win or loss, not a clinching forecast or tiebreaker.
Byes and finished games do not show a next-game preview.

**Game Results** includes the finished game's Franchise Wire headline,
using the same saved score and streak as the timeline. The season finale
also shows the stored champion. **Weekly Recap** opens the current
franchise's recaps without advancing the schedule.

**Recaps → QB Depth Chart Follow-up (V6.99.26)** connects a manual QB
promotion to the first completed game with a fully tracked passing line
for that player. A later recorded QB change cuts off attribution to an
earlier promotion; same-week changes of unknown order relative to the
game are not inferred. Partial, missing, and zero-attempt lines are not
used. This is not a claim about who took the first snap. Existing saves
and player stats are read-only. Verified in the Dynasty hub at 320×658
and 390×844 with a manual promotion, reload, and saved box score.

**History → Compare seasons · scoring (V6.99.29)** places the current
season next to the archived seasons. Each row gives the number of saved
regular-season finals, points scored and allowed per game, and scoring
margin per game. Rates account for unequal numbers of saved finals;
they are not a forecast of the rest of the season. Playoffs, missing or
ambiguous scores, and legacy totals without finals do not enter the
comparison. Dynasty and Career are separate and opening the comparison
never writes to a save.

`node scripts/franchise_season_scoring_test.cjs` covers missing final
scores, duplicate weeks, zero-point games, partial archives and playoff
exclusion. The archive touch audit checks the actual table and save
isolation at 320×658 and 390×844.

**History → Compare seasons · offense** compares saved regular-season team
offense by year. Passing and rushing yards per game use usable finals only
and are suppressed if a final lacks that yardage field. Third-down conversion
rate is weighted by recorded attempts; a zero-attempt sample does not have
a rate. EPA/play is weighted by recorded scored plays using the current EPA
schema only. Separate log-coverage columns show the number of contributing
games over usable finals. Duplicate weeks, playoff results, invalid scores,
and legacy season totals without finals are excluded. These are simulated
game stats, not NFL observations. The view does not change saves or gameplay.

`node scripts/franchise_season_efficiency_test.cjs` checks the aggregation;
`scripts/franchise_archive_touch_audit.py` checks the actual mobile view.
