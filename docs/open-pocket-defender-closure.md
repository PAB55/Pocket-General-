# Which movement took away an open short throw?

Offline diagnostic for the V6.99.38 worker; no gameplay or production
changes. The live page, shipped worker, and analysis branch worker were
checked against V6.99.38 source. Diagnostic capture preserves each
ordinary probe exactly, including its modeled forecast and actual result.

## Design

For 0–18 intended air yards, begin with at least 2.5 yards of pocket space
and 3 yards of separation at release. Use fixed releases at 0.82, 1.19,
1.55 and 2.07 seconds and all available receivers and trajectories. Count
direct, on-target incompletions with less than 3 yards of gap at the
recorded catch attempt separately from tips, off-target balls and throws
with no catch attempt. This is descriptive, not a fit or a sample of
independent throws.

Follow the closest **arrival** defender back to release. Decompose the
change in gap into (1) his own movement toward the recorded catch spot,
(2) the receiver moving relative to his frozen release position, and
(3) changing which defender is closest. The three terms reconcile
exactly. When computing defender movement, use the receiver's position
at the actual catch attempt, not the target on the play art.

As a deliberately extreme diagnostic, remove only the post-release
ball reaction list and leave ordinary route/zone motion, rush, release,
ball placement and catch/contact rules enabled. This is not a proposed
fix. Removing a break can keep a defender in the lane a ball crosses.
Use matched outcomes, including losses and newly created picks.
The script runs the alternate resolver only in an in-memory copy used
for offline analysis. It does not modify the live worker.

```sh
AUDIT_ASSET_ROOT=/path/to/verified-V6.99.38 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS=14,15,16,17,18,19,20,21,22,23,24,25,26,27 \
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py > /tmp/daily.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:96},(_,i)=>({...fixture(i,925121),day:"synthetic",snap:i}))))' > /tmp/synthetic.json
node scripts/open_pocket_closing_audit.cjs /tmp/daily.json /tmp/synthetic.json
```

## Results

70 Daily Five setups rendered at touch-browser size with fixed simulated
dates Dec 14–27 (35 reference, 35 later-date fixtures), 4,110 matched throw
choices and six unavailable release times. Also 96 independently seeded,
mostly short synthetic fixtures with 5,400 choices. The separate date
cohorts check whether the finding repeats on fresh scenarios, not whether
it generalizes to actual NFL games. The extreme diagnostic was not tuned.

| Open-short group | Choices | On-target tight misses | Defender accounts for >half of the gap lost | Window reopens to ≥3 yd without ball reaction |
| --- | ---: | ---: | ---: | ---: |
| Daily Five, reference dates | 606 | 143 | 119 | 61 |
| Daily Five, later dates | 534 | 104 | 89 | 40 |
| Daily Five, man | 241 | 60 | 58 | 11 |
| Daily Five, non-man | 899 | 187 | 150 | 90 |
| Daily Five, bullet | 387 | 67 | 51 | 20 |
| Daily Five, touch | 377 | 72 | 58 | 23 |
| Daily Five, lob | 376 | 108 | 99 | 58 |
| Synthetic | 1,138 | 425 | 394 | 295 |

Of the 247 on-target tight misses, median separation fell from 4.00 yd
at release to 1.21 yd at the attempt, about 0.97 s later. The nearest
defender changed on 96; treat this as a role/spacing problem too, not
as one assigned man always recovering. Peak arriving-defender pace was
10.54 yd/s at p95 and 10.88 yd/s maximum. These are simulator readings,
not evidence that either turns or speed match NFL tracking. In the
Dec 21 Slants example, the same underneath defender ran 6.58 yd in
0.67 s while the receiver was moving away; removing the reaction restored
0.69 yd of clearance but the pass still failed.

With ball reactions removed, 87 of those 247 misses became catches.
On all 1,140 open-short choices, this also turned nine existing catches
into incompletions and one into a pick. Across 41 deep (30+ intended
air yards) controls, fourteen of 26 completions were lost and two new
picks appeared. On 135 pressured controls it gained five catches
(including one from a pick) but lost four. No blanket slowdown or
generic delay is justified. The more specific candidate is the
**short zone defender's access to the known ball path**, particularly
on slower trajectories. Compare a response using delayed observed
movement against the exact-path lead, preserving pre-release assignments,
contact and player speed. Keep untouched pressure, deep, already-tight,
pick-risk, and genuinely wide-at-arrival controls on fresh fixtures.
