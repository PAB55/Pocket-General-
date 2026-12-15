# Pocket General

Mobile-first quarterback simulation and film study. Independent of McCoy AI.

## Play on iPhone
Enable GitHub Pages in Settings → Pages → Deploy from a branch → main → / (root). Open the published URL in Safari. No Python or local server is required to play the baseline game.

## Controls
Motion, audible, hot routes before snap. Select a receiver to freeze the play; choose bullet, touch or lob. Extend, scramble or throw away under pressure. Numerical coach grades and film room. All-22 and helmet views; HD/4K; Daily Five, Unlimited and Full Drive.

## Data
2018–2026 season selector, default 2026. Generic profiles until real data is imported. The labeled 2024 demo snapshot is unverified. To import locally: `python3 -m pip install nflreadpy`, then `python3 sync_data.py`. Review applicable source data terms before redistributing imported data. The importer requires all nine seasons to succeed before replacing the data slot. The live import is not yet verified. The simulation is heuristic; physical and defensive attributes are not calibrated NFL tracking measurements. Season selection does not reconstruct historical games. Player comparisons are provisional style distances, not skill ratings or probabilities.

## Local play
`python3 -m http.server 8765 --bind 0.0.0.0` from this directory, on trusted Wi-Fi only. Open the computer's LAN IP on port 8765 on your phone. Stop with Ctrl+C. Do not expose the local server to the internet.

## Franchise and rushing
Choose a club in the season/career hub before starting a new franchise. Directional run calls include 21 concepts grouped into zone, gap, perimeter, changeup and quarterback families, with left/right choices. The carrier follows modeled gap reads and pursuit; these are not verified NFL tracking or fully calibrated run-blocking schemes. New franchises have a seven-round fictional draft and expanded roster depth. Existing drafts retain their prior format. Seasonal player stats roll into career totals. In-game fatigue affects ratings; players recover at halftime and between games, and older players can regress. The offseason has a fictional salary cap, reserve releases, free-agent signings and extensions, with a transaction log. No real contract data, trades or dead money. New 2026 franchises use all 272 real NFLverse regular-season fixtures and 32 last-observed starter QB identities through week 14; simulated outcomes and modeled ratings remain separate. The full active roster, NGS and PBP snapshots must still be published. Existing played schedules are preserved.

## Preload 2026 identities without Actions
From a clean main checkout, run `python scripts/publish_rosters_2026.py --publish` to download, validate and publish the roster-only snapshot and its manifest. This does not depend on PBP or NGS availability. For the full 2026 package run `python scripts/publish_2026.py --publish` from a clean checkout. Published snapshots are served as static JSON by Pages. Real identities do not imply official ratings or confirmed depth order; established franchise saves are not silently replaced. 

### Local regression checks
Run `node scripts/called_run_concepts_test.cjs`, `node scripts/full_game_smoke_test.cjs --adaptive --franchise` and `node scripts/franchise_progression_test.cjs`. Synthetic checks do not establish NFL calibration or mobile browser correctness.

### Designed QB runs and health
QB power, draw, sneak, sweep, zone read and power read are in the quarterback run family. On read options, the play freezes at the mesh and the user chooses give or keep; a modeled edge defender can crash or contain. Designed carries, scrambles and handoffs are recorded independently of passer rating. Simulated injuries are generated at game boundaries, with healthy reserves substituted and recovery tracked over weeks. No live NFL injury feed is implied. If the 2026 NFLverse roster is unavailable, the browser can attempt an ESPN listed-player fallback; its status is explicitly different from an active NFLverse roster and real network delivery still requires validation.

### Persistent league front office
New and resumed franchises maintain 31 CPU clubs in addition to the user team. Each opponent starts with 36 modeled players and a 22-player starting lineup; CPU rosters, contracts, development, draft selections, free-agent moves and simplified reserve trades persist through offseasons. A shared 260-prospect board supplies 224 selections across seven rounds, with CPU positional needs and player value influencing decisions. The user can propose offseason reserve-for-reserve swaps and pre-draft pick swaps; no multi-asset, starter or future-year pick trades yet. Draft order uses simplified regular-season standings. Season-start team strengths drive modeled opponent outcomes, so offseason roster changes do not rewrite prior scores. Existing in-progress draft formats and played-season scoring are preserved. The league hub includes roster inspection, modeled league headlines and a draft tracker. Full 2026 NFLverse data and empirical calibration remain unavailable; observed starting QB names are not active roster verification. Browser storage and mobile rendering still require device tests.

### December 14 data preload
Superseding the earlier unavailable-data status: a static 2026 bundle now includes 1,462 real roster identities across all 32 clubs (1,110 active-status and 352 dated OL depth listings), 38 NGS QB profiles, 116 receiving profiles, 3,107 real historical passing situations from 45 games in weeks 1, 2 and 14, and 412 team-game observations through week 14. New franchises import the real identities before the first snap; established saves retain their history. Source provenance is in `DATA_SOURCES.md` and the JSON packs. Full official NFLverse PBP/calibration and independently verified active 53-player rosters remain outstanding. No external API is required to load this snapshot. Use `python scripts/bundle_preloaded_2026.py` after data updates.

### 2026 weekly archive expansion (December 14)
The archive covers 206 of 208 listed regular-season games through week 14, with 14,431 validated pass/sack situations. The existing 3,107-situation startup bundle stays available offline; 11 additional weekly files load progressively in pairs and are cached after complete hydration. Two incomplete week 14 source files remain excluded. `data/benchmarks/shield-2026-weeks3-13.json` records filtered descriptive outcomes from 161 games, not applied gameplay calibration or official NFLverse totals. No official EPA, coverage or tracking is supplied by this mirror. Run `node scripts/weekly_archive_test.cjs` to verify full hydration, partial network fallback and preservation of local official-source data.

