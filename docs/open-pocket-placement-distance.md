# Clean-pocket placement offsets, V6.99.34

Follow-up to [the open-pocket miss breakdown](open-pocket-miss-breakdown.md).
Used the same seven Daily Five dates, four fixed release times, and all
available receivers and trajectories. Logged the distance between the
intended and actual aim points only when the placement model marked the
throw off target. This is horizontal displacement at the intended aim
point, not ball-to-hands distance at the first catch attempt.

The shipped resolver samples a lateral offset of about 0.85–4.15 yards on a
placement failure. That range is not conditioned on depth or trajectory once
the throw has failed its placement roll; the probability of failing that
roll is conditioned separately. A large offset is therefore possible on a
clean short throw by design, but it is not established as implausible at any
particular distance by the available NFL charting.

## Controlled sensitivity check

Kept the same aim, release, seed, protection, timing and contact model.
In the experimental arm only, capped existing off-target offsets at 2.25
yards when release-pocket distance was at least 2.5 yards, receiver gap
at least 3 yards, intended target within 0–18 air yards, and the QB had not
extended the play. This is a test bound, not a calibrated target. All other
throw records matched exactly. Neither execution odds, pre-play catch/pick
forecasts nor the designation of an off-target throw changed.

Reproduce from this branch:

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py > /tmp/daily-cases.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:128},(_,i)=>({...fixture(i,509321),day:"synthetic-holdout",snap:i}))))' > /tmp/synthetic-cases.json
node scripts/open_pocket_placement_experiment.cjs /tmp/daily-cases.json /tmp/synthetic-cases.json
```

## Results and disposition

| Paired choices | Off-target offsets capped | New catches | Lost catches | Interceptions |
| --- | ---: | ---: | ---: | --- |
| Daily Five setups, 2,025 choices | 15 | 3 | 1 | Unchanged |
| Separate synthetic seed, 7,200 choices | 35 | 4 | 0 | One became a deflection |

In this fresh collection there were 28 off-target clean/short/open releases;
16 were incomplete with no recorded defender tip, with aim displacement from
0.89 to 4.03 yards. Nine of the 16 exceeded 2.25 yards. The previous fresh
collection reported 15 placement incompletions: counts refer to their
respective captured inputs. Both arms of each comparison use exactly the same
presnap records, so the within-collection changes do not mix data versions.

A Dec 16 SNAG touch thrown 4.8 yards downfield moved from a 4.03-yard miss with
no attempt to a stretched 1.38-yard-reach catch. On the other hand, a Dec 19
DOUBLE OUT touch was already caught away from its nominal aim. Moving it
closer to that aim reduced the defender gap at its catch attempt from 2.70 to
1.68 yards and turned it into an incompletion despite reducing ball-to-receiver
reach. Another new completion removed a batted pass, and the synthetic cap
changed a pick into a tip. The test therefore does not simply restore missed
routine catches; it moves the ball through different contact windows.

Do not ship the cap. It failed the no-lost-catch gate and did not have an
independent placement-distribution anchor. Treat the audited cases as
playback checks. A separate evidence-only improvement could show the
recorded aim offset in Film Room, explicitly distinct from actual
ball-to-receiver reach. Neither changes nor recalibrates the physics.
