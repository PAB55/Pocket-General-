# Franchise player comparisons (V6.99)

Season, Career and Dynasty's Players tab can compare two current-roster
players within a recorded passing, rushing or receiving category. The table
puts the sample size alongside completion rate, passer rating, yards per
carry or target, and the applicable counting stats. A category needs two
recorded players; unavailable rates display a dash rather than zero. Season
totals can include the current game. No modeled opponent player lines,
historical backfill or new save fields are used.

Tests: `node scripts/franchise_stats_hub_test.cjs`, franchise game logs,
Coach/Dynasty, campaign EPA clock, and worker parity. The existing weekly
touch audit now also selects different quarterbacks at 320×658 and 390×844,
checks recalculated rates and table width, and verifies browsing does not
write a save. The browser fixture supplies two backups to exercise selection;
it does not represent live NFL stats. No physical iPhone performance claim.
