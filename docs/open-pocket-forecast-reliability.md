# Throw forecast reliability against simulator outcomes

Follow-up to the [man reaction check](short-man-away-reaction.md).
Compared the shipped V6.99.35 worker's pre-outcome catch and interception
forecasts against each corresponding deterministic throw result. All choices
use the original forecast and actual resolver; no probability was fitted or
changed. Four fixed release times (0.82, 1.19, 1.55, 2.07 seconds), every
available receiver and trajectory, seven fresh Daily Five date setups and
96 separate synthetic fixtures. These are correlated counterfactuals within
each snap, not observed attempts or NFL evidence.

The open-short group requires at least 2.5 yd of pocket space, at least 3 yd
of receiver separation at release and 0–18 intended air yards. Arrival
groups use the no-miss forecast before inspecting any actual result. The
script reports Brier scores, mean forecast and mean outcome, and
leave-one-date-out ranges for Daily Five (leave-one-fixture-out for synthetic
cases). These ranges are sensitivity checks, not confidence intervals.

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py > /tmp/daily-cases.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:96},(_,i)=>({...fixture(i,925021),day:"synthetic",snap:i}))))' > /tmp/synthetic-cases.json
node scripts/open_pocket_forecast_reliability.cjs /tmp/daily-cases.json /tmp/synthetic-cases.json
```

## Results

| Browser-origin cohort | Choices | Catch forecast / outcome | Pick forecast / outcome |
| --- | ---: | ---: | ---: |
| All Daily Five | 2,040 | 44.56% / 45.34% | 3.66% / 4.12% |
| Open short at release | 556 | 59.89% / 60.07% | 2.22% / 2.52% |
| Open short bullet | 189 | 67.60% / 67.72% | 1.05% / 1.06% |
| Open short touch | 184 | 60.44% / 62.50% | 2.34% / 2.72% |
| Open short lob | 183 | 51.39% / 49.73% | 3.29% / 3.83% |
| Open short at release, tight projected arrival (<3 yd) | 251 | 34.37% / 35.06% | 4.30% / 4.38% |
| Open short at release, clear projected arrival (3–4.5 yd) | 109 | 69.74% / 66.06% | 1.17% / 1.83% |
| Open short at release, wide projected arrival (≥4.5 yd) | 196 | 87.10% / 88.78% | 0.14% / 0.51% |

Open-short catch calibration-in-the-large was +0.18 points
(actual minus forecast), with leave-one-date-out gaps −0.82 to +1.09.
The intermediate arrival cohort ran low in Daily Five but high in
synthetic fixtures (80.5% actual versus 70.3% forecast in 169 choices).
Do not use a common catch boost or tune by that small slice.

Concrete forecast omission: three of 84 browser-origin interceptions
and five of 201 synthetic interceptions had an **exactly zero**
interception forecast, not a small value rounded to zero. All eight
were off-target. The oracle-free forecast only traces the nominal aim;
the actual resolver can miss either side and put the ball on a different
defender's path. Conversely, 38 Daily Five catches and 108 synthetic
catches were off-target: those are not all automatic incompletions.
This is an example of a support mismatch, not proof all current
forecast error is due to placement. The UI must not imply a guarantee.

Next, test a small fixed, symmetric distribution of off-target aim
branches with independent weights, never sampling the actual throw's
chosen miss seed. Compare on fresh cases against the existing forecast
before considering any release. Test both Brier/risk reliability and
complete pass/miss/pick mass accounting, and measure computation cost.
Leave simulation, grades and EPA untouched unless the matching preview
work has its own validation. No production changes in this audit.
