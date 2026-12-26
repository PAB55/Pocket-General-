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

After the fifth Daily Five snap, the final comparison card appears automatically, even if the final result is a run or sack. It lists the three closest recorded NGS intended-air-yard averages with the difference in actual yards, not a player-style match. Simulated release time and defender-gap proxy are displayed as separate context; their comparability to NFL tracking has not been established. All metrics are visible in responsive reference cards. Passer rating and decision grade are separate; five snaps remain preliminary. No reference is fabricated for zero targeted passes or missing NFL data.

Season hub now separates completed regular-season, playoff and current-game statistics, with weekly box scores, scoring rankings, QB passer ratings, yards per attempt, rushing efficiency, conversion rates, red-zone TD snaps, explosive plays, sack yards and tracked catch/YAC. New advanced metrics explicitly report coverage for legacy saves. Red-zone percentage is per snap, not per possession. Opponent league scores and QB lines are modeled, not actual NFL results.

Validation: `node scripts/season_reporting_test.cjs`, `node scripts/weekly_archive_test.cjs`, and `node scripts/full_game_smoke_test.cjs --benchmark --games=48 --seed=24`. The additional 48 synthetic full games completed with clock reconciliation; 1,518 passing attempts, 1,115 designed rushes and 174 scrambles. The fresh cohort showed 71.5% completion, 4.65% sack rate and 4.99 scramble YPC, so passing and scrambling calibration are still outstanding. No mobile deployment or browser frame-rate validation is implied.

## Engine migration V6.26 — GPU player sprites

All-22 uses a locally hosted WebGL sprite batch by default (Game Settings → Player Renderer). The existing deterministic poses, player locations, hit targets and football rules are retained. The player bodies, limbs and shadows share one texture atlas and one vertex-buffer draw per frame. Canvas 2D still renders the field, weather, routes, selection rings, ball and film annotations; helmet camera and static 4K review use the original Canvas 2D renderer. The two transparent render layers do not intercept pointer input. Unsupported WebGL, initialization failures, context loss and render failures fall back to Canvas 2D. Compatibility mode is available and remembered locally. No PixiJS/CDN dependency or TypeScript conversion yet.

Performance Diagnostics reports the active renderer, last player-batch draw call and quad counts in addition to the existing frame-time/physics metrics. Layout measurements occur on resize or phase change on browsers with ResizeObserver; scoreboard writes skip unchanged text. To compare, reset diagnostics, play several All-22 snaps in GPU auto mode, read the report, then repeat in Canvas compatibility mode. GPU batching is not evidence of a specific device's frame rate.

Validation: `node scripts/gpu_sprite_test.cjs` exercises 22 player draw commands for six frames, shared atlas reuse, finite vertices, one draw call per frame, and context-loss fallback using a mock GL context. The worker parity suite (24 trajectory, 72 pass, 72 run, 31 continuation cases), 17 playback checks and 12 additional full-game simulations (seeds 24–35) passed. Actual shader compilation, composition, touch handling and FPS on Safari remain unverified. Next: device profiling, GPU field/camera rendering, and further modularization.

## Engine migration V6.27 — GPU field, camera and football

The default All-22 renderer now uses a procedural WebGL field pass followed by the existing shared sprite batch. The field shader inverts the same perspective projection used by player positions and touch hit tests; its camera uniforms are updated without rerasterizing the moving stadium in Canvas 2D. Turf stripes, sidelines, hashes, end zones, line of scrimmage, first-down line and seating are generated on GPU. Yard labels and goalposts join the sprite batch. The field appearance is simplified/procedural rather than pixel-identical to the old detailed stadium. The football, flight shadow and trail also use the sprite batch, with a bounded cache of five ball spin textures. The physical trajectory is unchanged. Route, coverage, receiver labels, selection effects, weather and film annotations still render on the transparent Canvas overlay; these are now above the opaque GPU field/player layer. Helmet and static 4K review retain the detailed legacy renderer.

Game Settings → Player Renderer offers **GPU field + players · auto**, **GPU players · Canvas field**, and **Canvas 2D · compatibility**. If the field shader cannot initialize, auto falls back to the sprite-only path; loss of the WebGL context returns to full Canvas. Performance Diagnostics displays the active backend and the field/sprite draw-call counts. The core GPU frame uses one field draw and one batched draw; it still has CPU overlays and physics/grade work. No TypeScript/PixiJS dependency migration has been performed.

Validation: `node scripts/gpu_field_test.cjs` checks 2,000 projection/inversion points, camera uniforms, draw order, glyph and ball cache reuse, 10 flight frames, shader-failure fallback and context loss in a mock GL context. Maximum projection round-trip error was 2.85e-14 yards. The standalone field shader also compiled and rendered in a Mesa OpenGL ES 2-compatible context with zero GL errors (158,760 opaque pixels); Chromium here could not create a WebGL context. This is not end-to-end browser or iPhone validation. The sprite, worker parity, 17 animation checks, 12 additional full-game simulations (seeds 72–83), and season-reporting tests passed. Remaining: real mobile A/B frame-time measurements, helmet-camera migration, grade/film/initial setup offloading, modular source consolidation/TypeScript, and official NFLverse PBP/calibration plus gameplay balance validation.

