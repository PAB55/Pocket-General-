# Scripted passing mix check, V6.99.51

At main ee43eb6e, run `node scripts/full_game_pass_mix_audit.cjs`. This uses 24 synthetic Franchise games (seeds 400–423) and all 810 selected pass attempts. It reconciles completions and interceptions to the original full-game pass ledger; candidate probes use the same release, formation, pressure, seed and throw resolver. Each snap has equal weight, including when the number of eligible receivers varies.

| Choice at same release | Completion | Interception |
| --- | ---: | ---: |
| Script-selected receiver and trajectory | 72.6% | 1.85% |
| Other trajectories, same receiver | 62.7% | 3.95% |
| Other receivers, same trajectory | 46.1% | 3.99% |
| Other receivers and all trajectories | 45.5% | 5.14% |

The selected rate beat the other-receiver average in 24/24 simulated games. This illustrates target and trajectory selection, not a causal decomposition of the historical gap: randomly averaging alternative receivers is not representative of NFL quarterbacks. 576 of the selected targets were 0–9 yards downfield; 26 of 35 selected targets at 30+ yards completed. Those deep attempts are selected, small and not directly comparable to real coverage assignments or hit-point data.

No online outcomes, engine code, catch chances, or grading changed. Next verification should isolate depth × coverage × pressure using matched eligible attempts (not random reads), report who gets open before arrival, and retain game-level grouping. Do not fit to the aggregate comparison.

## Independent deep sample

Run `node scripts/full_game_deep_mix_audit.cjs 400` and again with `450`. Both 24-game blocks reconcile with their own pass ledgers (1,574 combined attempts). The second block had 31/36 selected deep completions; the first had 26/35. Only four shells supplied selected 30+ yard attempts: Cover 2, Cover 2 Man, Cover 1 and Cover 0. No measured selected Cover 3 or 4 sample. In the second block, comparable 30+ alternatives at identical releases averaged 27.75 equivalent completions over 36 equally weighted decisions, so restricting alternatives to deep does not erase the high rate.

Of 68 selected deep throws with recorded catch-attempt geometry, 64 had at least 3 yards of defender separation at that event; 60/71 were at least 3 yards open at release. Catch-attempt geometry is not imputed for the three other throws. Cover 2 stands out in this fixture family: 21/25 caught and mean release separation ~10 yards in both blocks. The shell, concept and target are not randomized within this selected cohort; the results motivate a Cover 2 assignment trace with matched concepts and alignment, not a claim of an NFL coverage defect or evidence to lower catch odds globally.

## Cover 2 responsibility trace

Run `node scripts/cover_two_deep_assignment_audit.cjs` (or give `400` / `450` separately). It asserts the same 25 deep attempts and 21 outcomes as the preceding audit. It records precomputed assignments without altering the resolver; catch-event separation is labeled separately.

Every selected Cover 2 deep throw in these fixtures was to the left outside go (x = −23 yards); no mirrored or right-side validation. At release, the left safety had another assignment on 19 of 25, split between inside dig and inside corner, with 11.5 yards of mean lateral separation overall. Left safeties switched back onto the go before precomputed arrival in some dig cases but remained inside in the corner cases. Illustrative pairs: seed 450 snap 48, a dig with 13.8 yards of safety-to-go lateral separation at release, then 14.1 yards to the closest defender at the recorded catch attempt; seed 460 snap 7, an inside corner assignment with 11.5 yards at release but just 1.0 yard to the closest defender at the catch attempt. Assignment alone does not guarantee a miss, and splitting two vertical threats can be correct.

Next test only the potential late hold on a clearly broken-off inside dig, with mirrored inputs, isolated go and genuine two-vertical controls, and compare whether the corner can legally/physically carry the outside stem while the safety stays inside. Do not force a switch simply because the QB targets the go. No gameplay changes.

### Timing the inside dig

For the nine plays with an inside dig assigned to the same-half safety at release, the added trace uses two successive 0.15 s windows with at least 0.45 yards of horizontal movement and lateral movement at least 1.5× longitudinal. It timestamps when this condition is first confirmable and adds the modeled 85 ms recognition delay. This is an analyst-defined cue, not proof of what a real safety should be reading.

The cue was available by release in 4/9. In all nine the safety eventually switched to the outside go, 0.415–0.515 s after the cue was available by this definition (50 ms samples). The outside corner was assigned to the go in each but was 7.9–14.5 yards shallower than the receiver by release. Traces use the same nine and 16 qualifying attempts and seven and 14 completions after switching to a single observed resolver call for greater audit speed. The timer does not support anticipation on the five early throws. Use paired left/right fixtures with a committed horizontal break versus a true vertical, and retain receiver/coach decision controls before recommending any faster reassignment. A separate corner carry change would need separate validation. No live changes.

### Mirrored reassignment prototype: keep off

Run `node scripts/cover_two_break_shadow.cjs`. This is a Node-only injected worker experiment. It lets the same-half safety reassess an inside assignment only after two observed horizontal movement windows, with exactly one qualifying outside vertical. It never reads the chosen target. Four route families × two orientations × three down distances × three variants × three seeds yield 216 fixtures. 184 had a playable prespecified release (2,760 paired pass choices). Baseline and candidate had identical pocket limits. All interventions (24 fixtures, 14 active already at release) were in the go/dig family; isolated go, seam, and corner controls remained byte-identical. In qualifying outside lobs with catch-attempt geometry on both sides, mean defender separation decreased by 0.67 and 0.81 yards by orientation (21 per orientation, inclusive of unaffected choices). There were zero resolved outcome changes anywhere. This guards against a reckless switch but does not solve the observable deep-pass realism problem. Keep live physics unchanged, and do not tune this gate until some other representative state demonstrates practical benefit.

A fresh `--diverse` block uses independent formation/alignment/roster/weather draws with the same rule and release schedule. Another 216 fixtures (176 playable, 2,640 paired pass choices) produced zero changed completion/interception outcomes and no interventions on controls. The go/dig subset shifted outside lob catch separation by around −1.68 yards over 22 measured pairs per orientation. Across both blocks, 5,400 choices produce no resolved outcome benefit. Keep this candidate off. For evidence relevant to the user's actual game, prioritize real-mode release snapshots with repeatably bad outcomes, not more synthetic retuning.
