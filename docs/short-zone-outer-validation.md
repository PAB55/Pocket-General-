# Frozen short-zone setup: outer holdout and input-path checks

This follows the [contact trace and Jan 8–14 setup test](short-zone-contact-trace.md).
Freeze the candidate and its thresholds at research commit `f1d5d9c21703`.
Do not use outer results to tune it. Read untouched model source and reuse
the exact narrow-pursuit and setup source transformations. The browser
cohort uses V6.99.38 assets with simulated dates Jan 15–Feb 7. The independent
synthetic stress cohort uses 180 states and seed 614891, applying the same
documented five-way fixture recipe as the earlier mixed set
(ordinary, vertical, rollout, simulated pressure, ordinary).

For each arm (default, open pursuit, open pursuit plus setup), compare
fixed releases and all available receivers and trajectories. Separate
gross new picks, lost catches, and lost picks, not only net completion rate.
An already-wide projected catch losing completion or a new pick is
a no-promotion finding. Treat losing a strong baseline pick as another
no-promotion finding; inspect removed positive-but-not-strong cases too.
No result is conditioned on the label during the simulation.

## On-angle control and calibration definitions

The four factors already present in the setup routine are body preparation
(distance from the prior two ball positions), ball height, velocity across
the ball, and body-to-ball distance. Trace those factors at actual contact.
A *positive* setup has each factor greater than zero. A *strong* setup has
each factor at least 0.50 and no receiver within catch reach. This is a
diagnostic proxy for a plausible clean interception, not independent NFL
ground truth and not a gate in the actual resolver. Compare the frozen
candidate to both default and open-only picks. A small number of eligible
strong picks limits what the holdout can establish.

Compare the mean forecast pick probability and Brier score against
each arm's resolution on the same fixed inputs. Also report realized
interception rate, both on eligible throws and over the full cohort. This
is internal consistency, not real-play calibration: Brier can improve
when model outcomes themselves change, particularly if picks are rarer.

Use CPU balanced, quick, and vertical policies, and run the selected
release timestamp, receiver, and throw type through the fixed manual
throw kernel. Require exact outcome and contact parity in each arm and
unchanged pre-outcome CPU selections and pocket trajectory. This is
resolver parity, not a native browser controller, Coach UX, or device
latency result.

## Reproduce

```sh
AUDIT_ASSET_ROOT=/path/to/V6.99.38 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS="$(python - <<'PY'
import datetime
print(','.join((datetime.date(2027,1,15)+datetime.timedelta(i)).isoformat() for i in range(24)))
PY
)" CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py >/tmp/outer.json
node scripts/short_zone_outer_validation.cjs /tmp/outer.json
```

### Prior inner-holdout losses (not outer outcomes)

The two Jan 8–14 holdout losses were both accurate, eligible throws and
neither became a pick. On Jan 11 (Slot Fade vs Cover 4, RB touch, 2.07 s),
a catch in a 0.50 yd arrival gap became a defender tip. On Jan 12
(Slants vs Cover 4, RB lob, 1.19 s), the arrival gap dropped from 3.44
yd to 3.00 yd and the catch failed without a recorded defensive contact.
They confirm that short scope and a better aggregate result are not a
guarantee of preserving individual catches.

## Outer result: reject, do not ship

The exact V6.99.38 browser capture yielded 120 distinct states and 7,080
matched throw choices. The frozen setup preserved all 6,078 excluded
choices down to forecast and contact evidence. In the 1,002 eligible
choices, both observed-pursuit arms gained 114 catches and lost seven.
Open-only also introduced nine new picks (three replacing catches);
setup introduced zero, but removed 22 of 27 baseline interceptions.

| Eligible browser choices (n=1,002) | New / lost catches | New / removed picks | Mean pick forecast | Realized pick rate | Brier |
| --- | ---: | ---: | ---: | ---: | ---: |
| Default | — | — | 3.09% | 2.69% | .0221 |
| Open pursuit | 114 / 7 | 9 / 16 | 2.53% | 2.00% | .0164 |
| Open pursuit + setup | 114 / 7 | 0 / 22 | 0.38% | 0.50% | .0035 |

In the all-choice cohort, Brier was .0297 → .0289 → .0271; lower
Brier is not proof of more realistic play given the changed outcomes.
The wide-at-forecast-arrival group had a loss: Jan 19 Drive vs Cover 3,
accurate 12.22-yard touch, 4.60 yd gap at the baseline catch, became a
defensive tip. Thus the possession weighting did not repair the geometry
that created or lost contact.

Among the 27 default picks, seven had positive body setup and the setup
arm removed three of those; none reached this test's strong geometry
threshold. Among 20 open-only picks, 10 had positive setup and six
were removed; the sole strong pick was removed. On Jan 21 (Post Wheel
vs Tampa 2, touch at 0.82 s) the defender was 0.61 yd from the ball at
2.34 yd height, with 3.82 yd/s across the ball's flight, and the
receiver could not reach it. Yet the product of the four setup
factors was only 0.216 and the setup arm turned it into an incomplete.
This is an on-angle denial reproduced by the frozen model, not a claim
that every removed pick was deserved. It is a release blocker.

Matched geometry preserved pick-plus-tip mass on all 160 contact
comparisons, with a nonzero transfer on 137. The CPU's 360 chosen
plays held their release, pocket timing, receiver and trajectory
in all arms. All 1,080 matched CPU/fixed-input replays agreed on
actual outcome and first contact; 12 of those CPU throws were inside
the candidate scope. This does not simulate real taps or hardware.

The independent 180-state synthetic cohort had 9,855 choices; all
9,188 excluded choices matched. Setup gained two catches in 667
eligible throws, with no lost catches and no net or gross pick changes.
Both candidates preserved all 16 eligible baseline picks (nine with
positive setup, none strong). All 1,620 CPU/fixed-input replays matched,
with three CPU choices inside scope. Synthetic stability did not
predict the browser gate failures.

Stop applying this body-setup multiplier to ordinary short zone.
It preserved physical contacts but transferred too much possession
probability from chase defenders, while the moving pursuit still
created contacts that cost clean catches. A future alternative
should first address the defender path (maintain a receiver-relative
arrival landmark until a physically reachable ball intercept exists),
then leave existing possession rules intact unless independent
on-angle controls support a narrow adjustment. Do not tune that
alternative using the failed outer comparison as its holdout.
