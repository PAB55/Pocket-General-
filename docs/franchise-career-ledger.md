# Franchise player career ledger

History → **Compare one player across years** now shows a compact Career
Stat Book with separate passing, rushing and receiving categories whenever
qualified player lines exist. Each category separates regular and playoff
finals into per-year rows and a **Recorded total**. The totals pool counts
and denominators: yards per attempt/carry/target, catch percentage, and NFL
formula passer rating are computed from recorded counts rather than mean
season rates. Game counts are games with a category opportunity (or sack
for passing), not appearances; no rate without a recorded denominator.

A usable final has an unambiguous week and valid final score. A qualified
log starts at snap zero, tracks the entire saved team snap count and has
unique player IDs and internally valid sparse counting fields. Missing,
partial, duplicate and inconsistent logs do not supply counts. A missing
player line is unavailable rather than zero; real zero and negative-yard
counts inside recorded opportunity lines are preserved. Each season and
phase displays qualified log coverage. Duplicate archived years are excluded.
The older textual saved-log summaries remain below the new ledger and can
show legacy lines whose exact team snap counts were not retained. Totals
are recorded evidence from this franchise save, not complete career stats
or NFL observations. No gameplay, worker, EPA, save or identity changes.

Players → select a row → **View career stats** takes the current player ID
to the existing cross-year History selector if a strict ledger is available.
Draft history still opens exactly the same selector by saved player ID.
Distinct same-name players and departed players remain separate.

Tests: `node scripts/franchise_career_ledger_test.cjs`, all Franchise Node
scripts, and `scripts/franchise_career_ledger_touch_audit.py` at 320×658 and
390×844. The latter runs an actual Dynasty final snap after a synthetic
archive fixture and verifies player-card and draft deep links, pooled
receiving and rushing counts, separate playoff rates, partial/legacy gaps,
same-name identity, reload, scroll containment and unchanged browsing saves.
This is a browser touch audit, not a physical iPhone test.
