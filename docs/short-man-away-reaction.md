# Short-pass man coverage: delayed ball reaction

Attacks the [open-short-window question](short-window-defender-direction.md)
at the moment a defender reacts rather than changing the catch roll.
The current model already adds a delay based on movement away from the QB
and limits early lead on short throws. Its "facing away" flag is a
velocity proxy, not observed helmet orientation.

The candidate held assigned man defenders on their existing trajectory
0.12 seconds longer before first reacting to 0–18 air-yard passes when the
shipped flag was true. It left the selected eligible defenders, release
timing, initial placement, original lead clamp, player speeds and catch/contact
formula unchanged. It did not change any simulated player before release.
The longer wait can nonetheless change who is in the arrival lane, so
the check measures losses and newly created picks as well as gains.

Used fixed QB releases at 0.82, 1.19, 1.55 and 2.07 seconds and all available
targets and trajectories. The presnap inputs and random seeds were exactly
matched between arms; both computed their modeled forecast and actual throw.
Synthetic fixtures use separate seed 861931. These are correlated simulated
choices, not real tracking-derived outcome rates or a fit.

Reproduce:

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py > /tmp/daily-cases.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:128},(_,i)=>({...fixture(i,861931),day:"synthetic",snap:i}))))' > /tmp/synthetic-cases.json
node scripts/man_away_reaction_experiment.cjs /tmp/daily-cases.json /tmp/synthetic-cases.json
```

## Result

| Cohort | Choices eligible / total | New / lost catches | New / lost picks | Catch/pick forecast changed |
| --- | ---: | ---: | ---: | ---: |
| Captured Daily Five setups | 407 / 2,025 | 3 / 6 | 2 / 2 | 243 |
| Synthetic controls and stress fixtures | 1,915 / 7,200 | 27 / 13 | 3 / 14 | 1,242 |

The 64 eligible Daily Five throws that began with a clean pocket and open
target fell from 28 to 27 completions, with one new interception. Four of
those were also wide at the original projected arrival; none changed
outcome. For example, the Dec 14 SHALLOW vs Cover 0 at 1.19s turned a
7.7-air-yard completion into a pick. Delaying a break sometimes keeps the
defender in the lane the ball is crossing. It is not a reliable way to
preserve the visible window when the ball arrives. The 7,152 ineligible
control choices matched exactly, including all placement and outcome fields.

Not shipped. Do not infer from this test that player vision is calibrated.
The next passing check should compare forecast probabilities against resolved
simulator outcomes by trajectory and release/arrival window, without another
blanket nerf to catch defense or additional parameter search against this set.
