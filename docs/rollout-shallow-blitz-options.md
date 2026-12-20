# SHALLOW / Cover 0: what is still available on the rollout?

Use the exact Dec 14 Daily Five snap 1 setup from the prior outlet audit,
not a more favorable new seed. Start the same manual rollout at 0.72s.
Compare that direction, the opposite rollout direction, and staying in the
pocket; evaluate .35/.55/.70/.85/1.05 seconds after the command time.
Mid-depth qualification is over 10 and up to 22 yards, reachable
arrival, at least 2.5 yards arrival separation, at least 60% modeled
catch chance and up to 6% modeled interception risk. The short-window
boundary is unchanged. Choose by forecasts, not realized results.

The engine trajectory determines whether the QB is still alive at the
sample. The code uses the exact browser throwaway button boundary and
QB-position function, not a new approximation. It scans simulated
60 Hz frames to identify the first legal game throwaway; this does not
assert physical iPhone timing or reproduce all NFL grounding rules.

## Result

The setup is 3rd-and-6. Both choices and time matter:

| QB action | Usable modeled options at sampled release times | First legal throwaway | Simulated sack time |
|---|---|---:|---:|
| Roll left (the original trace) | No short throw qualifies; X bullet at 1.07s targets 14.57 yards (64% catch, 3.39 yards of arrival separation). A 20.72-yard lob qualifies at 1.27s. | 1.83s | 3.53s |
| Roll right | Short touch throw to receiver 3 qualifies at 1.07, 1.27 and 1.42s; 4.95–5.98 yards of depth, short of the sticks without YAC. No qualifying mid-depth option. | None | 1.78s |
| Stay in pocket | Several short windows at 1.27–1.57s; no qualifying mid-depth option. | None | 1.80s |

On the left, the short outlet's top modeled chance was 59.6%, just below
the fixed audit threshold. That isn't an impossible throw. One difficult
checkdown didn't indicate broken physics: the same scenario offered an
earlier chance to move the sticks and roughly 1.70 seconds to throw away
after getting out of the box. Neither a protected outcome nor a new route
is warranted based on this case. No runtime/deployment change. Next check
whether the rollout Film Room explains this trade-off from existing
recorded evidence (pressure, arrival separation and ball placement)
instead of adding a live aim assist.

```sh
python scripts/rollout_pressure_daily_inputs.py >/tmp/rollout-inputs.json
node scripts/rollout_shallow_blitz_options.cjs /tmp/rollout-inputs.json
node scripts/rollout_throw_away_test.cjs
```
