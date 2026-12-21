# Pinned 2026 Daily Five deck prototype

This is a research candidate, not the live version. It addresses the demonstrated same-date
scenario mismatch between cold and warm archive states. No changes to the catch resolver,
worker, grades, EPA formulas, stats, live renderer, or controls.

- Standard and Elite use separate deterministic draws from the 2026 game situations already
  bundled with the app, without replacement; Elite retains its modeled fourth-down finale.
  Choosing a stable date pins the game state, calls, formations and routes, not a promise that
  different QB/difficulty or player-calibration settings give identical outcomes.
- Async supplemental ingestion, imported scenario packs, and previously played IDs do not
  replace a default-2026 Daily setup. No network request is added to the snap path. Other
  selected years and modes keep existing source selection and supplemental archives.
- The calendar is still UTC. A set started before midnight retains its day until a new set;
  reloading returns to snap one of the current UTC day, not to a saved in-progress snap.
  Consistency is within a bundle version; a later bundle can intentionally change the card.
- Test at 375 and 390 CSS px in Chromium, cold, fully loaded with same IDs marked used, and
  archive arriving after the first card. Compare five scenario IDs, seeds, layouts, scoreboard
  and provenance for both levels; verify reload, midnight reset, original game evidence and
  the Elite fourth-down finale. This does not qualify physical iPhone frame timing.

Run `CHROMIUM_PATH=/path/to/chromium python scripts/daily_pinned_deck_touch_audit.py 390`.
The normal next gate is same-input physical outcome parity with calibration held fixed, plus
a smoke check that Coach/Season supplemental selection remains unchanged, before any release.
