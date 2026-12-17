# Cover 2: share two vertical threats without giving away the flat

This is an **offline coverage experiment**, not an active rule in Pocket
General. The task was to protect the inside seam without automatically
leaving the outside go or ignoring a flat route.

The candidate lets a corner carry the outside vertical only if he is
already close enough to do so. The half-field safety then shades the
inside runner. It only uses two recent samples of actual route movement;
it does not see the intended throw, change the ball, boost defensive
speed, or change interception probabilities. A visible same-side flat
threat vetoes the exchange. A past-the-corner receiver remains a win for
the offense. Other coverages, practice modes, tracked plays, rollout
plays and short-field formations are outside the rule.

## Early exchange result

Two disjoint holdouts, each with 48 designed twin-vertical snaps, 18 flat
conflicts, 18 single-vertical/curl snaps, and 48 randomized concepts.
Hold the receiver, style, release frame, placement result and protection
fixed first, then allow balanced and vertical CPU policies to choose.

| Twin vertical fixture, 30+ air yards | Throws | Completions | Picks |
| --- | ---: | ---: | ---: |
| Holdout A | 438 | 309 → 303 | 6 → 6 |
| Holdout B | 440 | 328 → 327 | 2 → 2 |
| Combined | 878 | 637 → 630 | 8 → 8 |

All 51 clearly open deep controls kept their prior completion outcomes.
With CPU reselection the 30+ yard target mix on these concepts moved
from **40/53 complete** to **43/54**. Ordinary 20–29 yard completions
also rose in the matched twin-vertical fixtures (783 → 818). The net
7-completion reduction on 878 fixed long throws was below the preset
2.5 percentage-point threshold in both sets and not a gameplay win.

The side-specific trace exposed why the control gate matters. At 2.4 s,
the declared outside/slot pair triggered on 81/92 true twin-vertical
snaps, 7/35 flat controls, and 31/33 single-vertical/curl controls.
An eight-yard curl still looks vertical on its initial stem. Some flat
routes also become clear only after the exchange has begun. Treating any
two early vertical-looking stems as two committed verticals changes too
many legitimate alternatives. The side trace distinguishes those
reactions from unrelated exchange activity on the other side.

## Fresh-seed confirmation

The second arm waits until both routes have reached 10.2 yards and widens
the flat check slightly, then runs on fresh seeds. Longer recognition
may protect the underneath option, but it also leaves less time to
cover the two actual verticals. On two new holdouts, the exchange activated
before release in only **12/228** twin-vertical windows. It preserved all
flat and single-vertical controls, but changed **0 of 620** matched deep
outcomes (451 completions before and after). CPU reselection changed
nothing. This confirms the tradeoff: early activation overreads stems;
simply waiting for more depth leaves too little time to help.

Neither version advances. A better follow-up would preserve the safety's
leverage with an earlier, partial shade that can be canceled on a break,
rather than swapping full responsibilities before the routes declare.
[Raw counts](../data/benchmarks/conditioned-cloud-exchange.json).

A passing promotion requires meaningful
gains on both matched sets, preservation of open routes and the flat
controls, and progress after CPU reselection. These are synthetic
regressions, not a human-play or NFL calibration result.

## Reproduce

```sh
node scripts/conditioned_cloud_exchange_shadow_test.cjs
node scripts/conditioned_cloud_exchange_audit.cjs
node scripts/conditioned_cloud_exchange_audit.cjs --mature
node scripts/conditioned_cloud_trace_audit.cjs
node scripts/worker_parity_test.cjs
```