## V6.28 — Renderer A/B and post-play profiling

Performance Diagnostics now separates actual GPU field, GPU sprite-only, All-22 Canvas and helmet Canvas frame intervals and active-play draw durations. Use the same camera, quality and difficulty and play at least five snaps per mode; switch modes between snaps without resetting. The rolling capacity is 600 samples per metric/backend. Phase changes, renderer switches and deliberate receiver selection pauses are excluded from the next interval. The report also measures total post-play processing, pass grading (including the reference scan when applicable), and the passing reference scan itself. These measurements identify the next offloading bottleneck; they do not establish device FPS or migrate the grading kernel. The report stays local. Run `node scripts/performance_diagnostics_test.cjs` for renderer separation, pause handling, phase boundaries, bounded buffers and reset.

### V6.29 — QB scramble pursuit and pocket exits

The scramble-only continuation now retains plausible nearby pass-block engagements slightly longer, allows the QB to commit to a lateral exit with more initial momentum, and gives coverage defenders a modest recognition delay before abandoning their original assignment. Designed handoffs, designed QB runs, passing accuracy and catch probabilities are unchanged. The synchronous and worker kernels remain identical. Two paired 12-game synthetic franchise cohorts (seeds 124–135 and 140–151) gave baseline scramble YPC 5.89 and 4.28 versus 8.29 and 5.30 after the change; pooled baseline 5.07 (90 carries), revised 6.88 (97 carries), compared with the filtered 161-game historical sample's 7.54. These are policy-dependent outcomes, not empirical NFL calibration. Designed rushing losses and completion/sack rates remain outstanding. The worker parity suite and called-run regression were executed before publishing. Earlier larger pursuit/escape changes were rejected for overshooting in a separate seed cohort.

### V6.30 — Actual double-team run blocking

Inside Zone, Mid Zone and double-block concepts now reserve an adjacent available lineman as a second blocker before ordinary one-to-one assignments. The helper approaches a separate shoulder and cannot claim an independent block until the assistance expires or the primary block breaks. The previous implementation only extended primary block duration, with no second-blocker assignment. Each designed run records its double-team activation count. The synchronous and worker kernels match. The called-run regression now covers both live-front and open-field runs in all 46 cases, including explicit double-team activation checks for Inside Zone, Mid Zone and Duo. In a paired 12-game cohort (seeds 152–163), baseline versus corrected designed rush YPC was 3.64 versus 3.58; negative rush frequency 17.65% versus 18.08%. This is a mechanical correction, not a demonstrated rushing-efficiency improvement. Other experimental gap-fit and carrier-read tuning was not shipped because it did not reliably improve the benchmark.

### V6.31 — Run-aware film review and grading workload

Called handoffs, designed QB runs and special-teams results no longer launch the expensive pre-snap passing-reference scan. Actual passes, RPO handoffs without a called run, scrambles and sacks retain their passing reference. Run review shows the run concept, modeled mesh advice when applicable, and observed double-team activation count. These excluded plays do not increment new passing-reference benchmark counts. Existing cumulative save statistics are retained. Repeated requests reuse the existing reference or do not rescan a consumed snapshot. This removes work rather than migrating the remaining passing grade computation off-thread. `node scripts/passing_reference_scope_test.cjs` checks 12 result/call combinations and duplicate-scan prevention; device timing is unmeasured.

### V6.32 — Independent passing-reference worker

The sampled pre-snap passing reference now starts on a dedicated worker during eligible snaps, separate from the existing live physics queue. It receives the frozen initial trajectory, EP table and clock policy; the main thread adopts only a validated result associated with the current snap. If the worker is unavailable, incomplete, stale or fails validation, the original synchronous scan remains authoritative. Designed runs do not start a reference worker. The same release-time grading and eye counterfactuals remain synchronous. Diagnostics distinguish worker compute duration from reference adoption/fallback. This is an incremental offload, not proof of improved device latency; the extra concurrent worker may contend on mobile. Run `node scripts/reference_worker_test.cjs` and `node scripts/worker_parity_test.cjs` for six coverage/clock/EP cases, 21 mirrored review functions and existing physics regression cases.

The reference-worker transaction regression (`node scripts/reference_worker_transaction_test.cjs`) also checks validated adoption, null results, malformed and mismatched replies, errors, pending fallback, stale responses after a new snap, called-run bypass, unavailable workers and constructor failures. These are mock-worker tests; no mobile-browser timing is claimed.

### V6.33 — Read-game presentation and QB style report

Focus mode now displays neutral route-break landmarks and the remaining pocket-time ring. A landmark brightens only when the receiver approaches the called route break; it does not use coverage or forecast the best target. Straight routes, imported tracking and scramble-drill adjustments do not show synthetic landmarks. The QB comparison uses robust league-relative dispersion, reducing the weight of noisy tight-window proxy data over small samples. The final report explains relative tendencies, displays passer rating separately from similarity, shows directional metric differences, and flags closely ranked alternatives. The automatic final on-field comparison includes additional matches. This is a presentation and descriptive matching update, not a passing-physics calibration or real-device playtest. Regression: `node scripts/read_experience_test.cjs` and `node scripts/season_reporting_test.cjs`.

