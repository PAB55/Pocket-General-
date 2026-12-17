# Rollout release platform

A manual rollout used to charge the same 6-percentage-point pass-placement penalty before the QB moved and while he was at full roll speed. The manual-rollout path now scales that existing penalty with observed QB speed over the previous five 60 Hz ticks. The QB's path, receiver routes, defenders' reactions, pressure penalty, and catch resolver are unchanged. Designed movement, ordinary pocket throws, tracked plays and the CPU's legacy rollout path retain their previous handling. This is a rule correction, not a fitted NFL release-speed curve.

**Audit:** `node scripts/rollout_release_platform_test.cjs` runs matched seeds, four times after the same rollout command, and all available target/trajectory combinations. Pocket, step-up, and non-manual-roll controls must stay identical. `node scripts/worker_parity_test.cjs` verifies browser/worker agreement.

## Real-game reference

[`data/benchmarks/ftn-pocket-throw-reference.json`](../data/benchmarks/ftn-pocket-throw-reference.json) describes 2024, 2025 and the available 2026 regular-season FTN/nflverse snapshot. It retains source hashes and groups by charted pocket location, air yards, and recorded QB hit. Screens and throwaways are excluded. Among 0–9 air-yard attempts without a recorded QB hit, 14,039 of 18,448 in-pocket throws and 1,867 of 2,571 out-of-pocket throws were completed (see the JSON for exact counts); the underlying completion and catchability estimates differ by depth.

FTN's pocket flag is not QB speed, foot position, pressure timing or a designed-rollout flag. These splits can check whether depth and pocket behavior are plausible, but they cannot identify a causal accuracy penalty or the moment a QB regained his throwing base. Reproduce the table with `python scripts/ftn_pocket_throw_reference.py <download-directory>` using the FTN charting and nflverse play-by-play file names listed in the JSON.

The versioned synthetic receipt covers 18,540 available throws. In the 2,400 same-seed launch-window throws at the command and 0.12 seconds later, off-target throws changed from 296 to 200, completions from 1,037 to 1,052, and interceptions from 106 to 104. The remaining 16,140 matched throws, including already-moving manual rollouts and all control modes, were identical in this test. These counters are correlated synthetic trials, not expected changes in NFL completion rates or real-user play.
