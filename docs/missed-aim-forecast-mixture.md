# Placement-aware passing forecast experiment

The [preceding audit](open-pocket-forecast-reliability.md) found exact-zero
pick forecasts on some off-target interceptions. This research-only test
adds the game's possible lateral misses to the forecast, not to gameplay.
The nominal no-miss flight receives the existing execution probability.
The rest of the mass is shared between four possible missed aim points:
the 25th and 75th magnitude quantiles (.85 + 3.3 * q^1.6), to either side.
Each branch reruns defender reactions and catch/contact probability with
that aim. It does not inspect or reuse the actual throw's placement roll.
The mixture retains valid catch/miss/pick mass, and each original recorded
result and all its measured diagnostics must match bit-for-bit.

The test uses Dec 7–13 Daily Five, separate from the Dec 14–20 diagnosis
set, and a fresh synthetic fixture seed. Neither is an independent NFL
data source. Counterfactual releases from one snap are correlated. The
prediction performance test uses Brier scores (lower is better) and the
number of interceptions assigned exactly zero risk. Extra runtime is
measured in Node on the cloud computer across 15 available decisions for
a release; it is not an iPhone or end-to-end latency measurement.

Reproduce:

```sh
AUDIT_DAYS=7,8,9,10,11,12,13 CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py > /tmp/daily-cases.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:96},(_,i)=>({...fixture(i,488913),day:"synthetic",snap:i}))))' > /tmp/synthetic-cases.json
node scripts/missed_aim_forecast_experiment.cjs /tmp/daily-cases.json /tmp/synthetic-cases.json
```

## Results and disposition

| Cohort | Choices | Actual picks at exact zero risk (old → mixture) | Catch Brier | Pick Brier | Extra p95 per release |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fresh Daily Five | 2,070 | 2 → 0 | .194619 → .193917 | .031757 → .031695 | 33.1 ms |
| Synthetic | 5,400 | 6 → 1 | .203330 → .202750 | .035425 → .035426 | 37.2 ms |

Both recovered Daily Five cases come from the same snap (Dec 7, snap 5,
MESH, 1.19s lob, two targets). The new estimates were 0.649% and 0.444%;
the latter would still look like zero under whole-percentage rounding.
No placement, contact, physics, grade or EPA code was changed. Catch Brier
improved modestly in both cohorts. Pick Brier improved in Daily Five but
was effectively flat in synthetic; the forecasts still missed one exact
synthetic path. This supports broadening forecast coverage, not claiming
calibration or erasing all exact zeros.

Do not move four branches per decision into the snap or post-play grading
path. Next, isolate one selected Film Room throw behind an on-demand worker
request, measure actual browser cost, and ensure a stale request can't
relabel another throw or alter the grade or EPA. Keep experimental estimates
explicitly labeled and use <1% for small positive values rather than zero.
This commit does not publish the candidate.