### V6.34 — Quick-read Daily Five loop

In Daily Five focus mode only, presentation advances at 1.12× during the live read, 1.32× during flight and 1.65× during run/return playback. Fixed-step physics, simulated elapsed time, actual outcome, freeze-on-selection, and full-speed film replay are unchanged. Full-controls mode and franchise retain their existing presentation rate. Focus post-play review puts result and concise model-supported coaching before Teach Tape/Next Snap controls; the detailed grading card is expandable (final five-snap report stays expanded). No invented community perfect-score percentages. Existing grade weights remain unchanged. Playback, season reporting and quick-read regression tests passed; actual iPhone performance and realism remain unverified.

### V6.35 — Stadium and player readability pass

Redesigned cached player bodies with shaded matching team uniforms, shoulder accents identifying eligible receivers, helmets with facemasks and highlights, and stronger ground shadows. Receiver tags show both progression number and position during a live read. Turf and stadium-side lighting were refreshed in both WebGL and Canvas renderers without changing field projection or gameplay. Cached sprite sizes and atlas reuse are preserved. The GPU field and sprite mock regressions and the new `scripts/stadium_art_test.cjs` pass. These are code-level checks, not real GPU/device visual approval; no Dimes assets were used.

### V6.36 — Film Room timing windows

Receiver separation traces and release-frame comparisons are available in post-play review and advanced film. Dashed lines are projected no-throw continuation, not observed after release. The baseline frame is the saved original pre-snap branch; marker omitted after look-off/extension. Alternative reads include modeled conversion probability. The new separation review regression passes; mobile rendering remains unverified.

### V6.37 — Optional Elite Daily Five

Game Settings → Daily Five Rules → Elite. Explicitly start each snap’s pre-snap clock, then memorize routes in three seconds and snap within ten. One timeout per challenge; timeout does not restore preview. After timeout is used, clock expiry auto-snaps with up to 25 challenge points deducted (score floor zero). Receiver selection remains live until trajectory is chosen. Route hints, scouting, read numbers and adjustments are disabled; standard mode remains unchanged. Fifth snap is a modeled fourth-and-seven trailing by four. Elite uses competitive defense; physics-based weather, decoy routes and additional disguise tuning remain unimplemented. Tests exercise clock rules, receiver-selection behavior, ordinary playback and season reporting. Browser/mobile testing remains outstanding.

V6.37.1 adds explicit money-snap outcome reporting, hides settings during the active Elite play clock, and checks live release timing (not selection time), pressure closure, unavailable targets and pending physics. A conversion alone is not reported as a win. A touchdown on a live play may occur after the clock reaches zero. No browser playtest yet.

### V6.38 — Tighter read camera and articulated player movement

Daily Five focus and Elite now cap the visible world at 54 yards (previously up to 68); full-controls Standard and franchise retain their tactical camera depth. The existing camera pan and inverse field projection are retained. Player sprites now have independently bent knees and elbows, a more pronounced planting/bracing pose and clearer selected-target rings. Both Canvas and GPU paths use the same pose drawing. Post-play optimal lane is labeled as the read at release, not a live open target. Competitive direction-change acceleration and post-release continuation-speed experiments were tested over paired synthetic franchise cohorts but not shipped: neither consistently improved completion, sack, scramble and rushing benchmarks. No physics calibration change in this release. Field projection, batched rendering, worker physics parity and visual motion tests passed. Visual quality and mobile latency require browser/device testing.

### V6.39 — Decision-first grading and event-specific player poses

Passing grade v4.0 weights Read 80, Timing 40, Ball 20, Eyes 20 and Situation 40. Expected-value relative deductions remain decision-based; a good read can still be incomplete. The situation component emphasizes modeled opportunity including down/distance, not guaranteed actual conversion. Main/worker kernels and review denominators match. Existing historical total scores are preserved and may combine grading versions; no retrospective regrading. Player rendering uses resolved catch, carry, tackle and sack event envelopes for receiver reach, ball protection and terminal body tilt. This does not add new physics or actual tackle frames. GPU and Canvas share the pose. Worker parity, reference parity, sprite batching and decision/pose assertions pass. No visual mobile approval.

### V6.40 — QB scouting cards and modeled Elite weather

Final Daily Five report and final on-field match include identity-bound ESPN headshot URLs for all 38 published 2026 QB references, joined via exact GSIS ID to the NFLverse-derived player-ID crosswalk (antonwilms/sleeper-dashboard-data, nflverse/playerids.json, generated 2026-12-10). Initials remain when IDs or images are unavailable; actual CDN delivery has not been browser verified. Paired tendency bars show simulated vs NFL values; no invented match percentage. Elite uses deterministic modeled clear/rain/headwind conditions per snap. Rain speed multipliers bullet/touch/lob .91/.95/.98; headwind .97/.92/.86. This affects lead, arrival timing and defender reactions consistently in main and worker; standard play remains clear. These are heuristic speed adjustments, not weather-calibrated physics or observed historical conditions; no lateral drift or footing change. Regression includes 45 flight cases, six reference parity cases, the existing physics suite, season reporting and new weather/identity assertions. Mobile testing remains outstanding.


