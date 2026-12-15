# Private tracking expert training

Use the NFL Big Data Bowl 2025 (2022 season) files only under terms that permit your intended use. Keep raw files and trained outputs private pending rights review. The current repository contains no actual tracking training results.

Place `games.csv`, `players.csv`, `plays.csv`, `player_play.csv` and `tracking_week_1.csv` through `tracking_week_9.csv` (or gzip variants) in a private directory. Run:

```sh
node scripts/train_tracking_experts.cjs /path/to/private/bdb > /path/to/private/tracking-experts.json
```

The CLI reuses the existing complete 22-player five-route importer, retains position metadata, splits games before fitting, and compares 0.2-second velocity prediction with constant-velocity extrapolation. This is a shadow experiment; it does not modify gameplay. Each role must pass baseline validation before any further integration experiments. The current importer excludes designed runs and post-release movement.

Sources: https://www.kaggle.com/c/nfl-big-data-bowl-2025/data and https://github.com/ThompsonJamesBliss/nfl-big-data-bowl-regional-event-data (alternate schema, not accepted by this importer).
