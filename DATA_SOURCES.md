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

## Published December 14, 2026: static mirror-derived preload
The checked-in `data/preloaded-2026.js` is generated from reviewed JSON assets. The browser does not need an external request for the initial 2026 schedule, roster, NGS, team context or historical game situations. Rebuild after updating source packs using `python scripts/bundle_preloaded_2026.py`.

- `data/rosters/2026.json`: 1,462 unique real player identities, all 32 clubs, including 1,110 active-status modeled-position records from [NFLverse-derived Dec 9 roster mirror](https://github.com/antonwilms/sleeper-dashboard-data/blob/main/nflverse/roster/2026.json) and 352 dated [offensive-line depth listings](https://github.com/antonwilms/sleeper-dashboard-data/blob/main/nflverse/oline/2026.json). OL listings are not independently confirmed active; special teams excluded; two defensive roles inferred. Source identity/position crosswalks and blob SHAs embedded. Ratings remain modeled; unmatched roster slots remain fictional.
- `data/profiles/2026.json`: 38 QB and 116 receiving profiles from [NFL Next Gen Stats via SportsDataverse](https://github.com/sportsdataverse/nfl-ngs-raw/tree/main/ngs/statboard), regular-season aggregate with week 14 raw files present. Receiving intended air yards is used as target-depth proxy, not pass flight distance. Physical defaults are modeled.
- `data/team-context/2026.json`: 412 team-game records aggregated from [NFLverse team context mirror](https://github.com/antonwilms/sleeper-dashboard-data/blob/main/nflverse/teamcontext/2026.json), all clubs through week 14; observed run tendencies and neutral pace feed new 2026 franchises. Not full play-level calibration.
- `data/scenarios/2026.json`: 2,011 actual pass/sack situations from 29 completed games (16 week 1, 13 week 14) from [NFL Shield game-detail mirror](https://github.com/sportsdataverse/nfl-raw/tree/main/nfl/raw/2026). Two incomplete week 14 files excluded; no coverage, route, tracking, actual EPA/WPA supplied. Scoring summaries may include conversion points on touchdowns. Simulated tactical behavior is not observed. Intermediate batch files preserve provenance. The full season play-by-play and empirical EPA/calibration table are still outstanding.

NFLverse-derived data attribution: [nflverse](https://github.com/nflverse), CC BY 4.0 where applicable; modified extracts. SportsDataverse raw data retains upstream NFL data provenance. No claim of official NFL affiliation. `scripts/preloaded_data_test.cjs` validates this published snapshot and loader, not browser deployment. Existing played franchise saves are not overwritten.

### Week 2 expansion (December 14)
Added all 16 final week 2 game-detail files (including overtime finals): 1,096 passing/sack situations, bringing the startup library to 3,107 situations from 45 games across weeks 1, 2 and 14. `data/scenarios/2026-week2.json` preserves the source blob SHAs and a separate descriptive rushing sample. The sample excludes penalty-text plays and kneels and distinguishes description-tagged scrambles: 752 other rushes for 2,789 yards, 11 gains of at least 20 yards, 79 negative gains; 59 scrambles for 412 yards. These are filtered observations, not official season totals or applied simulation calibration. Team aliases AZ/ARI and LA/LAR are normalized. No invented coverage or tracking.

### 2026 weekly archive expansion (December 14)
The archive covers 206 of 208 listed regular-season games through week 14, with 14,431 validated pass/sack situations. The existing 3,107-situation startup bundle stays available offline; 11 additional weekly files load progressively in pairs and are cached after complete hydration. Two incomplete week 14 source files remain excluded. `data/benchmarks/shield-2026-weeks3-13.json` records filtered descriptive outcomes from 161 games, not applied gameplay calibration or official NFLverse totals. No official EPA, coverage or tracking is supplied by this mirror. Run `node scripts/weekly_archive_test.cjs` to verify full hydration, partial network fallback and preservation of local official-source data.

### 2026 NFL QB throwing-pattern comparison
`data/qb-depth-2026.js` is a small derived, GSIS-joined aggregation of the already
acquired NFLverse play-by-play Week 15 snapshot documented above. It contains
50 named passers with at least 50 actual targeted throws, their four intended
air-yard band counts and aggregate passing box scores. It excludes unknown
target IDs, spikes, sacks and two-point attempts from the depth mix; the
separate passing results include spikes and throwaways and exclude sacks and
two-point attempts. Its manifest records source URL, SHA-256 and one
identity-unjoined qualified passer. Reproduce with
`python scripts/build_qb_depth_profiles.py /path/to/play_by_play_2026.csv.gz`.
Source: NFLverse CC BY 4.0; data modified and aggregated, not official NFL
tracking or a player identity/skill prediction.

### 2026 QB dropback play-style comparison
`data/qb-playstyle-2026.js` uses the previously authorized and acquired 2026
NFLverse PBP and roster snapshots (CC BY 4.0; derived aggregation; source
SHA-256s embedded). Non-spike, non-two-point regular-season QB dropbacks
through Week 15: 16,406, of which 14,272 belong to 36 named GSIS-joined
QB references with at least 150 dropbacks. Categories combine observed
target depth/receiver role, sacks, scrambles, interceptions, and untargeted
passes. Short RB targets are a measurable routing proxy, not confirmed
checkdowns. No player tracking, actual NFL read grades, crowd data, or
historical throwback. Regenerate using
`python scripts/build_qb_playstyle_profiles.py PBP.csv.gz ROSTER.csv.gz`.

- `data/rosters/2026-jersey-numbers.js`: Original filtered exact identity join of the [NFLverse 2026 season roster](https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_2026.csv.gz), [roster dictionary](https://nflreadr.nflverse.com/articles/dictionary_rosters.html), CC BY 4.0, read 2026-12-26, gzip SHA-256 `ece3274b6eb5966c2fc208a4d118debb6fdce1dfb7882754870fa32c211e1c9f`. 1,279 unambiguous exact player/name/team active week-16 jersey numbers. Visual-only 2026 listed numbers; unknown, ambiguous, other-club and later-year numbers are not invented. Reproducible via `scripts/generate_jersey_numbers.py`; no raw roster redistribution.