### V6.41 — Competitive defense intelligence

Competitive difficulty now holds disguised two-high alignments for 0.16–0.30 seconds, then smoothly rotates toward actual assignments over 0.48–0.60 seconds. Man defenders leverage the shoulder opposite available deep help; press-inside keeps inside leverage. Zone targets extrapolate a bounded amount from delayed observed positions, never future route waypoints. Standard difficulty and observed tracking remain unchanged. These are modeled behaviors, not NFL-calibrated defense. Worker/main parity and seven focused defense checks passed; device and live deployment verification remain outstanding.


### V6.42 — Pattern handoffs and progressive route preview

Competitive zone assignments use per-layer lateral landmarks, separate carry/release boundaries and explicit eligibility to avoid man or specialty defenders consuming ordinary zone assignments. Delayed receiver observations drive crossing handoffs and vertical releases; no future waypoints. Elite Daily Five displays full routes for 1.5 seconds, then only up to five yards of the actual initial stem for 1.5 seconds, then hides routes and concept. No false offensive play art or change to actual routes; standard and film previews unchanged. Worker/main parity, 10 focused match/preview checks and ballistic tests passed. Device and deployment verification outstanding; this is a heuristic pattern model, not a complete NFL match-coverage playbook.


### V6.43 — Competitive receiver release and change of direction

Modeled competitive snaps now apply a bounded initial press-release penalty only to aligned eligible non-RB man-coverage receivers in the press-inside variant; it dissipates within 0.55 seconds and depends on receiver skill. Route corner speeds depend on turn angle and receiver skill. Man defenders have reduced acceleration during sharp redirections at speed, modeling hip recovery without teleports. Standard difficulty and recorded tracking scenarios are excluded from these changes. Nine movement checks, worker/main parity, ballistic and scouting/weather regressions passed. Heuristic parameters, not tracking-calibrated; no new route concepts, animation assets or device verification.


### V6.44 — Wide tactical field and final QB reveal

Daily Five hides provisional comparisons on snaps 1–4 and shows the style report first after snap five, including the existing automatic final field overlay. All-22 uses a 420×340 logical canvas, flatter wide-field projection shared by Canvas and GPU, compact color-coded team markers with heading accents, and refreshed turf. Helmet mode retains detailed sprites. No physical field dimensions or simulation changes. Projection and QB gate assertions plus existing GPU and season report tests run; real-device rendering remains unverified.


### V6.45 — Tactical visual polish

All-22 now uses compact high-contrast receiver labels, trajectory-dependent ball trails and a contrasting ball halo. Tactical players show catch, carry and tackle cues from existing event poses. No physics or simulation timing changes; no new stadium assets. GPU geometry and visual helper checks plus projection and season reporting passed in a mocked/JS harness. Real browser and phone tests are still required.


### V6.46 — Reference-driven stadium art direction

Based on review of the supplied Dimes recording: original compact football-player silhouettes with animated limbs and helmets, light offensive uniforms and navy defense, colored receiver pills, gold route art and a deeper but still wide field projection. Both Canvas and WebGL use the revised projection. The 420×378 logical field and dark navy/gold controls restore the reference's proportions without copying its logos or assets. No snow added, no simulation changes. Final five-snap QB report preserved. Mock WebGL and coordinate regressions passed; actual iPhone visual fidelity and frame rate are unverified.


### V6.47 — Larger players and team visual identity

Default All-22 player scale increased from 6.4 to 10 logical units (56.25%); default live camera depth is 44–46 yards with eight yards behind the initial QB; film retains the existing wider tactical view. 32 NFL team palettes supply light offensive jerseys with team trim, primary-color defensive jerseys, helmet and pants colors in both cameras. These are approximated alternate-style uniforms, not verified exact weekly uniforms. Scoreboard uses ESPN CDN team logo URLs with abbreviation fallback; external loading unverified. Mobile canvas density cap rises from 1.5 to 2.25 (desktop 2.5), detailed helmet body assets from 96×104 to 144×156. No simulation changes. Mock WebGL, projection, team mapping and final-only comparison checks passed; iPhone frame rate and live deployment not verified.


### V6.48 — HD illustrated player sprites

Replaces oval-based player torsos with cached 120×120 antialiased, team-specific illustrated body textures (shaded jersey and shoulder pads, helmet shell and facemask, trim) plus animated legs/arms. Near-constant on-screen scale reduces distant shrinkage; default radius at k=1 rises from 10 to 12.2, at k=.78 from 7.8 to 11.26. Default depth 40–42 yards, wider film depth retained; labels and hit centers adjusted for taller bodies. Mobile/desktop density caps 2.5/3. GPU atlas reuses slots between frames to support multiple matchups without exhaustion. Mock GPU, atlas rollover, projection and final-only QB tests passed. No actual device or visual reference parity verification; original assets, not Dimes assets.


### V6.49 — Stadium field redesign

