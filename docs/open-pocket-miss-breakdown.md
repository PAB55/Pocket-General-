# Daily Five open-pocket misses, V6.99.34

Examined the verified live build (main 9998600310fa). Collected presnap
simulation inputs at 390×844 touch Chromium for all five Daily Five snaps on
December 14–20, 2026. Ran fixed releases at 0.82, 1.19, 1.55, and 2.07 seconds;
five of 140 release setups were unavailable before the modeled pocket deadline.
Tested every available receiver and trajectory using the shipped simulation
worker (2,025 choices). Outcomes with diagnostic capture enabled exactly matched
the ordinary probe. These are correlated counterfactuals, not player attempts
or a fitting or validation sample for NFL outcome rates.

Defined an open short throw *before* inspecting the result: 0–18 air yards,
nearest defender at least 3 yards from the target receiver at release and
nearest rusher at least 2.5 yards from the QB. The still-open subset also had a
reachable no-miss projected catch point with defender gap of at least 4.5 yards.

| Recorded outcome or evidence | Open at release | Still open at projected arrival |
| --- | ---: | ---: |
| Complete | 349 | 179 |
| Tight actual catch attempt (defender under 3 yd) | 142 | 0 |
| Difficult actual attempt outside the centered window | 36 | 6 |
| Defender tip (incomplete) | 16 | 3 |
| Interception | 16 | 1 |
| Placement miss (incomplete) | 15 | 3 |
| Centered, wide-open drop | 10 | 10 |
| **Choices** | **584** | **202** |

Of 152 on-target, undeflected two-hand attempts in the 4.5-yard window
(ball within 0.85 yards and 1.15–2.30 yards high), 10 dropped (6.6%; the
individual modeled odds sum to 7.03 expected drops). These were not all
receivers who looked open at release. The separate existing FTN short,
uncontested, catchable clean-pocket reference found 5.54% drops under its own
charting rules. It does not measure the same geometry, so this is a sanity
check, not evidence of a calibrated or statistically abnormal drop rate.
A 64-fixture synthetic control yielded 112 still-open throws, 99 completions,
6 centered drops in 92 centered attempts, 3 tips, 3 placement misses and 1
difficult attempt. No basis here for a broad catch boost.

## High-arrival experiment (not shipped)

Several of the six difficult misses in the still-open browser-origin subset
were lobs at shoulder height or above. Example: December 14 snap 5, SHALLOW,
RB lob at 1.19s; 5.47-yard defender gap at the attempt, but 2.55-yard ball
height. The tested rule waited at most 50 ms when an on-target, descending
ball was projected to enter the two-hand window with similar or better reach.
The worker experiment did not steer the ball or change chance thresholds.
It lowered attempt height on 11 of the 2,025 browser-origin choices, but
changed zero outcomes. Across 3,600 synthetic choices it retimed no attempts
and changed no outcomes. No change to placement flags, execution chance,
defender contact, or forecast pick risk in either set. Not a release candidate.

Next: isolate the 15 clean-pocket placement failures by depth and trajectory
and check which are justified misses versus implausible miss distance. Keep
drops and pass-contact mechanics unchanged until there is a targeted win.

## Reproduce

From the repository root with Playwright and touch Chromium available:

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py > /tmp/daily-cases.json
node scripts/open_pocket_miss_breakdown.cjs /tmp/daily-cases.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:64},(_,i)=>({...fixture(i,721319),day:"synthetic",snap:i}))))' > /tmp/synthetic-cases.json
node scripts/open_pocket_miss_breakdown.cjs /tmp/synthetic-cases.json
node scripts/open_pocket_high_arrival_experiment.cjs /tmp/daily-cases.json /tmp/synthetic-cases.json
```
