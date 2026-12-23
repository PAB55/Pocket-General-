# Franchise receiving workload · recorded targets

Open Season, Career or Dynasty HQ → **Team Stats → Receiving workload**.
Regular season and playoffs get separate player tables: targeted games,
targets, target share, receptions, yards, yards per target and TD. Targeted
games count games with a recorded target, not appearances. Target share uses
the game's recorded `readCount` (targeted completions, misses and picks), not
all attempts: throwaways are excluded. Player identity comes from saved
player IDs; prior-roster players still appear if their finals are recorded.

A final qualifies only when its complete player log starts at snap zero,
tracks exactly the team's saved snap count and sums to the team's recorded
targets, completions, passing yards and pass TDs. Missing, partial, duplicate
or inconsistent games are excluded rather than imputed. The table's coverage
states the number of unambiguous reconciled weeks over saved weeks per
phase. A reconciled game with no targets contributes to coverage but not to
the target denominator. Negative yards are retained.

**Recaps → Receiving workload** identifies the receiver(s) with the most
recorded targets and shows the largest target-share change of at least 20
percentage points between adjacent saved regular-season finals with ten or
more targeted throws each. An intervening unreconciled final prevents a
comparison. A player with no recorded targets in a fully reconciled game
contributes zero to that game's receiver share, not an inferred appearance.
Tied changes prefer the player with more targets in the later final. The
note describes observed usage only, not who called the play, changed routes,
caused the role shift or was on the field. No stats, gameplay, save schema,
EPA or opponent model changes.

Tests: `node scripts/franchise_receiving_usage_test.cjs`, the full existing
Franchise Node suite, and `scripts/franchise_receiving_usage_touch_audit.py`
at 320×658 and 390×844. The touch audit starts Dynasty and plays one actual
final snap per width before using labeled synthetic fixtures for two saved
regular-season finals, a partial log and a separate postseason final. It
checks true touch navigation, actual game reconciliation, share totals,
storyline, reload, scroll container and unchanged browsing saves. It is a
browser test, not actual NFL outcomes or a physical iPhone result.