Reference-driven field presentation: stronger trapezoidal perspective with nearly full-width foreground; adaptive depth near opponent territory to show the end zone and permit the rear seating bowl beyond the back line. Textured darker emerald turf, soft field-space wear, subtle five-yard mowing stripes, italic yard numbers, layered bright sideline rails, darker tiered crowd seating and gold goalposts. Both Canvas and WebGL projections and field treatments updated; no snow added. V6.48 nominal player sizing retained, with a floor on distant shrinkage. Actual 53 1/3-yard field width, physics, team art and five-snap QB report unchanged. Tests use JS and mocked GPU, not real browser rendering. No copied Dimes assets.


### V6.50 — Reference field composition and review overlay

Based on the supplied post-snap Dimes screenshot, default All-22 perspective now has a far-to-near width ratio of .64 with 404/420 logical pixels of near field width. Live depth 48–50 yards; coverage review/film 60–68 yards at midfield with existing end-zone extension. Broader continuous white/silver rails, higher-contrast crowd details, static pale mottled turf patches (not snow), larger italic painted numbers farther apart, more visible orange dashed zones with outlined labels and a gold recommended-read line. Both renderers updated; Canvas side cache clipped at rear stadium. Larger V6.48 player scale, team uniforms, football dimensions, decision logic and final QB comparison retained. JS/mock GPU tests pass; actual live Safari visual fidelity, deployment and frame rate remain unverified.


### V6.51 — Clean gameplay field / film-only analysis

Defensive coverage zones, assignment lines, and optimal-read overlays are exclusive to Teach Tape coverage chapter or advanced film at the release frame; no overlays in gameplay, ordinary post-snap or challenge result. Post-snap retains the actual resolved end frame, ball/possession art and normal gameplay camera; no automatic rewind. Quick Review opens the film coverage chapter via Review coverage. Field art, football simulation and fifth-snap QB reveal retained. 45 non-film phase/stage combinations and five film/integration assertions plus existing mock rendering tests pass. Browser/device validation outstanding.


### V6.52 — Clean turf and vertically stretched field

Removed circular turf patches completely from Canvas and WebGL; replaced them with fine world-anchored grass grain, very subtle mowing stripes, and gentle illumination. All-22 logical canvas changes from 420×378 to 420×440 (+16.4% vertical space at equal CSS width); field occupies 416/420 pixels at foreground versus 404/420, far/near width ratio .65. Updated responsive ratios, GPU inverse projection and cache busting. White rails and quieter crowd texture retained; no changes to physical field dimensions, camera yard depth, player scale or gameplay physics. Film-only defensive analysis and final QB reveal retained. JS/mock GPU tests pass, including tall projection and no-circle checks. Real browser/iPhone appearance, performance and deployment unverified.


### V6.53 — Reference-calibrated stadium camera

Measured the supplied Dimes reference by approximate yard-line positions, quarterback position and field aspect ratio. Replaces 48–50-yard tactical view with an 82-yard perspective and 5 yards behind the QB; LOS around 79% down the viewport and QB around 89%. Far/near projected width ratio .52, far width 241/420 and foreground width 464/420 (intentional cropped sidelines, typical ±22-yard receiver locations tested). Allows deeper background stadium at opponent end without pushing the QB upward. 420×378 viewport matches the reference screenshot's approximate aspect ratio. Field surfaces remain free of circular patches, defensive overlays remain film-only, and physical football field dimensions, player scale and simulation unchanged. Both renderers and inverse projection synchronized. JS/mock GPU tests, including reference yardline spacing and receiver visibility, pass; real-device appearance and deployment unverified.


### V6.54 — Full-bleed mobile field

Portrait mobile All-22 broadcast breaks out of the left/right UI gutters using negative margins equal to the root padding, with no border or radius and a full-width canvas. Controls retain their existing gutters; helmet/desktop layout unchanged. Camera keeps V6.53's 82-yard depth, .52 far/near taper and ~110.5% foreground width, so near rails naturally crop off-screen. Safe-area insets retained for field buttons. Unified pointer coordinate mapping and explicit GPU layer layout invalidation on camera changes; 72 pointer mapping cases plus existing 180 projection, 50 film overlay and mock rendering checks passed. No simulation changes. Actual mobile Safari layout and live deployment not verified.


### Gameplay realism baseline and training preflight

Run `node scripts/realism_baseline_audit.cjs` for three fixed 12-game imperfect-policy franchise cohorts (seeds 0, 24, 48). The source-pinned initial receipt is `data/benchmarks/pocket-general-realism-baseline.json`. `--require-bands` exits nonzero if the pooled or any cohort result exceeds provisional engineering screening bands. The initial 36-game sample fails five pooled bands, with low sack rate and excessive designed rushing efficiency/explosives across every cohort. No simulation parameters were changed. The reference is a 161-game filtered Shield sample, not official NFLverse play-level calibration, and the cohorts are synthetic, not representative human play. The audit never authorizes training: official EP/physics calibration, independent holdout validation, mobile telemetry and adaptive-policy verification remain required. Treat these seeds as development diagnostics once used to tune parameters, not an independent holdout.


### Consolidated player intelligence and matchup memory

Franchise cognitive practice is separate from physical OVR. QB processing develops from comparable read, timing and situation grades. RB vision, WR/TE route recognition, OL block recognition, DL rush recognition, LB run recognition and DB coverage recognition develop only from supported individual movement or assignment evidence. Practice requires 40 full-quality credits for +1, at most +2 annually, subject to potential and a rating ceiling of 99. Recent replay protection is bounded; this is not a globally unique transaction ledger.

