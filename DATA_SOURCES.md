# Historical scenarios: sources and limitations

The scenario library contains eligible regular-season and postseason NFL dropbacks/pass plays for each available season from 2018 through 2026. It extracts only the fields used by the simulation, not the original play result. Each row retains the original game ID and play ID.

- Play-by-play: [nflverse/nflfastR](https://nflreadr.nflverse.com/reference/load_pbp.html), CC BY 4.0 as applicable.
- Participation: [NFL Next Gen Stats via nflverse (through 2022); FTN Data via nflverse (2023 onward)](https://nflreadr.nflverse.com/reference/load_participation.html), CC BY-SA 4.0. The extracted participation-derived columns in the scenario library are redistributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). These rows are a modified, joined and filtered extract, not an official NFL product.
- Original coverage tags, formation, personnel, pass-rusher count and box count are kept when present. The game currently implements a subset of charted coverage types, so unsupported or absent coverage is simulated. Actual route trajectories and precise player coordinates are not supplied by this data.
- Missing seasons and latest imported week are recorded in the manifest. A season in progress is necessarily incomplete.

Build all available records, without a sampling cap:
```sh
python -m pip install nflreadpy
python sync_scenarios.py --coverage --split --output data/scenarios --require-all
```
The game loads the selected season's JSON on demand. No API key is required. The workflow must successfully complete before any real historical data is available on the site. The GitHub Pages branch deployment may require a regular push after a workflow-generated commit (commits made by GITHUB_TOKEN do not trigger a branch-based Pages build).

## 2026 franchise fixture preload
`data/schedules/2026.js` is a compact extract of [NFLverse nfldata games.csv](https://github.com/nflverse/nfldata/blob/master/data/games.csv), with the source Git blob SHA stored in the pack. It contains 272 regular-season fixtures (18 weeks, 17 games per team) and each club’s last recorded starter QB identity through week 14. No actual scores are included. This does not establish active roster status or player ratings. The full active roster and Next Gen Stats remain separate imports.

If the official 2026 roster package and direct NFLverse feed are unavailable, the browser may attempt the public ESPN team roster endpoint (32 clubs, current season only). This is an unverified network fallback until tested on a real browser, not a published NFLverse snapshot. ESPN-listed identities do not prove game-day active status, and their IDs use an `espn:` namespace. Modeled injuries, contracts and player attributes are never represented as source data.
