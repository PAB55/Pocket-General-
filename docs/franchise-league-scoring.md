# Franchise league team scoring

Open Season, Career or Dynasty HQ → **Leaders → Team scoring**. The new
stat book shows all 32 clubs, games included, W–L–T, total points scored and
allowed per game, scoring margin per game, and the number of recorded (REC)
versus modeled (SIM) game sources. Tap numerical headers to sort. The club
being played is highlighted. Games are normalized by included games, not
weeks (so byes and unequal schedules are handled). No games means an absent
rate, not zero; actual 0–0 scores are retained.

The view consumes the existing completed regular-season scoreboard. Games
involving your club need exactly one saved final for that week that matches
its scheduled opponent and both scores. Other games use the franchise's
existing deterministic modeled league scores. A recorded final contributes to
both clubs' game-source counts. A repeated team/week, invalid scoreboard row
or mismatched saved final is excluded for both participants. The stat book
reports included source counts, unmatched saved rows and excluded scoreboard
rows; it does not repair the standings or fabricate a missing game.

PF/G and PA/G are total scoreboard points, including defense and special
teams scoring. They are not separate offensive or defensive grades, real NFL
statistics, sacks or interception totals. Rates rank on exact unrounded
ratios after four included games per club. Ties share rank and unplayed or
under-threshold clubs have no rank. Other-club passing leaders remain the
separate existing modeled player comparison.

**Overview → League scoring context** appears only after four reconciled
recorded own finals and at least 16 clubs with four included games. It shows
both score rates and ranks among those clubs, identifies distinct top/bottom
quarter contexts when justified, and does not use a tie crossing a quartile
boundary to claim top-quarter status. This is descriptive game context, not
causal evidence about play calls, the defense, or NFL skill. No gameplay or
EPA change, save fields, repaired historical rankings or new simulation.

Tests: `node scripts/franchise_league_scoring_test.cjs`, all Franchise Node
scripts, and the touch audit `scripts/franchise_league_scoring_touch_audit.py`
at 320×658 and 390×844 with a real Dynasty final, exact mixed-source counts,
unplayed state, labeled synthetic multi-week fixture, invalid own opponent
match exclusion, ranks/coach context, sorting/scroll, reload and save
invariance. Browser testing is not actual iPhone or NFL validation.