CPU QB matchup memory uses accepted physical possession receipts only, indexed by defending team, situation and passing approach. Other franchise matchup memories are indexed by opponent and individual movement/assignment context. New opponents and insufficient sample buckets remain neutral. QB adjustments require 12 observations; other position adjustments require 16. Receiver action preferences add at most 0.12 before the existing movement preference clamp; recognition adjustments add at most two effective rating points without changing base physical ratings. These are conservative modeled heuristics, not calibrated NFL traits. The current live evidence paths cover user offensive players, user defensive players during physical CPU possessions, and CPU QBs. Autonomous CPU non-QB evidence generation for the entire league is not implemented.

Reproduce `node scripts/position_intelligence_test.cjs`, `node scripts/opponent_matchup_memory_test.cjs`, `node scripts/position_matchup_memory_test.cjs`, and `node scripts/matchup_learning_audit.cjs 100050 120 24`. The paired audit isolates matchup memory from already-trained general policies. The two recorded runs in `data/benchmarks/matchup-learning-audit.json` show sparse evidence, no scoring improvement, and changed defensive receipts only in the larger cohort. Do not use these results as evidence of improved NFL realism. Full native regression, device playtesting, representative independent holdouts and empirical calibration remain required; no experimental QB pressure or escape policy was activated.

### V6.99.143 — Mobile frame pacing and player equipment
Automatic resolution recognizes sustained mixed on-time/missed 60 Hz delivery across two matched snaps, without treating stable 30 Hz as a fault or resizing during a snap. Full-team skinned football players have revised helmets, shoulder pads, thigh and lower-leg silhouettes, and clearer uniform/boot tonal separation at mobile size. These are original procedural assets, not licensed NFL player likenesses. Underlying simulation, outcomes, clock, passer rating, EPA, Freeze, targets and film data remain unchanged. Native iPhone pacing and visual acceptance remain separate from software-browser verification. In separate stress tests, removing GPU error polling improved median submission but caused rare long software frame pauses, so that change was not promoted.

### V6.99.144 — Experimental WebGL2 GPU comparison

The ordinary game and its existing full-team WebGL1 preview remain unchanged in renderer selection. The **GPU comparison** links in the matched practice drive compare the same weighted 22-player model on the existing WebGL1 path and an explicitly requested WebGL2 path at a fixed 1.50× mobile resolution. WebGL2 uses native instancing and a 15,840-byte std140 uniform-buffer bone palette; if the uniform block cannot be used, try the native WebGL2 float-texture path, then the existing renderer fallbacks. A two-frame nonblocking GPU fence queue limits outstanding animated presentation work; actual gameplay, throw decisions, scoring, and replays share the same state/physics. Context loss falls back to Canvas rather than stopping the play.

Each comparison arm requires five actual completed snaps and at least 120 recent frame intervals at one size; unsupported WebGL2, texture-only fallback, mixed mesh/renderer or a failed/unverified queue do not qualify the UBO arm. Save each local sample, then copy the combined report. The report includes actual renderer/mesh and fence queue evidence. Software-browser validation is not native iPhone frame-rate certification, and this renderer is not the default. No new data sources or tracking claims.

### V6.99.145 — Causal ground-contact running animation

All-22 sprites and the full-team 3D models now share a causal, fixed-rate ground contact presentation track. Feet retain world-space anchors during stance, initiate swing/early release when the observed actor moves outside a reachable envelope, and complete touchdown between observed samples. Smooth forward knee folding avoids the extension singularities that made previous long-stride attempts jerky. The 3D free-runner arm and body timing follows the same contact phase; explicit catch, carry, throw, tackle, and guarded upper-body poses remain reserved. The default no longer requires the preview flag; reduced-motion, disabled tactical motion, and unavailable renderer fallbacks retain the prior paths. Gameplay positions, events, ball trajectory, controls, EPA, grades and stats are unchanged. Step frequencies are modeled using public human gait measurements (not NFL spatial tracking). Full-team player materials also receive a modest readability pass: broader helmet highlights, clearer original facemask hardware and pad/kit edge contrast, with unchanged meshes, draw counts and GPU transfers. All art is original; browser software tests do not establish native iPhone frame rate or visual equivalence to Madden or QB Dimes.

### V6.99.146 — Causal runner weight transfer

Skill-player upper-body movement responds to observed acceleration and the near-ground support of both feet. The bounded, filtered balance signal drives upper-body inclination and coordinated sprite lean in the standard All-22 and full-team weighted 3D renderers. Conservative event guards reserve the existing ball/contact poses. Player anchors, legs, ball flight, football outcomes and decision controls remain unchanged. This is procedural visual animation from modeled player motion, not spatial NFL tracking calibration or motion capture.

### V6.99.147 — Actual NFL quarterback throwing-pattern comparison

