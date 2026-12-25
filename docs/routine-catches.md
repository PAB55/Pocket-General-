# Routine catches and the catch window

The key distinction is separation **when the ball reaches the receiver**, not how open the receiver looked when the QB let it go. Two receivers with the same separation should not get the same catch odds if one gets a ball near his hands and the other has to reach a yard and a half.

For short or intermediate, on-target passes out of a clean pocket or clean manual rollout, the receiver can wait up to three 60 Hz frames (50 ms) if the ball is already closing quickly and is projected to get into easier reach. The receiver must be open at release and remain wide open at the attempt. Each frame still checks the actual ball height, reach and defender positions. There is still one receiver catch roll; the ball is neither steered nor respawned and defenders retain their normal opportunities. The existing one-frame rule remains in place for its previous cases.

For a centered ball at a normal catch height and clear separation, the routine-catch probability moves toward a 94.5% reference for average hands, smoothly tapering as reach, height, or coverage gets less favorable. It is not a guaranteed catch. Contested catches, off-target actual throws, CPU/legacy rollouts, tracked plays, pressure, and deep-ball catches do not get this benefit. Manual rollouts retain the existing motion-dependent placement penalty before the ball arrives.

The 94.5% reference rounds the non-drop share (94.46%) from the existing FTN/nflverse audit of 17,442 short/intermediate, catchable, uncontested in-pocket attempts with no recorded QB hit in 2024–25 and the available 2026 snapshot. FTN charting does not locate the ball relative to the receiver’s hands, so this is a sanity check, not an NFL fit for the new geometric thresholds. It should not be used to infer a general completion rate.

Run `ROUTINE_HOLDOUT=1 node scripts/routine_catch_test.cjs` for the paired timing and catch tests. The audit compares the same seeds, receivers, throwing styles and release times. It separately reports actual outcomes, retimed attempts, and the average model probability on centered routine catches. Sacks and release accuracy are unchanged; the revised model applies both to the resolved throw and to its precomputed Film Room estimate.

The original in-pocket [test receipt](../data/benchmarks/routine-catch-audit.json) covers 10,020 paired throws across three seeds, including a separately run holdout. All 90 retimed throws met the ball closer; 14 more throws were caught and none lost a completion. The holdout contributed four additional completions. All 423 interceptions and all off-target counts matched. For the 56 unchanged-timing routine catches in the fixed cohort, the mean modeled catch probability rose from 87.2% to 93.7%. These are simulator results, not measured user or NFL outcomes.

## Manual rollout extension

The real-game [pocket reference](../data/benchmarks/ftn-pocket-throw-reference.json) splits 0–18 air-yard, catchable, uncontested passes with no recorded QB hit. FTN charted 967 drops on 17,442 in-pocket attempts (5.54%) and 144 drops on 2,541 out-of-pocket attempts (5.67%). These are raw descriptive rates. The chart does not identify a designed rollout or measured QB speed, and the split does not establish underlying causal effects. It supports keeping the same general routine-catch treatment after an accurate pass arrives, instead of adding a second penalty for the QB's movement.

Run `node scripts/rollout_routine_catch_test.cjs` for the paired manual-rollout matrix. It isolates these catches from placement, checks timing and defender contact, and controls for regular pockets, step-ups and legacy rollouts. Pressure, tracking, and off-target throws remain outside this change.

The [rollout receipt](../data/benchmarks/rollout-routine-catch-audit.json) covers 10,785 matched throws across three seeds (8,625 manual-rollout throws and 2,160 unchanged controls). All 484 retimed attempts met the ball closer; 57 additional passes completed and no previously completed pass was lost. All 380 interceptions, 1,286 off-target throws and every pocket deadline matched. These are synthetic results and do not directly predict a player's completion rate.

## Current-engine regression (V6.99.139 onward)

The original comparative scripts above used temporary source rewriting to isolate historical algorithms; their rewrites are tied to those historical source shapes. Do not run them against later production workers or read a rewrite-time syntax/reference error as a gameplay failure. To reproduce the historical study, check out the exact `a47bc09dee43b33217dec201add97131c239e5af9c42efab3b6f5c8675622238` commit in a separate worktree (the three clean/routine/manual-rollout scripts), or `78d6717b206e67997ce4d66404c3ec8709777dacaa55dd6143bf923f8c66a97f` for the historical short-rollout fixture comparison. Their recorded benchmark JSON remains the historical evidence.

For the current implementation run:
```sh
node scripts/current_catch_evidence_test.cjs
CATCH_EVIDENCE_SAMPLE=holdout node scripts/current_catch_evidence_test.cjs
```

The direct tests exercise the installed worker without editing or dynamically replacing its source. They test every receiver and throw style across varied game situations, pocket and both rollout directions, pressure, receiver hands, and release times, including independent seeds and a separate release-time sample. They additionally preserve the three known short-rollout cases, and verify that diagnostic capture does not change simulated outcomes. They check bounded probabilities, evidence and outcome consistency, arrival geometry, routine versus difficult catch distinction, and actual defensive contact for interceptions. The sample is synthetic and correlated across counterfactuals; neither its completion percentages nor its chance averages constitute NFL spatial calibration.
