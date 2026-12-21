# Counting true routine opportunities, not all incompletions

Purpose: peer-check the V6.99.46 conditional catch model in the exact
lower-risk geometry that the existing two-hand floor protects. Published
page and worker bytes matched release commit `a2dfdef32e6e`. This is
an offline measurement and makes no gameplay changes.

## Preregistered gate

Count only competitive, modeled, standard passes with a recorded direct
catch attempt, no physical defender contact, no modeled aim miss, and
actual air depth 0–18 yd. Pressure gap must be at least 2.5 yd and release
separation at least 3 yd. A standing pocket is eligible; a rollout
must be the supported modeled rollout with direction ±1, before release.
At the **recorded attempt**, require reach <0.85 yd, separation >4.50 yd,
and height strictly between 1.15 and 2.30 yd. This is exactly the positive
support of the existing higher two-hand floor, not the wider
routine-window transition. A stricter fully saturated core (reach ≤0.70,
separation ≥5.25, height 1.40–2.05 yd) is reported only descriptively.
A pass that looked open at release but was tipped, aim-shifted, unreachable,
or tightly covered at arrival is not in this denominator.

For each eligible attempt, sum **1 − its recorded conditional catch
probability** as the model's expected drops, not 1 − a forecast that
also prices launch accuracy, contact, and whether an attempt happens.
Count the actual dropped-pass result on the same denominator;
assert category agreement. Report standing pocket and left/right
rollout separately, then a combined rollout figure; expose bullet,
touch and lob, and pre-specified touch/lob together. Do not pool pocket
with rollout. Fresh Daily Five snapshots use simulated dates Feb
22–Mar 14 and all available receivers/trajectories at 0.82, 1.19, 1.55
and 2.07 s. The separate rollout counterfactuals start left or right
at 0.55 s and use the same release grid. These are conditional modeled
choices, not attempts by users. Actual touch-controller runs appear as
a distinct corroboration sample; never add those to the replay sweep.

Candidates within one snap/date share routes, roles, and seeded
conditions. Report nonempty date count, concentration, leave-one-date-out
range, and deterministic bootstrap of whole date blocks (4,000 draws)
as *sensitivity*, not a real-world confidence interval or an independent
Bernoulli test. An action-worthy direction requires at least 20 dates
with opportunities and 20 model-expected drops in that cell and direction
stable to resampling and leave-one-date-out. Below that floor, report
the uncertainty and appropriate collection target. This test checks a
simulator against itself and cannot establish what NFL receivers
actually do in this geometry. It supplies no justification for
blanket catch boosts.

```sh
node scripts/routine_drop_reliability_audit.cjs --self-test
AUDIT_ASSET_ROOT=/path/to/V6.99.46 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS="$(python - <<'PY'
import datetime
print(','.join((datetime.date(2027,2,22)+datetime.timedelta(i)).isoformat() for i in range(21)))
PY
)" CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py >/tmp/routine-daily.json
node scripts/routine_drop_reliability_audit.cjs daily /tmp/routine-daily.json
AUDIT_ASSET_ROOT=/path/to/V6.99.46 CHROMIUM_PATH=/path/to/chromium \
python scripts/controller_catch_evidence_touch_audit.py >/tmp/routine-controller.jsonl
node scripts/routine_drop_reliability_audit.cjs controller /tmp/routine-controller.jsonl
```

### Actual controller corroboration

V6.99.46 390/320 CSS-pixel touch-browser controller run: 20 ordinary
snaps, 12 pocket and eight rollouts; 10 touch, 10 lob. Exactly one
played throw met all strict conditions. The Dec 21 snap 5 Mills
pocket lob vs Cover 4 had 6.91 yd separation at release, 8.04 yd at
arrival, 0.65 yd reach, 2.12 yd height, and a 95.98% conditional
model catch chance. It completed (0/1 drops; 0.040 expected).
There were no eligible rollout or bullet controller opportunities.
The earlier V6.99.44 genuine wide rollout drop (5.2 yd on both
sides, .73 yd reach, 2.18 yd height) remains a useful reproduction,
not a pooled observation because the older capture lacked several
gate fields. Both used actual tap gestures through the release
controls; neither ran on a physical iPhone.

## Fresh simulation results

105 distinct V6.99.46 browser-origin states over 21 dates; 18,810 fixed
throw choices excluding six unavailable releases, 954 strict two-hand
opportunities. The counts below are per **eligible opportunity**.
“Range” is the whole-date bootstrap sensitivity of observed minus
expected, in percentage points. Left/right partition rollout; loft
aggregates touch and lob and is not an additional set of throws.

| Condition | Eligible | Actual drops / expected | Actual / expected rate | Nonempty dates | Excess range (pp) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pocket | 442 | 23 / 21.18 | 5.20% / 4.79% | 21 | −1.56 to +2.44 |
| Pocket bullet | 214 | 8 / 8.91 | 3.74% / 4.17% | 21 | −2.90 to +2.60 |
| Pocket touch | 155 | 7 / 8.50 | 4.52% / 5.48% | 21 | −4.17 to +2.31 |
| Pocket lob | 73 | 8 / 3.77 | 10.96% / 5.16% | 21 | −1.32 to +13.98 |
| Pocket loft | 228 | 15 / 12.26 | 6.58% / 5.38% | 21 | −1.25 to +3.85 |
| Rollout | 512 | 26 / 23.75 | 5.08% / 4.64% | 21 | −1.60 to +2.77 |
| Left rollout | 253 | 12 / 11.38 | 4.74% / 4.50% | 21 | −2.03 to +2.87 |
| Right rollout | 259 | 14 / 12.37 | 5.41% / 4.77% | 21 | −2.19 to +4.08 |
| Rollout bullet | 294 | 15 / 12.65 | 5.10% / 4.30% | 21 | −1.77 to +3.86 |
| Rollout touch | 166 | 7 / 8.20 | 4.22% / 4.94% | 21 | −3.80 to +2.66 |
| Rollout lob | 52 | 4 / 2.91 | 7.69% / 5.60% | 15 | −5.75 to +8.94 |
| Rollout loft | 218 | 11 / 11.11 | 5.05% / 5.09% | 21 | −2.92 to +2.66 |

Pocket and combined rollout meet the pre-set sample floor but neither
has excess direction stable under resampling or leaving out one day.
The leave-one-out ranges are −0.23 to +0.71 pp for pocket and −0.07 to
+0.79 pp for rollout; the most represented dates supply 9.0% and 12.5%
of their opportunities respectively. The apparent pocket-lob excess
is based on only 3.77 expected drops. Three of its eight drops occurred
in one date's six eligible choices; date-bootstrap direction is not
stable. The fully saturated core recorded 4/125 pocket drops versus
3.74 expected and 8/190 rollout drops versus 5.47 expected; both
subsamples are far below the pre-set expected event floor. No stratum
supports a routine-catch rule change.

At these observed conditional expectations, the minimum **total**
opportunities for 20 expected drops are approximately 481 pocket
bullets, 465 rollout bullets, 388 pocket lobs, and 358 rollout lobs.
Collect and freeze at least 20 nonempty independent date blocks
per comparison, preferably more dates than merely additional branches
of the same snaps, and retain the same release and arrival eligibility
criteria. Meeting these counts is the start of a sensitivity check,
not a significance guarantee. For an actual NFL benchmark, collect
comparable labeled placement, intended receiver, height and reach,
coverage at actual arrival, and tips before forming this denominator.
Do not compare these rates to all league drops or all targets.