For the 2026 season through Week 15, compare the game's recorded target choices against four actual NFLverse intended air-yard bands (behind the line, 0–9, 10–19, 20+ yards), across 50 verified quarterback profiles with at least 50 targeted passes. The displayed percentage-point gap is a distribution comparison, not an identity, prediction, or skill grade; small samples and missing historical counts are marked explicitly. Actual NFLverse C/A, passing yards, TD/INT and NFL passer rating appear separately from style and in-game outcomes. The game still records release time and tight-window proxy separately; neither is used to identify QBs. The physics worker and existing stats/EPA/rating calculations are unchanged.

### V6.99.148 — Original padded player anatomy

The full-team 3D player assets use original role-specific geometry: broader shoulder-pad yokes, tapered skill-player torsos and fuller lineman builds, sculpted thigh and lower-leg profiles, wider outer cleat shape and more recessed helmet opening and cage. Medial surfaces are fitted to avoid interference during running and planted-foot poses. The model uses the same triangle/vertex count, skin weights and bind-joint calibration, three draw calls, and per-frame GPU upload size; the football physics and latest QB comparison are unchanged. Software/browser validation does not imply native iPhone frame-rate certification or licensed likeness/AAA animation.

### V6.99.149 — Grounded sprint arm and shoulder articulation

Uncontested skill-player arms now follow the observed planted-foot displacement and existing gait phase, with a rising forward hand, lower rear hand, and small reciprocal shoulder-girdle movement. The elbow is refitted on its analytical length circle. The changes are presentation-only, require causal foot-lock samples, and fade to the exact previous pose for ball, catch, tip, contact, and guarded actors. No new geometry, draw calls, GPU data transfer, game mechanics, or comparison/stat changes.

### V6.99.150 — Handoff continuity and recorded rushing engagements

During a real mesh, both renderers ease the unoccupied hands into and out of the existing handoff event while preserving the physical ball and ownership. During designed rushing, the solver supplies its actual engaged blocker–defender pairs at each tick, and live play and Film use those same causal pairs for braced contact poses. Old records without these receipts do not invent engagements. The worker and in-page fallback use the same contact evidence. Rushing trajectories, gains, EPA, ratings, stats, and gameplay controls are unchanged; this does not yet correct the distinct first-level blocking assignments for all schemes or establish real NFL tracking calibration.

### V6.99.151 — Consistent QB player comparison

The same 2026 NFL target-depth pattern ranks one consistent set of real quarterback references across the headline, depth comparisons, passing outcomes and leave-one-out sensitivity. Post-snap Season/Career comparisons and badges both use the current game; campaign totals stay in their own stat screens. Passing outcome comparisons report completion rate, yards per attempt, touchdown and interception rates, and passer rating using their own denominators. Legacy incomplete target records retain the explicitly labeled mean-depth-only fallback. No changes to football physics, grades or recorded performance.

### V6.99.152 — Coupled rushing contact and distinct zone blocking

Conventional designed handoffs now use swept same-team contact constraints before and after the mesh. The solver limits attempted closing movement at the actual body-clearance plane rather than pushing players apart after they intersect. The mesh quarterback and back retain their intended exchange; after possession the physically moving carrier shares the teammate contact constraints. Receiver coverage and defending linemen also respect the same-team constraint. Outside Zone, Toss and Sweep use playside reach/cutoff targets on the actual assigned defenders. Inside Zone and Duo start covered/uncovered combinations against the actual adjacent teammate's defender on four-rusher fronts. The different assignments and movement can legitimately change rushing outcomes. Both renderers and the worker/fallback use identical physics, Film uses actual recorded trajectories/contacts, and EPA/statistics reflect the actual play. Existing passing and QB-option calls remain unchanged; full gap-scheme/PIN & PULL identities and true pitch/loose-ball physics remain separate development work. The geometric solver uses modeled body spacing, not licensed NFL tracking.

### V6.99.153 — Run camera and visible mesh read

Designed runs frame the actual settled formation more closely while preserving all settled players and field bounds. The same deterministic camera follows the recorded runner sooner after the exchange, including reverse Film scrubbing. The normal passing view and physical simulation are unchanged. Option plays retain the same modeled defensive read key from the original alignment through the live mesh and pause, clearly mark that actor, and present Give or Keep rather than a pass trajectory prompt. Non-RB pass tags are suppressed only during these option reads. The current Power Read scheme itself still requires separate physical validation.

### V6.99.154 — Multi-dimensional NFL QB style references

The primary comparison now uses nine mutually exclusive recorded dropback categories: sacks, scrambles, untargeted attempts, interceptions, short RB targets (a measurable proxy, not a charted checkdown), and four other air-yard bands. A single nearest actual NFL 2026 Week 15 QB reference (36 qualified passers with 150+ dropbacks) appears with the strongest overlapping observation and explicit small-sample caveat. Expand for real rates, evidence, sensitivity, chronological held-out identification accuracy and separate game-only near-best reads/decision grade. Complete old depth-only histories remain labeled as such; incomplete dropback records are not filled with fake zeros. Designed runs are excluded, current-game and career scopes remain separate. No game-crowd population or NFL read-choice label is invented, and no historical throwback profile is invented. The physical simulation, actual stats and grades are unchanged.

### V6.99.155 — Same-throw timing evidence

