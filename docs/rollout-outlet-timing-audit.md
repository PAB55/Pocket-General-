# Manual rollout: outlet target refresh

Release baseline: V6.99.31. The previous matched tests ruled out two catch
and placement interventions; this experiment checks how quickly a useful
short option develops after the quarterback leaves the pocket.

The outlet initially sees the quarterback near his original location and
commits to a target for 0.70–0.88 seconds. The experiment shortens that
early target commitment to 0.36 seconds, only for the existing outlet on
a manual rollout. It keeps the same receiver, initial route break, delayed
defender/quarterback observations, speed, field bounds, throw solver, and
probability formulas. It does not affect ordinary pocket or AI rollouts.

At five fixed times after the same rollout command, a viable outlet is a
bullet or touch throw with 0–10 yards of target depth, a reachable catch,
at least 2.5 yards of forecast separation at arrival, at least 60% modeled
catch chance, and no more than 6% modeled interception risk. The release
times and thresholds were set before the outcomes were counted. These
are internal comparison criteria, not measured NFL probabilities.

Reproduce with a mobile-width Chromium and the checked-in synthetic cases:
```sh
python scripts/rollout_pressure_daily_inputs.py >/tmp/rollout-inputs.json
node scripts/rollout_outlet_timing_audit.cjs /tmp/rollout-inputs.json
```

The comparison verifies identical frames through the rollout command and
exact pocket/AI controls. It reports gains and losses separately, including
other receivers or defensive outcomes that can move indirectly even when
the outlet is the only receiver whose target policy changes.

## Result: do not ship the shorter commitment

| Fixed-input test | Synthetic controls | Daily Five browser setups |
|---|---:|---:|
| Setups | 108 | 25 |
| Matched rollout throws | 7,830 | 1,860 |
| Times with viable assigned outlet | 241 → 175 | 66 → 65 |
| Times with any viable short receiver | 464 → 444 | 104 → 107 |
| Actual outlet catches gained / lost | 48 / 71 | 21 / 14 |
| Picks added / removed, all targets | 19 / 21 | 5 / 11 |
| Unchanged pocket/AI throw choices | 3,042 | 735 |

The browser-origin scenarios had a few more completions, but did not
make their assigned outlet reliably more available. All three synthetic
seed sets lost viable outlet windows. Earlier retargeting is not the
same as opening a lane. No runtime change was deployed. Next isolate
where the existing first target pulls the outlet before considering
another route intervention.