### Competitive gameplay tuning (December 14)
Competitive difficulty now uses earlier pass-rush disengagement, lower catchable-throw and contested-catch probabilities, and more realistic delayed coverage pursuit on QB scrambles. Standard and easy passing thresholds are unchanged. The scramble changes affect all difficulties. Run `node scripts/full_game_smoke_test.cjs --benchmark --games=24 --seed=0` for the 24-game imperfect-policy franchise comparison against the filtered 161-game Shield sample. Use `--seed=12 --games=12` to reproduce the second seed cohort. The tuning is heuristic, not fitted NFLverse calibration or human playtest validation. The tuned run produced 67.2% completions, 4.1% sacks (excluding scrambles), 2.8% interceptions, 3.67 yards per designed rush and 6.34 yards per scramble; rushing losses and passing gains remain mismatched. No empirical or live mobile validation is implied.

## Engine migration V6.24

The static browser build now includes a dedicated Web Worker (`engine/simulation-worker.js`) for fixed-step trajectory generation. Pre-snap defensive shifts request the exact fully-set alignment in advance; the result is adopted only when that same alignment is reached. Early snaps, unsupported workers, stale results and worker failures retain the synchronous kernel. The worker transfers Float64 coordinates (no precision loss) and does not access UI, storage or the network. The original 60 Hz simulation rules and save formats are retained. This is the first migration stage, not yet a PixiJS/WebGL renderer or a fully off-thread gameplay loop. Initial play preparation, live rollouts, pass resolution and runs remain synchronous.

### Performance diagnostics

On the phone, open Game Settings → Performance Diagnostics, reset the sample window, play several snaps, then return and select Read Report. The local-only report gives active-play frame intervals (p50, p95, max, counts over 20/50 ms), approximate FPS, draw time, synchronous simulation time, worker compute time, worker adoption count and snap-to-first-draw latency. Frame statistics exclude deliberate receiver-selection pauses and hidden-tab time. These are browser measurements, not a claim of 60 FPS on a particular device.

Run `node scripts/worker_parity_test.cjs` to check the 40 mirrored kernel functions, 24 trajectory scenarios (721 frames each), transfer protocol, invalid output rejection and telemetry. Changes to the synchronous kernel must update the worker copy and pass parity before release. Next migration stage: use measured timing to move additional simulation operations off-thread, then migrate the renderer to a GPU-backed sprite pipeline with browser and real-device testing.

## Engine migration V6.25 — live physics

Live rollout and eye-manipulation trajectory rebuilds, pass contact/catch resolution, designed runs, scrambles, handoffs, and interception returns now use the dedicated worker. Input locks the last presented frame; duplicate actions, stale responses, invalid results, worker errors and a 450 ms timeout are guarded. The synchronous engine remains the fallback. Catch-and-run or interception-return trajectories are requested during ball flight, adopted only for the matching play at the catch, and computed synchronously if not ready. Transferable Float64 input timelines preserve the existing fixed-step physics. The physical pass outcome remains distinct from the main-thread decision-grade calculation, which has not been migrated. The worker copies the original deterministic kernel; parity tests guard drift.

Performance Diagnostics now also reports live physics action latency, separately from worker compute time. The current Canvas 2D renderer, initial setup and film/grade work remain on the main thread. The next release should prioritize GPU sprite rendering and actual mobile-browser frame-time profiling; V6.25 is not a measured 60 FPS release.

Validation: `node scripts/worker_parity_test.cjs` compares 24 trajectory scenarios, 72 passes, 72 runs and 31 completed-pass/interception continuations with the synchronous functions. `node scripts/worker_transaction_test.cjs` checks duplicate input, stale replies, worker failures, timeout, invalid responses and worker-unavailable fallback. `node scripts/playback_smoothness_test.cjs` checks snap, freeze and run mesh behavior. These are synthetic kernel/protocol tests, not browser interaction or frame-rate validation.

## Season reporting and Daily Five comparison

Game Settings now reports unique historical situations and loaded Shield game IDs, independently of currently eligible scenarios. The 2026 snapshot has 206 completed games (45 in the startup bundle) and 14,431 situations across weeks 1–14; the progressive archive is distinct from the 272-game simulated franchise schedule. The two excluded week 14 mirror files remain marked scheduled, not final. Full official NFLverse play-by-play remains unavailable in this snapshot.

After the fifth Daily Five snap, the final comparison card appears automatically, even if the final result is a run or sack. It lists the closest three NGS reference styles, the leading player's team when present, and release time, simulated tight-window proxy and intended depth side-by-side. Ranking excludes outcome statistics and unverified physical defaults; a five-snap sample remains preliminary, not a skill rating. No comparison is fabricated for zero targeted passes or absent references.

Season hub now separates completed regular-season, playoff and current-game statistics, with weekly box scores, scoring rankings, QB passer ratings, yards per attempt, rushing efficiency, conversion rates, red-zone TD snaps, explosive plays, sack yards and tracked catch/YAC. New advanced metrics explicitly report coverage for legacy saves. Red-zone percentage is per snap, not per possession. Opponent league scores and QB lines are modeled, not actual NFL results.

Validation: `node scripts/season_reporting_test.cjs`, `node scripts/weekly_archive_test.cjs`, and `node scripts/full_game_smoke_test.cjs --benchmark --games=48 --seed=24`. The additional 48 synthetic full games completed with clock reconciliation; 1,518 passing attempts, 1,115 designed rushes and 174 scrambles. The fresh cohort showed 71.5% completion, 4.65% sack rate and 4.99 scramble YPC, so passing and scrambling calibration are still outstanding. No mobile deployment or browser frame-rate validation is implied.
