# Short-window defender direction

Follow-up to [open-pocket placement](open-pocket-placement-distance.md).
At a catch attempt the shipped model uses nearest receiver-to-defender
distance, even if that defender is moving away from the ball. Is that
specific geometry a meaningful cause of misses on throws open at release?

Tested the live V6.99.35 simulation worker (unchanged from V6.99.34).
On a clean, on-target pass open at release, the experimental arm added
0.60 yd to the effective separation of a defender only if they were
1.4–3 yd from the receiver, at least 1.7 yd from the ball, and moving away
from the current ball position at 1.5 yd/s or faster. It took the minimum
effective gap across all defenders, so a second defender retaining position
could still contest the catch. The original measured distances, contact
geometry, timing, placement, and interception mechanics remained intact.
These thresholds are simulator probes, not measured NFL values. The test
does not infer head orientation or whether a player could turn back.

| Fixed-release choices | Open at release | Tight on-target misses without a defender tip | Meets away-motion gate | Outcomes changed |
| --- | ---: | ---: | ---: | ---: |
| Seven Daily Five dates (2,025 choices) | 559 | 138 | 2 | 0 |
| Separate 128-fixture seed (7,200 choices) | 1,545 | 606 | 0 | 0 |

Both eligible actual attempts were still incomplete. Both required over
1.35 yards of receiver reach; one was also 2.68 yards high. Two Daily Five
forecast probabilities rose (largest change 11.1 percentage points);
interception estimates, actual contacts, release availability and
attempt geometry matched throughout. This narrow penalty adjustment
does not resolve the open-at-release complaint. Keep the live rules
unchanged. The result does not rule out excessive closing speed or
too-early ball pursuit; test defender reaction before arrival, rather
than relaxing catch penalties after the defender has already arrived.

To reproduce:

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py > /tmp/daily-cases.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:128},(_,i)=>({...fixture(i,778021),day:"synthetic",snap:i}))))' > /tmp/synthetic-cases.json
node scripts/departing_defender_catch_experiment.cjs /tmp/daily-cases.json /tmp/synthetic-cases.json
```

Each browser collection uses its captured inputs for both arms. All throws
within a snap are correlated; this is not a sample of NFL or human attempts.
