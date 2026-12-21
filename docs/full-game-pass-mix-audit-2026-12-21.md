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
