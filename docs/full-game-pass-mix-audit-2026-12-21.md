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