The existing passing reference search now retains its already-computed best sampled window for each receiver and exact trajectory. After an unchanged, neutral-pocket throw, a useful alternate release is shown on the completed-play reveal and detailed grade/Film Room, comparing modeled catch and pick risk, projected gain/YAC and expected value for that same receiver and pass type. Neither the alternate forecast nor its result is presented as guaranteed; changed eye/rollout or tracking situations suppress this baseline comparison. Grades, actual outcomes, EPA and the QB report are unchanged. No extra passing forecast search is introduced.

### V6.99.156 — Original protective-equipment silhouette and clearer shading

Full-team weighted 3D models now use a wider and deeper sculpted helmet/cage silhouette, fuller upper shoulder-cap depth above the original shoulder joints, and athletic front-to-back leg contours while keeping existing medial clearance and shoe contact. Corrected geometric surface normals and restrained protective-material lighting increase readable color contrast. Original bones, action/ball/hand/world anchors, skin weights, triangle counts, draw calls and GPU transfer remain unchanged. Standard gameplay, Freeze, actual contact poses, pass/run result, Film, EPA and QB comparison stay the same. The current graphics upgrade is incremental, not native-iPhone certification or visual parity with commercial games.

### V6.99.157 — Actual snap possession before Freeze release

Normal manual modeled Freeze passing now uses the same geometry-based center-to-quarterback snap exchange already used by continuous and tap/hold input. Selecting a receiver before receipt queues the selection; the game freezes at the first visible possession frame, then still lets the player choose Bullet, Touch or Lob. The original early impossible release cannot occur. A selection after receipt preserves the exact selected frame, football physics, grade, EPA, comparison and controls. The gate is default for ordinary manual modeled passing; tracking scenarios, automated QB, designed run meshes and existing elite-specific timing are unmodified. Snap speed/receipt are modeled, not a claim of NFL tracking calibration.

### V6.99.158 — Continuous under-center QB sneak acceleration

A modeled QB sneak now starts at the under-center alignment and accelerates toward the called A-gap using the existing 3.8 yd/s cap and 16 yd/s² acceleration. At the unchanged .12-second continuation, the runner carries the observed incoming velocity instead of receiving an instant artificial forward launch. The same physical path applies in the browser fallback and simulation worker, with both graphics modes. Other QB designs, option give/keep, tracking, passing, and Freeze are unchanged.

Paired model checks: 48 initialized roster/QB-sneak contexts preserved individual gains and terminal reasons, and 133 separate actual NFLverse 2026 W1–10 under-center-short QB rushing contexts were used as a descriptive proxy (not actual charted sneak calls or tracking). The new modeled gain distribution is slightly farther from the observed mean (1.188 vs 1.233 baseline, observed 1.436 yards) but within the predeclared noninferiority bound; this is a continuity/geometry repair, not an improvement claim for empirical rushing calibration. No new severe teammate role/case overlaps in either audit. Actual mobile-sized standard/3D/fallback touch, Film possession and ordinary option/Draw controls were checked. No native device claim.

### V6.99.159 — Closer, cached midfield pass framing

Ordinary All-22 modeled pass calls can use a closer longitudinal view when the settled 22-player formation and visible planned route envelope fit, with room for the existing scramble drill. Full field width is retained. The original view remains near either end zone and for hidden Elite routes, tracking, designed runs, helmet camera and Read View. The camera uses no future defender information, and the same view is shared by both player renderers. The settled-call depth is cached by actual formation/route identity; legal adjustments or rebuilt trajectories invalidate it. Freeze controls, exact physical trajectories and throw/ball hit anchors remain unaffected by gameplay logic.

All 32 generated pass concepts at six spots (192 actual modeled trajectories) had no newly clipped eligible receiver anchors or settled players; 57,120 eligible center samples and 114,240 standard/3D hit-anchor projections checked. Actual matched 320/390 normal and extended throws, Freeze/Film replay, and 93 physical ball samples were preserved. 314 fixed actual rendered frames matched prior camera geometry exactly while eliminating repeated depth computations. The final complete software-browser unheld pairs showed no material relative timing regression versus V158 (320 frame p95 17→18ms, 390 48→33ms in that host). Host timing is variable; this is a field-readability update, not a guarantee of 60 FPS or native iPhone stutter resolution.

### V6.99.160 — Verified listed roster measurements

Within existing Franchise player details, a current first-year 2026 roster may display the official NFLverse listed height and weight for an exact player ID, team and matching identity. The separate 2026 source sidecar contains 1,461 matched measurement pairs of 1,462 target identities; 11 name disagreements and one team mismatch are flagged and excluded from display, leaving 1,450 eligible source matches. The source is the NFLverse 2026 roster release (CC BY 4.0, source hash and unit dictionary recorded in the sidecar), not game-day measurements or weekly activation evidence. Historical, later-year, fictional, unknown and flagged identities remain blank.

The sidecar is loaded only when opening an eligible existing player detail, cached for subsequent details, and never changes saved rosters, game physics, rendered body dimensions or force calculations. No startup or live-play fetch. The generator and exact-source tests accept the authorized downloaded roster source and target roster file. Actual two mobile-sized current roster and separate later-year fixtures verified the display, lazy request/cache, flagged omission, unchanged saves and subsequent football snap. This is the listed roster data only, not a new physical contact model.
