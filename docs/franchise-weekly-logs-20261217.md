# Franchise HQ weekly recaps · V6.98

The Recaps tab opens on the latest completed game and keeps the rest of the current season available. A game shows final score, passing/rushing yards, recorded EPA, and player box score when captured. Regular-season recaps also show the same week's other simulated results, clearly separated. Each active offensive player's card can expand to recorded completed-game lines.

Recording uses the difference in the existing authoritative QB, receiver and running back counters around each play. The in-progress buffer is saved with the franchise; a result snapshots it, and the next game allocates a fresh buffer. The logged counters can include losses and interceptions. The feature has no effect on clock, points, player development, or the worker. Team totals and older saves remain available. Games played before recording have no invented player box score; an old game in progress is marked partial once the new version starts collecting. The UI does not invent defensive player statistics. Season archives preserve logs; the current HQ exposes the current season.

Tests cover exact deltas, repeat protection, negative yards, no mutation from reading the UI, old and partial games, both phone-width touch layouts, a real pass that closes a game, and save/restore of the resulting player box. The mobile tests use an explicitly staged fourth-quarter clock so one live pass can exercise the actual game-finalization path. This is not a physical iPhone test.

## Offensive snap mix (V6.99.55)
The Team Stats book includes separate regular-season and playoff game rows for
recorded scrimmage snaps, pass attempts, sacks, scrambles, handoffs and designed
QB runs. Run share excludes scrambles and special teams. Recaps show the same
counts and compare consecutive completed regular-season games when both have
at least 12 scrimmage snaps and designed-run share shifts by at least 15
percentage points. These are recorded outcomes, not play-call counts or causal
claims. Exact classifications must reconcile to total snaps; missing/legacy
rows are marked incomplete, never filled with invented zeros. No save
migration, write or physics change.

Tests: `node scripts/franchise_offensive_mix_test.cjs` checks reconciled counts,
legacy and inconsistent game logs, season splits, escaped labels and read-only
behavior. `CHROMIUM_PATH=... python scripts/franchise_offensive_mix_touch_audit.py`
uses a real recorded passing snap to close a game on two mobile viewports, then
verifies the recap and team stat book, explicit missing legacy data, saved
record integrity after reload, and a separately labeled offensive-mix story
fixture. This is browser QA, not native iPhone performance evidence.
